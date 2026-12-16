import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Нэвтрээгүй хүнд нээлттэй хуудсууд (2026-12-17 эзний шийдвэр): бусад БҮХ хуудас бүртгэлээр
 * нэвтэрсний дараа л харагдана.
 *  - нэвтрэх/бүртгүүлэх/нууц үг сэргээх, имэйл баталгаажуулах
 *  - /suulgah (утсандаа суулгах заавар), /offline
 *  - /kids (яг энэ хуудас): хүүхэд PIN-ээр нэвтэрдэг хаалга; /kids/... нь хаалттай
 */
const PUBLIC_EXACT = new Set(["/login", "/signup", "/forgot-password", "/reset-password", "/suulgah", "/offline", "/kids"]);
const PUBLIC_PREFIX = ["/auth/", "/api/"];

/** Хуучнаас session-ийг серверээр баталгаажуулдаг хэсгүүд (админ JWT, RLS). */
const VERIFIED_PREFIX = ["/admin", "/api", "/organization", "/teacher", "/dashboard", "/deployment-check"];

function isPublic(pathname: string): boolean {
  return PUBLIC_EXACT.has(pathname) || PUBLIC_PREFIX.some((prefix) => pathname.startsWith(prefix));
}

function isVerified(pathname: string): boolean {
  return VERIFIED_PREFIX.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { pathname, search } = request.nextUrl;

  if (isVerified(pathname)) {
    // Refresh session so Server Components receive the admin JWT for RLS.
    const { data } = await supabase.auth.getUser();
    if (data.user || pathname.startsWith("/api")) return response;
    return toLogin(request, pathname, search, response);
  }

  if (isPublic(pathname)) return response;

  // Бусад хуудас: cookie дэх session-ийг уншина (хугацаа дууссан бол л сүлжээгээр сэргээнэ),
  // тиймээс хуудас бүрд нэмэлт хүлээлт үүсгэхгүй.
  const { data } = await supabase.auth.getSession();
  if (data.session) return response;
  return toLogin(request, pathname, search, response);
}

function toLogin(request: NextRequest, pathname: string, search: string, from: NextResponse): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  if (pathname !== "/" && pathname !== "/home") url.searchParams.set("next", `${pathname}${search}`);
  const redirect = NextResponse.redirect(url);
  // Session сэргээх үед тавигдсан (эсвэл цэвэрлэгдсэн) cookie-г алдахгүй.
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: [
    // Статик файл, зураг, дуу, service worker, manifest-аас бусад бүх зам.
    "/((?!_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
