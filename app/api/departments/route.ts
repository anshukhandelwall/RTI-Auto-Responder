import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth, getSessionUser } from "@/lib/auth/session";
import { DepartmentModel } from "@/models/Department";
import { departmentSchema } from "@/validators/rti";
import { sanitizeMongoInput } from "@/lib/security/sanitize";
import { logAuditEvent } from "@/services/audit.service";

export async function GET(request: Request) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get("includeInactive") === "true";

    const user = await getSessionUser();
    const filter =
      includeInactive && user?.role === "admin" ? {} : { isActive: true };

    const departments = await DepartmentModel.find(filter)
      .sort({ name: 1 })
      .lean();

    return NextResponse.json({
      departments: departments.map((d) => ({
        ...d,
        id: String(d._id),
      })),
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch departments";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAuth(["admin"]);
  if (!user) return errorResponse!;

  try {
    const rawBody = await request.json();
    const parsed = departmentSchema.safeParse(sanitizeMongoInput(rawBody));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid department data" },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const dept = await DepartmentModel.create({
      ...parsed.data,
      isActive: parsed.data.isActive ?? true,
    });

    await logAuditEvent({
      userId: user.userId,
      action: "DEPARTMENT_CREATED",
      resource: "departments",
      resourceId: String(dept._id),
      metadata: { name: dept.name, code: dept.code },
    });

    return NextResponse.json(
      { department: { ...dept.toObject(), id: String(dept._id) } },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to create department";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
