import { NextResponse } from "next/server";
import { connectToDatabase, initializeDatabaseCollections } from "@/lib/db/mongoose";
import { UserModel } from "@/models/User";
import { hashPassword } from "@/lib/auth/password";
import { setSessionCookie } from "@/lib/auth/session";
import { registerSchema } from "@/validators/auth";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { sanitizeMongoInput } from "@/lib/security/sanitize";
import { logAuditEvent } from "@/services/audit.service";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again later." },
        { status: 429 }
      );
    }

    const rawBody = await request.json();
    const parsed = registerSchema.safeParse(sanitizeMongoInput(rawBody));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    await connectToDatabase();
    await initializeDatabaseCollections();

    const existing = await UserModel.findOne({ email: parsed.data.email }).lean();
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await UserModel.create({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      mobile: parsed.data.mobile,
      address: parsed.data.address,
      role: "citizen",
      isActive: true,
    });

    await setSessionCookie({
      userId: String(user._id),
      email: user.email,
      name: user.name,
      role: "citizen",
    });

    await logAuditEvent({
      userId: String(user._id),
      action: "CITIZEN_REGISTERED",
      resource: "users",
      resourceId: String(user._id),
      metadata: { email: user.email },
    });

    return NextResponse.json(
      {
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
          mobile: user.mobile,
          address: user.address,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Registration failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
