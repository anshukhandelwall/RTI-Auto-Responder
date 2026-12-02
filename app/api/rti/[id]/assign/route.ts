import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/session";
import { RtiApplicationModel } from "@/models/RtiApplication";
import { DepartmentModel } from "@/models/Department";
import { UserModel } from "@/models/User";
import { assignRtiSchema } from "@/validators/rti";
import { sanitizeMongoInput } from "@/lib/security/sanitize";
import { createNotification } from "@/services/notification.service";
import { logAuditEvent } from "@/services/audit.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth(["admin"]);
  if (!user) return errorResponse!;

  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid application ID" }, { status: 400 });
  }

  try {
    const rawBody = await request.json();
    const parsed = assignRtiSchema.safeParse(sanitizeMongoInput(rawBody));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid assignment data" },
        { status: 400 }
      );
    }

    if (!mongoose.Types.ObjectId.isValid(parsed.data.departmentId)) {
      return NextResponse.json({ error: "Invalid department ID" }, { status: 400 });
    }

    await connectToDatabase();

    const [app, dept] = await Promise.all([
      RtiApplicationModel.findById(id),
      DepartmentModel.findById(parsed.data.departmentId).lean(),
    ]);

    if (!app) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }
    if (!dept) {
      return NextResponse.json({ error: "Department not found" }, { status: 404 });
    }

    let officerId: mongoose.Types.ObjectId | null = null;
    if (parsed.data.assignedOfficerId) {
      if (!mongoose.Types.ObjectId.isValid(parsed.data.assignedOfficerId)) {
        return NextResponse.json({ error: "Invalid officer ID" }, { status: 400 });
      }
      const officer = await UserModel.findOne({
        _id: parsed.data.assignedOfficerId,
        role: "officer",
        isActive: true,
      }).lean();

      if (!officer) {
        return NextResponse.json(
          { error: "Assigned officer not found or inactive" },
          { status: 404 }
        );
      }
      officerId = officer._id;
    } else {
      // Auto-pick first active officer in the department if none specified
      const defaultOfficer = await UserModel.findOne({
        departmentId: dept._id,
        role: "officer",
        isActive: true,
      }).lean();
      if (defaultOfficer) {
        officerId = defaultOfficer._id;
      }
    }

    app.departmentId = dept._id;
    app.assignedOfficerId = officerId;
    app.status = "Assigned";
    app.statusHistory.push({
      status: "Assigned",
      changedBy: new mongoose.Types.ObjectId(user.userId),
      changedByRole: "admin",
      remarks:
        parsed.data.remarks ||
        `Assigned to ${dept.name}${officerId ? " and officer notified" : ""}.`,
      timestamp: new Date(),
    });

    await app.save();

    if (officerId) {
      await createNotification({
        userId: String(officerId),
        title: "New RTI Assigned to You",
        message: `${app.applicationNumber}: "${app.subject}" has been assigned to your department (${dept.name}).`,
        type: "action_required",
        relatedApplicationId: String(app._id),
      });
    }

    await createNotification({
      userId: String(app.citizenId),
      title: `RTI ${app.applicationNumber} Assigned`,
      message: `Your RTI application has been assigned to ${dept.name} for review.`,
      type: "info",
      relatedApplicationId: String(app._id),
    });

    await logAuditEvent({
      userId: user.userId,
      action: "RTI_ASSIGNED",
      resource: "rtiApplications",
      resourceId: String(app._id),
      metadata: {
        departmentId: String(dept._id),
        officerId: officerId ? String(officerId) : null,
      },
    });

    return NextResponse.json({
      application: { ...app.toObject(), id: String(app._id) },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to assign application";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
