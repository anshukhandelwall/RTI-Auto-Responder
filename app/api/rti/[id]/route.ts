import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/session";
import { RtiApplicationModel } from "@/models/RtiApplication";
import { AiDraftModel } from "@/models/AiDraft";
import { RtiResponseModel } from "@/models/RtiResponse";
import { updateStatusSchema } from "@/validators/rti";
import { sanitizeMongoInput } from "@/lib/security/sanitize";
import { isValidStatusTransition, RtiStatus } from "@/types/rti";
import { createNotification } from "@/services/notification.service";
import { logAuditEvent } from "@/services/audit.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth();
  if (!user) return errorResponse!;

  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid application ID" }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const app = await RtiApplicationModel.findById(id)
      .populate("departmentId", "name code contactEmail description")
      .populate("assignedOfficerId", "name email mobile")
      .lean();

    if (!app) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    // Strict RBAC check
    if (user.role === "citizen" && String(app.citizenId) !== user.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (
      user.role === "officer" &&
      (!user.departmentId || String(app.departmentId?._id || app.departmentId) !== user.departmentId)
    ) {
      return NextResponse.json(
        { error: "Forbidden: application belongs to another department" },
        { status: 403 }
      );
    }

    const [drafts, officialResponse] = await Promise.all([
      user.role === "citizen"
        ? Promise.resolve([])
        : AiDraftModel.find({ applicationId: app._id })
            .populate("generatedBy", "name email")
            .populate("approvedBy", "name email")
            .sort({ createdAt: -1 })
            .lean(),
      RtiResponseModel.findOne({ applicationId: app._id })
        .populate("officerId", "name email")
        .lean(),
    ]);

    return NextResponse.json({
      application: { ...app, id: String(app._id) },
      drafts: drafts.map((d) => ({ ...d, id: String(d._id) })),
      response: officialResponse
        ? { ...officialResponse, id: String(officialResponse._id) }
        : null,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch application";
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
    const parsed = updateStatusSchema.safeParse(sanitizeMongoInput(rawBody));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status update" },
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

    const nextStatus = parsed.data.status as RtiStatus;
    if (!isValidStatusTransition(app.status, nextStatus)) {
      return NextResponse.json(
        {
          error: `Invalid status transition from "${app.status}" to "${nextStatus}".`,
        },
        { status: 400 }
      );
    }

    app.status = nextStatus;
    if (parsed.data.additionalInfoRequest) {
      app.additionalInfoRequest = parsed.data.additionalInfoRequest;
    }

    app.statusHistory.push({
      status: nextStatus,
      changedBy: new mongoose.Types.ObjectId(user.userId),
      changedByRole: user.role,
      remarks: parsed.data.remarks || `Status updated to ${nextStatus}`,
      timestamp: new Date(),
    });

    await app.save();

    await createNotification({
      userId: String(app.citizenId),
      title: `RTI ${app.applicationNumber} Updated`,
      message:
        nextStatus === "Additional Information Required"
          ? `Additional information requested: ${parsed.data.additionalInfoRequest || parsed.data.remarks || "Please check your application."}`
          : `Your RTI application status is now "${nextStatus}".`,
      type:
        nextStatus === "Additional Information Required"
          ? "action_required"
          : "info",
      relatedApplicationId: String(app._id),
    });

    await logAuditEvent({
      userId: user.userId,
      action: "RTI_STATUS_UPDATED",
      resource: "rtiApplications",
      resourceId: String(app._id),
      metadata: { status: nextStatus, remarks: parsed.data.remarks },
    });

    return NextResponse.json({
      application: { ...app.toObject(), id: String(app._id) },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to update status";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
