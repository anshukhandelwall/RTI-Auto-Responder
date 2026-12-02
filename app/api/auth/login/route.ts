import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db/mongoose";
import { UserModel } from "@/models/User";
import { verifyPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { loginSchema } from "@/validators/auth";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { sanitizeMongoInput } from "@/lib/security/sanitize";
import { logAuditEvent } from "@/services/audit.service";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait 15 minutes." },
        { status: 429 }
      );
    }

    const rawBody = await request.json();
    const parsed = loginSchema.safeParse(sanitizeMongoInput(rawBody));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const user = await UserModel.findOne({ email: parsed.data.email })
      .select("+passwordHash")
      .lean();

    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "Your account is deactivated. Contact the administrator." },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const departmentId = user.departmentId
      ? String(user.departmentId)
      : undefined;

    await setSessionCookie({
      userId: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
      departmentId,
    });

    await logAuditEvent({
      userId: String(user._id),
      action: "USER_LOGIN",
      resource: "users",
      resourceId: String(user._id),
      metadata: { role: user.role },
    });

    return NextResponse.json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        departmentId,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Login failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
