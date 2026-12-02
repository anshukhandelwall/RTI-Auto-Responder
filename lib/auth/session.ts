import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { signSessionToken, verifySessionToken } from "@/lib/auth/jwt";
import { SessionUser, UserRole } from "@/types/rti";

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(env.sessionCookieName)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const token = await signSessionToken(user);
  const cookieStore = await cookies();
  cookieStore.set(env.sessionCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24, // 24 hours
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(env.sessionCookieName);
}

export async function requireAuth(allowedRoles?: UserRole[]): Promise<{
  user: SessionUser | null;
  errorResponse?: Response;
}> {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      errorResponse: Response.json(
        { error: "Authentication required" },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      user: null,
      errorResponse: Response.json(
        { error: "Forbidden: insufficient role permissions" },
        { status: 403 }
      ),
    };
  }

  return { user };
}
