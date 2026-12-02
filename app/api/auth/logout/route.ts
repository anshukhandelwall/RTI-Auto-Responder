import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/mongoose";
import { logAuditEvent } from "@/services/audit.service";

export async function POST() {
  const user = await getSessionUser();
  await clearSessionCookie();

  if (user) {
    try {
      await connectToDatabase();
      await logAuditEvent({
        userId: user.userId,
        action: "USER_LOGOUT",
        resource: "users",
        resourceId: user.userId,
      });
    } catch {
      // Non-fatal on logout
    }
  }

  return NextResponse.json({ ok: true });
}
