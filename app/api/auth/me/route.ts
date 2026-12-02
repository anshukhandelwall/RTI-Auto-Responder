import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongoose";
import { requireAuth } from "@/lib/auth/session";
import { UserModel } from "@/models/User";
import { DepartmentModel } from "@/models/Department";
import { updateProfileSchema } from "@/validators/auth";
import { sanitizeMongoInput } from "@/lib/security/sanitize";

export async function GET() {
  const { user, errorResponse } = await requireAuth();
  if (!user) return errorResponse!;

  try {
    await connectToDatabase();
    const dbUser = await UserModel.findById(user.userId).lean();
    if (!dbUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    let department = null;
    if (dbUser.departmentId) {
      department = await DepartmentModel.findById(dbUser.departmentId)
        .select("name code contactEmail")
        .lean();
    }

    return NextResponse.json({
      user: {
        id: String(dbUser._id),
        name: dbUser.name,
        email: dbUser.email,
        mobile: dbUser.mobile,
        address: dbUser.address,
        role: dbUser.role,
        departmentId: dbUser.departmentId ? String(dbUser.departmentId) : null,
        department,
        createdAt: dbUser.createdAt,
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load profile";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const { user, errorResponse } = await requireAuth();
  if (!user) return errorResponse!;

  try {
    const rawBody = await request.json();
    const parsed = updateProfileSchema.safeParse(sanitizeMongoInput(rawBody));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile data" },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const updated = await UserModel.findByIdAndUpdate(
      user.userId,
      {
        name: parsed.data.name,
        mobile: parsed.data.mobile,
        address: parsed.data.address,
      },
      { new: true }
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      user: {
        id: String(updated._id),
        name: updated.name,
        email: updated.email,
        mobile: updated.mobile,
        address: updated.address,
        role: updated.role,
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to update profile";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
