import { NextResponse, type NextRequest } from "next/server";

/** Only a convenience redirect. The API checks every request itself. */
export function proxy(request: NextRequest) {
  const signedIn = request.cookies.has("mess_session");
  const { pathname } = request.nextUrl;
  if (!signedIn && pathname !== "/login") return NextResponse.redirect(new URL("/login", request.url));
  if (pathname === "/" || (signedIn && pathname === "/login")) return NextResponse.redirect(new URL("/dashboard", request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/((?!api|_next|icon.svg).*)"] };
