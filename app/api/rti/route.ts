import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/session";
import { RtiApplicationModel } from "@/models/RtiApplication";
import { DepartmentModel } from "@/models/Department";
import { UserModel } from "@/models/User";
import { SystemSettingModel } from "@/models/SystemSetting";
import { submitRtiSchema } from "@/validators/rti";
import { escapeRegex, sanitizeMongoInput } from "@/lib/security/sanitize";
import { saveUploadedDocument } from "@/lib/storage/file-storage";
import { generateApplicationNumber } from "@/lib/security/id";
import { classifyRtiApplication } from "@/services/gemini.service";
import { upsertApplicationEmbedding } from "@/services/semantic-search.service";
import { logAuditEvent } from "@/services/audit.service";
import { createNotification } from "@/services/notification.service";
import { env } from "@/lib/env";

export async function GET(request: Request) {
  const { user, errorResponse } = await requireAuth();
  if (!user) return errorResponse!;

  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 10)));
    const status = searchParams.get("status")?.trim();
    const search = searchParams.get("search")?.trim();
    const departmentId = searchParams.get("departmentId")?.trim();

    const query: Record<string, unknown> = {};

    if (user.role === "citizen") {
      query.citizenId = new mongoose.Types.ObjectId(user.userId);
    } else if (user.role === "officer") {
      if (!user.departmentId || !mongoose.Types.ObjectId.isValid(user.departmentId)) {
        return NextResponse.json({
          applications: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
        });
      }
      query.departmentId = new mongoose.Types.ObjectId(user.departmentId);
    } else if (user.role === "admin" && departmentId && mongoose.Types.ObjectId.isValid(departmentId)) {
      query.departmentId = new mongoose.Types.ObjectId(departmentId);
    }

    if (status && status !== "ALL") {
      query.status = status;
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      query.$or = [
        { applicationNumber: rx },
        { subject: rx },
        { category: rx },
        { applicantName: rx },
      ];
    }

    const [applications, total] = await Promise.all([
      RtiApplicationModel.find(query)
        .populate("departmentId", "name code contactEmail")
        .populate("assignedOfficerId", "name email")
        .sort({ submittedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      RtiApplicationModel.countDocuments(query),
    ]);

    return NextResponse.json({
      applications: applications.map((app) => ({
        ...app,
        id: String(app._id),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch applications";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAuth(["citizen"]);
  if (!user) return errorResponse!;

  try {
    const contentType = request.headers.get("content-type") || "";
    let fields: Record<string, unknown> = {};
    const uploadedFiles: File[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      fields = {
        subject: formData.get("subject"),
        description: formData.get("description"),
        category: formData.get("category"),
        applicantName: formData.get("applicantName"),
        applicantEmail: formData.get("applicantEmail"),
        applicantMobile: formData.get("applicantMobile"),
        applicantAddress: formData.get("applicantAddress"),
      };
      const files = formData.getAll("documents");
      for (const f of files) {
        if (f instanceof File && f.size > 0) {
          uploadedFiles.push(f);
        }
      }
    } else {
      fields = await request.json();
    }

    const parsed = submitRtiSchema.safeParse(sanitizeMongoInput(fields));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid RTI payload" },
        { status: 400 }
      );
    }

    if (uploadedFiles.length > 5) {
      return NextResponse.json(
        { error: "Maximum 5 supporting documents allowed per RTI application." },
        { status: 400 }
      );
    }

    const savedDocuments = [];
    for (const file of uploadedFiles) {
      const stored = await saveUploadedDocument(file);
      savedDocuments.push(stored);
    }

    await connectToDatabase();
    const applicationNumber = generateApplicationNumber();
    const citizenObjectId = new mongoose.Types.ObjectId(user.userId);

    const appDoc = await RtiApplicationModel.create({
      applicationNumber,
      citizenId: citizenObjectId,
      ...parsed.data,
      status: "Under AI Analysis",
      documents: savedDocuments,
      statusHistory: [
        {
          status: "Submitted",
          changedBy: citizenObjectId,
          changedByRole: "citizen",
          remarks: "RTI application submitted by citizen.",
          timestamp: new Date(),
        },
        {
          status: "Under AI Analysis",
          changedBy: citizenObjectId,
          changedByRole: "system",
          remarks: "Queued for Gemini AI categorization and department routing.",
          timestamp: new Date(),
        },
      ],
    });

    // Run Gemini AI Classification & Embedding
    let aiWarning: string | undefined;
    if (env.hasGeminiConfig()) {
      try {
        const departments = await DepartmentModel.find({ isActive: true }).lean();
        const classification = await classifyRtiApplication({
          subject: parsed.data.subject,
          description: parsed.data.description,
          selectedCategory: parsed.data.category,
          departments: departments.map((d) => ({
            id: String(d._id),
            name: d.name,
            code: d.code,
            description: d.description,
            categories: d.categories,
          })),
        });

        const matchedDept = departments.find(
          (d) =>
            d.code.toUpperCase() ===
              classification.recommendedDepartmentCode.toUpperCase() ||
            d.name.toLowerCase() ===
              classification.recommendedDepartmentName.toLowerCase()
        );

        const settings = await SystemSettingModel.findOne({ key: "global" }).lean();
        const autoAssign =
          settings?.autoAssignHighConfidence &&
          classification.confidenceScore >= (settings?.confidenceThreshold ?? 0.85) &&
          matchedDept;

        appDoc.category = classification.category || appDoc.category;
        appDoc.aiClassification = {
          category: classification.category,
          keywords: classification.keywords,
          recommendedDepartmentId: matchedDept ? matchedDept._id : null,
          recommendedDepartmentName:
            matchedDept?.name || classification.recommendedDepartmentName,
          confidenceScore: classification.confidenceScore,
          reasoning: classification.reasoning,
          analyzedAt: new Date(),
        };

        if (autoAssign && matchedDept) {
          appDoc.departmentId = matchedDept._id;
          appDoc.status = "Assigned";
          appDoc.statusHistory.push({
            status: "Assigned",
            changedBy: citizenObjectId,
            changedByRole: "system",
            remarks: `Auto-assigned to ${matchedDept.name} (AI confidence ${(
              classification.confidenceScore * 100
            ).toFixed(0)}%).`,
            timestamp: new Date(),
          });
        } else {
          appDoc.status = "Pending Assignment";
          appDoc.statusHistory.push({
            status: "Pending Assignment",
            changedBy: citizenObjectId,
            changedByRole: "system",
            remarks: `AI recommended ${appDoc.aiClassification.recommendedDepartmentName}. Awaiting Admin assignment.`,
            timestamp: new Date(),
          });
        }

        await appDoc.save();

        // Store embedding for future semantic search
        await upsertApplicationEmbedding({
          applicationId: String(appDoc._id),
          departmentId: matchedDept ? String(matchedDept._id) : null,
          content: `Subject: ${appDoc.subject}\nCategory: ${appDoc.category}\nQuestions: ${appDoc.description}`,
        }).catch((embErr) => {
          console.error("Embedding generation warning:", embErr);
        });
      } catch (aiErr: unknown) {
        aiWarning =
          aiErr instanceof Error ? aiErr.message : "AI analysis deferred";
        appDoc.status = "Pending Assignment";
        appDoc.statusHistory.push({
          status: "Pending Assignment",
          changedBy: citizenObjectId,
          changedByRole: "system",
          remarks: `AI classification unavailable (${aiWarning}). Routed to Admin for manual assignment.`,
          timestamp: new Date(),
        });
        await appDoc.save();
      }
    } else {
      aiWarning = "GEMINI_API_KEY not configured";
      appDoc.status = "Pending Assignment";
      appDoc.statusHistory.push({
        status: "Pending Assignment",
        changedBy: citizenObjectId,
        changedByRole: "system",
        remarks: "GEMINI_API_KEY not configured. Routed to Admin for assignment.",
        timestamp: new Date(),
      });
      await appDoc.save();
    }

    // Notify Admins
    const admins = await UserModel.find({ role: "admin", isActive: true })
      .select("_id")
      .lean();
    await Promise.all(
      admins.map((admin) =>
        createNotification({
          userId: String(admin._id),
          title: "New RTI Application Submitted",
          message: `${applicationNumber}: "${appDoc.subject}" is ready for review/assignment.`,
          type: "info",
          relatedApplicationId: String(appDoc._id),
        })
      )
    );

    await logAuditEvent({
      userId: user.userId,
      action: "RTI_SUBMITTED",
      resource: "rtiApplications",
      resourceId: String(appDoc._id),
      metadata: { applicationNumber, aiWarning },
    });

    return NextResponse.json(
      {
        application: { ...appDoc.toObject(), id: String(appDoc._id) },
        aiWarning,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to submit RTI application";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
