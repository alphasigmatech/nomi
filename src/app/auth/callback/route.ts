import { NextResponse } from "next/server";
import {
  memberClient,
  appURL,
  memberConfigured,
} from "../../../server/member/supabase";
export async function GET(request: Request) {
  if (!memberConfigured())
    return NextResponse.redirect(new URL("/account?authError=1", request.url));
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const destination =
    url.searchParams.get("next") === "password"
      ? "/account/password"
      : "/account";
  try {
    if (code) {
      const client = await memberClient();
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL(destination, appURL()));
    }
  } catch {
    /* Show a recoverable, non-sensitive error. */
  }
  return NextResponse.redirect(new URL("/account?authError=1", appURL()));
}
