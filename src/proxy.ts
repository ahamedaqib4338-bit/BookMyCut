import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Keeps logins fresh, and sends signed-out visitors from dashboards to the login page. Each page still checks roles. */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  request.headers.set("x-path", pathname + search); // lets a page send people back to itself after login
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list, headers) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
        },
      },
    },
  );
  // Also refreshes an expired login, so nothing may run between creating the client and this.
  const { data } = await supabase.auth.getClaims();

  if (data || !/^\/(account|owner|admin)(\/|$)/.test(pathname)) return response;
  const login = new URL("/login", request.url);
  login.searchParams.set("next", pathname + search);
  const away = NextResponse.redirect(login);
  response.cookies.getAll().forEach((c) => away.cookies.set(c));
  return away;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"],
};
