import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/session";
import { RtiApplicationModel } from "@/models/RtiApplication";
import { DepartmentModel } from "@/models/Department";
import { AiDraftModel } from "@/models/AiDraft";
import { RtiResponseModel } from "@/models/RtiResponse";
import { SystemSettingModel } from "@/models/SystemSetting";
import { generateRtiDraftResponse } from "@/services/gemini.service";
import {
  searchSimilarRtis,
  upsertApplicationEmbedding,
} from "@/services/semantic-search.service";
import { draftReviewSchema } from "@/validators/rti";
import { sanitizeMongoInput } from "@/lib/security/sanitize";
import { createNotification } from "@/services/notification.service";
import { logAuditEvent } from "@/services/audit.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth(["officer", "admin"]);
  if (!user) return errorResponse!;

  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid application ID" }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const app = await RtiApplicationModel.findById(id);
    if (!app) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    if (
      user.role === "officer" &&
      (!user.departmentId || String(app.departmentId) !== user.departmentId)
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const department = app.departmentId
      ? await DepartmentModel.findById(app.departmentId).lean()
      : null;

    const settings = await SystemSettingModel.findOne({ key: "global" }).lean();
    const disclaimer =
      settings?.aiDraftDisclaimer ||
      "AI-generated draft for internal officer review only. Not an official government response until reviewed, verified, and approved by an authorized Public Information Officer (PIO).";

    let historicalMatches: Awaited<ReturnType<typeof searchSimilarRtis>>["matches"] = [];
    let searchMode: "atlas_vector_search" | "cosine_similarity_fallback" =
      "cosine_similarity_fallback";

    try {
      const searchResult = await searchSimilarRtis({
        queryText: `${app.subject}\n${app.description}`,
        excludeApplicationId: String(app._id),
        departmentId: app.departmentId ? String(app.departmentId) : null,
        limit: 4,
      });
      historicalMatches = searchResult.matches;
      searchMode = searchResult.searchMode;
    } catch (searchErr) {
      console.warn("Semantic search skipped during draft generation:", searchErr);
    }

    const generated = await generateRtiDraftResponse({
      applicationNumber: app.applicationNumber,
      subject: app.subject,
      description: app.description,
      category: app.category,
      departmentName: department?.name || "Assigned Government Department",
      departmentEmail: department?.contactEmail || "pio@govrti.gov.in",
      documentNames: app.documents.map((d) => d.originalName),
      historicalReferences: historicalMatches.map((m) => ({
        applicationNumber: m.applicationNumber,
        subject: m.subject,
        similarityScore: m.similarityScore,
        snippet: m.snippet,
      })),
      disclaimer,
    });

    const draft = await AiDraftModel.create({
      applicationId: app._id,
      generatedContent: generated.draftContent,
      editedContent: generated.draftContent,
      missingInformation: generated.missingInformation,
      historicalReferences: historicalMatches.map((m) => ({
        applicationId: new mongoose.Types.ObjectId(m.applicationId),
        applicationNumber: m.applicationNumber,
        subject: m.subject,
        similarityScore: m.similarityScore,
        snippet: m.snippet,
      })),
      generatedBy: new mongoose.Types.ObjectId(user.userId),
      approvalStatus: "pending",
      modelUsed: generated.modelUsed,
    });

    app.status = "Draft Generated";
    app.statusHistory.push({
      status: "Draft Generated",
      changedBy: new mongoose.Types.ObjectId(user.userId),
      changedByRole: user.role,
      remarks: `AI draft generated using ${generated.modelUsed} (${searchMode}).`,
      timestamp: new Date(),
    });
    await app.save();

    await logAuditEvent({
      userId: user.userId,
      action: "AI_DRAFT_GENERATED",
      resource: "aiDrafts",
      resourceId: String(draft._id),
      metadata: {
        applicationId: String(app._id),
        modelUsed: generated.modelUsed,
        searchMode,
      },
    });

    return NextResponse.json(
      {
        draft: { ...draft.toObject(), id: String(draft._id) },
        searchMode,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to generate AI draft";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth(["officer", "admin"]);
  if (!user) return errorResponse!;

  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid application ID" }, { status: 400 });
  }

  try {
    const rawBody = await request.json();
    const { draftId, ...rest } = sanitizeMongoInput(rawBody);
    const parsed = draftReviewSchema.safeParse(rest);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid draft review payload" },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const app = await RtiApplicationModel.findById(id);
    if (!app) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    if (
      user.role === "officer" &&
      (!user.departmentId || String(app.departmentId) !== user.departmentId)
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const draftQuery =
      typeof draftId === "string" && mongoose.Types.ObjectId.isValid(draftId)
        ? { _id: draftId, applicationId: app._id }
        : { applicationId: app._id };

    const draft = await AiDraftModel.findOne(draftQuery).sort({ createdAt: -1 });
    if (!draft) {
      return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    }

    if (parsed.data.action === "edit") {
      if (!parsed.data.editedContent) {
        return NextResponse.json(
          { error: "editedContent is required for edit action" },
          { status: 400 }
        );
      }
      draft.editedContent = parsed.data.editedContent;
      await draft.save();

      if (app.status === "Draft Generated") {
        app.status = "Awaiting Approval";
        app.statusHistory.push({
          status: "Awaiting Approval",
          changedBy: new mongoose.Types.ObjectId(user.userId),
          changedByRole: user.role,
          remarks: "Officer edited draft; awaiting final approval.",
          timestamp: new Date(),
        });
        await app.save();
      }

      await logAuditEvent({
        userId: user.userId,
        action: "AI_DRAFT_EDITED",
        resource: "aiDrafts",
        resourceId: String(draft._id),
      });

      return NextResponse.json({
        draft: { ...draft.toObject(), id: String(draft._id) },
      });
    }

    if (parsed.data.action === "reject") {
      draft.approvalStatus = "rejected";
      draft.rejectionReason = parsed.data.rejectionReason || "Rejected by officer";
      await draft.save();

      app.status = "Under Review";
      app.statusHistory.push({
        status: "Under Review",
        changedBy: new mongoose.Types.ObjectId(user.userId),
        changedByRole: user.role,
        remarks: `Draft rejected: ${draft.rejectionReason}`,
        timestamp: new Date(),
      });
      await app.save();

      await logAuditEvent({
        userId: user.userId,
        action: "AI_DRAFT_REJECTED",
        resource: "aiDrafts",
        resourceId: String(draft._id),
        metadata: { reason: draft.rejectionReason },
      });

      return NextResponse.json({
        draft: { ...draft.toObject(), id: String(draft._id) },
      });
    }

    // Approve & Send Official Response to Citizen
    const finalContent =
      parsed.data.editedContent || draft.editedContent || draft.generatedContent;

    draft.editedContent = finalContent;
    draft.approvalStatus = "approved";
    draft.approvedBy = new mongoose.Types.ObjectId(user.userId);
    await draft.save();

    const now = new Date();
    const officialResponse = await RtiResponseModel.findOneAndUpdate(
      { applicationId: app._id },
      {
        applicationId: app._id,
        draftId: draft._id,
        responseContent: finalContent,
        officerId: new mongoose.Types.ObjectId(user.userId),
        approvedAt: now,
        sentAt: now,
      },
      { upsert: true, new: true }
    );

    app.status = "Responded";
    app.statusHistory.push({
      status: "Responded",
      changedBy: new mongoose.Types.ObjectId(user.userId),
      changedByRole: user.role,
      remarks: "Official RTI response approved and sent to citizen.",
      timestamp: now,
    });
    await app.save();

    // Update embedding with approved response for future semantic search
    await upsertApplicationEmbedding({
      applicationId: String(app._id),
      responseId: String(officialResponse._id),
      departmentId: app.departmentId ? String(app.departmentId) : null,
      content: `Subject: ${app.subject}\nCategory: ${app.category}\nQuestions: ${app.description}\nOfficial Response: ${finalContent}`,
    }).catch((err) => {
      console.warn("Embedding update after approval failed:", err);
    });

    await createNotification({
      userId: String(app.citizenId),
      title: `Official Response Ready: ${app.applicationNumber}`,
      message: `Your RTI application "${app.subject}" has been answered. You can view and download the official response now.`,
      type: "success",
      relatedApplicationId: String(app._id),
    });

    await logAuditEvent({
      userId: user.userId,
      action: "RTI_RESPONSE_APPROVED_AND_SENT",
      resource: "rtiResponses",
      resourceId: String(officialResponse._id),
      metadata: { applicationId: String(app._id), draftId: String(draft._id) },
    });

    return NextResponse.json({
      draft: { ...draft.toObject(), id: String(draft._id) },
      response: { ...officialResponse.toObject(), id: String(officialResponse._id) },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to process draft action";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
