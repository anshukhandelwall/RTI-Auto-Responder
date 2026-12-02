import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySessionToken } from "@/lib/auth/jwt";

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || "rti_session";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isDashboard = pathname.startsWith("/dashboard");
  if (!isDashboard) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const user = await verifySessionToken(token);
  if (!user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Enforce role-based dashboard routing
  if (pathname.startsWith("/dashboard/admin") && user.role !== "admin") {
    return NextResponse.redirect(new URL(`/dashboard/${user.role}`, request.url));
  }
  if (pathname.startsWith("/dashboard/officer") && user.role !== "officer") {
    return NextResponse.redirect(new URL(`/dashboard/${user.role}`, request.url));
  }
  if (pathname.startsWith("/dashboard/citizen") && user.role !== "citizen") {
    return NextResponse.redirect(new URL(`/dashboard/${user.role}`, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
