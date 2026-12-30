import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/env";

function isPublic(pathname: string) {
  return pathname === "/login" || pathname.startsWith("/auth/");
}

/** Refreshes the Supabase session cookie and routes visitors by sign-in state. */
export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;
  let response = NextResponse.next({ request });
  let signedIn = false;

  if (isSupabaseConfigured) {
    const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        },
      },
    });
    // Must run right after creating the client: this is what refreshes an expired token.
    const { data } = await supabase.auth.getClaims();
    signedIn = Boolean(data);
  }

  const target = !signedIn && !isPublic(pathname) ? "/login" : signedIn && pathname === "/login" ? "/" : null;
  if (!target) return response;

  const url = request.nextUrl.clone();
  url.pathname = target;
  url.search = "";
  const redirect = NextResponse.redirect(url);
  // Carry over refreshed cookies, or the browser would keep a spent refresh token.
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}
