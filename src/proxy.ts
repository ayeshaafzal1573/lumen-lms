import { NextResponse, type NextRequest } from "next/server";

/*
 * Fast, cookie-presence gate for signed-in areas. The real session validation
 * (database lookup, role checks) happens in layouts, pages and server actions.
 */
const PROTECTED = ["/dashboard", "/learn", "/teach", "/admin", "/calendar", "/timetable", "/notifications", "/profile", "/certificates", "/children", "/menu", "/my-courses", "/mentor", "/rescue", "/learning-dna"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`)) && !request.cookies.has("lms_session")) {
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(pathname)}`, request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/learn/:path*", "/teach/:path*", "/admin/:path*", "/calendar", "/timetable", "/notifications", "/profile", "/certificates/:path*", "/children/:path*", "/menu", "/my-courses", "/mentor"],
};
