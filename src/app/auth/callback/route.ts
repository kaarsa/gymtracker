import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const EMAIL_OTP_TYPES: readonly string[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/** Lands sign-up confirmations and magic links, for both `?code=` and `?token_hash=` email templates. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type");

  const url = request.nextUrl.clone();
  url.search = "";

  const supabase = await createClient();
  let failed = true;
  if (code) {
    failed = Boolean((await supabase.auth.exchangeCodeForSession(code)).error);
  } else if (tokenHash && type && EMAIL_OTP_TYPES.includes(type)) {
    failed = Boolean((await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType })).error);
  }

  url.pathname = failed ? "/login" : "/";
  if (failed) url.searchParams.set("error", "link");
  return NextResponse.redirect(url);
}
