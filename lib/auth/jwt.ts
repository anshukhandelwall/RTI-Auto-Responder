import { SignJWT, jwtVerify } from "jose";
import { env } from "@/lib/env";
import { SessionUser } from "@/types/rti";

const getSecretKey = () => new TextEncoder().encode(env.jwtSecret);

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    userId: user.userId,
    email: user.email,
    name: user.name,
    role: user.role,
    departmentId: user.departmentId || undefined,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.role !== "string"
    ) {
      return null;
    }

    return {
      userId: payload.userId,
      email: payload.email,
      name: payload.name,
      role: payload.role as SessionUser["role"],
      departmentId:
        typeof payload.departmentId === "string"
          ? payload.departmentId
          : undefined,
    };
  } catch {
    return null;
  }
}
