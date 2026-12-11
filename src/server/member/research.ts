import { authenticated, MemberError } from "./supabase";
export async function researchAdmin() {
  const session = await authenticated();
  if (session.user.app_metadata?.nomi_role !== "admin")
    throw new MemberError("Administrator access is required.", 403);
  return session;
}
