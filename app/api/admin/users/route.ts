import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/session";
import { UserModel } from "@/models/User";
import { DepartmentModel } from "@/models/Department";
import { hashPassword } from "@/lib/auth/password";
import { officerManageSchema } from "@/validators/rti";
import { escapeRegex, sanitizeMongoInput } from "@/lib/security/sanitize";
import { logAuditEvent } from "@/services/audit.service";

export async function GET(request: Request) {
  const { user, errorResponse } = await requireAuth(["admin"]);
  if (!user) return errorResponse!;

  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const role = searchParams.get("role");
    const search = searchParams.get("search")?.trim();
    const departmentId = searchParams.get("departmentId")?.trim();

    const query: Record<string, unknown> = {};
    if (role && ["citizen", "officer", "admin"].includes(role)) {
      query.role = role;
    }
    if (departmentId && mongoose.Types.ObjectId.isValid(departmentId)) {
      query.departmentId = new mongoose.Types.ObjectId(departmentId);
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      query.$or = [{ name: rx }, { email: rx }, { mobile: rx }];
    }

    const users = await UserModel.find(query)
      .populate("departmentId", "name code")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({
      users: users.map((u) => ({
        ...u,
        id: String(u._id),
      })),
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load users";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAuth(["admin"]);
  if (!user) return errorResponse!;

  try {
    const rawBody = await request.json();
    const parsed = officerManageSchema.safeParse(sanitizeMongoInput(rawBody));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid officer data" },
        { status: 400 }
      );
    }

    if (!parsed.data.password) {
      return NextResponse.json(
        { error: "Password is required when creating a new officer" },
        { status: 400 }
      );
    }

    if (!mongoose.Types.ObjectId.isValid(parsed.data.departmentId)) {
      return NextResponse.json({ error: "Invalid department ID" }, { status: 400 });
    }

    await connectToDatabase();
    const [existing, dept] = await Promise.all([
      UserModel.findOne({ email: parsed.data.email }).lean(),
      DepartmentModel.findById(parsed.data.departmentId).lean(),
    ]);

    if (existing) {
      return NextResponse.json(
        { error: "A user with this email already exists" },
        { status: 409 }
      );
    }
    if (!dept) {
      return NextResponse.json({ error: "Department not found" }, { status: 404 });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const officer = await UserModel.create({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      mobile: parsed.data.mobile,
      role: "officer",
      departmentId: dept._id,
      address: parsed.data.address || dept.name,
      isActive: parsed.data.isActive ?? true,
    });

    await logAuditEvent({
      userId: user.userId,
      action: "OFFICER_CREATED",
      resource: "users",
      resourceId: String(officer._id),
      metadata: { email: officer.email, departmentId: String(dept._id) },
    });

    return NextResponse.json(
      {
        user: {
          id: String(officer._id),
          name: officer.name,
          email: officer.email,
          mobile: officer.mobile,
          role: officer.role,
          departmentId: String(dept._id),
          isActive: officer.isActive,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to create officer";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
