import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import type { Database } from "@/lib/types";

/** Browser client. @supabase/ssr returns the same instance on repeated calls. */
export function createClient() {
  return createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY);
}

export type BrowserClient = ReturnType<typeof createClient>;
