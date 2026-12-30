import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Everything except static files and PWA assets, which must load while signed out.
  matcher: ["/((?!_next/static|_next/image|icons/|manifest.json|sw.js|offline.html|favicon.ico|icon|apple-icon).*)"],
};
