import type { NextRequest } from "next/server";

// The browser never sees the token. It lives in an httpOnly cookie and is added here.
const COOKIE = "mess_session";
const apiUrl = () => process.env.API_URL ?? "http://localhost:5260";

const cookie = (value: string, maxAge: number, secure: boolean) =>
  `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;

async function handle(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.map(encodeURIComponent).join("/");
  const secure = (request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol).startsWith("https");

  if (request.method !== "GET") {
    const origin = request.headers.get("origin");
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    if (origin && new URL(origin).host !== host) return Response.json({ title: "Request refused.", code: "origin" }, { status: 403 });
  }
  if (path === "auth/logout") return new Response(null, { status: 204, headers: { "Set-Cookie": cookie("", 0, secure) } });

  const headers = new Headers();
  const type = request.headers.get("content-type");
  if (type) headers.set("content-type", type);
  const token = request.cookies.get(COOKIE)?.value;
  if (token) headers.set("authorization", `Bearer ${token}`);

  let upstream: Response;
  try {
    upstream = await fetch(`${apiUrl()}/api/${path}${request.nextUrl.search}`, {
      method: request.method,
      headers,
      body: request.method === "GET" ? undefined : await request.arrayBuffer(),
      cache: "no-store",
    });
  } catch {
    return Response.json({ title: "The server is not available. Please try again.", code: "unavailable" }, { status: 502 });
  }

  const reply = new Headers();
  for (const name of ["content-type", "content-disposition", "cache-control", "x-content-type-options"]) {
    const value = upstream.headers.get(name);
    if (value) reply.set(name, value);
  }
  if (upstream.status === 401) reply.append("set-cookie", cookie("", 0, secure));
  if (upstream.ok && request.method === "POST" && (path === "auth/login" || path === "auth/change-password")) {
    const login = (await upstream.json()) as { token: string; expiresAt: string; user: unknown };
    const maxAge = Math.floor((Date.parse(login.expiresAt) - Date.now()) / 1000);
    return Response.json({ user: login.user }, { headers: { "Set-Cookie": cookie(login.token, maxAge, secure) } });
  }
  return new Response(upstream.status === 204 ? null : upstream.body, { status: upstream.status, headers: reply });
}

export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
