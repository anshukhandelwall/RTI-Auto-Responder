import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/session";
import { DepartmentModel } from "@/models/Department";
import { departmentSchema } from "@/validators/rti";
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
    return NextResponse.json({ error: "Invalid department ID" }, { status: 400 });
  }

  try {
    const rawBody = await request.json();
    const parsed = departmentSchema.partial().safeParse(sanitizeMongoInput(rawBody));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload" },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const updated = await DepartmentModel.findByIdAndUpdate(id, parsed.data, {
      new: true,
    }).lean();

    if (!updated) {
      return NextResponse.json({ error: "Department not found" }, { status: 404 });
    }

    await logAuditEvent({
      userId: user.userId,
      action: "DEPARTMENT_UPDATED",
      resource: "departments",
      resourceId: id,
    });

    return NextResponse.json({
      department: { ...updated, id: String(updated._id) },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to update department";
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
    return NextResponse.json({ error: "Invalid department ID" }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const deleted = await DepartmentModel.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ error: "Department not found" }, { status: 404 });
    }

    await logAuditEvent({
      userId: user.userId,
      action: "DEPARTMENT_DELETED",
      resource: "departments",
      resourceId: id,
      metadata: { name: deleted.name },
    });

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to delete department";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
