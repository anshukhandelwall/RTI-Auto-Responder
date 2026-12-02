import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/session";
import { UserModel } from "@/models/User";
import { hashPassword } from "@/lib/auth/password";
import { sanitizeMongoInput } from "@/lib/security/sanitize";
import { logAuditEvent } from "@/services/audit.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth(["admin"]);
  if (!user) return errorResponse!;

  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  try {
    const rawBody = sanitizeMongoInput(
      (await request.json()) as Record<string, unknown>
    );

    const update: Record<string, unknown> = {};
    if (typeof rawBody.name === "string" && rawBody.name.trim().length >= 2) {
      update.name = rawBody.name.trim();
    }
    if (typeof rawBody.mobile === "string" && rawBody.mobile.trim().length >= 10) {
      update.mobile = rawBody.mobile.trim();
    }
    if (typeof rawBody.address === "string") {
      update.address = rawBody.address.trim();
    }
    if (typeof rawBody.isActive === "boolean") {
      update.isActive = rawBody.isActive;
    }
    if (
      typeof rawBody.departmentId === "string" &&
      mongoose.Types.ObjectId.isValid(rawBody.departmentId)
    ) {
      update.departmentId = new mongoose.Types.ObjectId(rawBody.departmentId);
    }
    if (typeof rawBody.password === "string" && rawBody.password.length >= 8) {
      update.passwordHash = await hashPassword(rawBody.password);
    }

    await connectToDatabase();
    const updated = await UserModel.findByIdAndUpdate(id, update, {
      new: true,
    })
      .populate("departmentId", "name code")
      .lean();

    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    await logAuditEvent({
      userId: user.userId,
      action: "USER_UPDATED_BY_ADMIN",
      resource: "users",
      resourceId: id,
      metadata: { fields: Object.keys(update) },
    });

    return NextResponse.json({
      user: { ...updated, id: String(updated._id) },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to update user";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth(["admin"]);
  if (!user) return errorResponse!;

  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  if (id === user.userId) {
    return NextResponse.json(
      { error: "Cannot delete your own admin account" },
      { status: 400 }
    );
  }

  try {
    await connectToDatabase();
    const deleted = await UserModel.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    await logAuditEvent({
      userId: user.userId,
      action: "USER_DELETED_BY_ADMIN",
      resource: "users",
      resourceId: id,
      metadata: { email: deleted.email, role: deleted.role },
    });

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to delete user";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
