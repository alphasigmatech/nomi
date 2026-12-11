import { memberConfigured, MemberError } from "./supabase";

export const oauthProviders = ["google", "github"] as const;
export type OAuthProvider = (typeof oauthProviders)[number];

export async function availableOAuthProviders(): Promise<
  Record<OAuthProvider, boolean>
> {
  if (!memberConfigured()) return { google: false, github: false };
  const result = await fetch(`${process.env.SUPABASE_URL}/auth/v1/settings`, {
    headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY! },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!result.ok)
    throw new MemberError("Sign-in options are temporarily unavailable.", 503);
  const settings = await result.json();
  return {
    google: settings.external?.google === true,
    github: settings.external?.github === true,
  };
}
