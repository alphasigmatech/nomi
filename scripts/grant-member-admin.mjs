// Run only in a trusted local shell. Never expose this key in frontend configuration.
import { createClient } from "@supabase/supabase-js";
const { SUPABASE_URL, SUPABASE_SECRET_KEY, NOMI_ADMIN_USER_ID } = process.env;
if (
  !SUPABASE_URL ||
  !SUPABASE_SECRET_KEY ||
  !/^[0-9a-f-]{36}$/i.test(NOMI_ADMIN_USER_ID || "")
)
  throw new Error(
    "Set SUPABASE_URL, SUPABASE_SECRET_KEY and NOMI_ADMIN_USER_ID securely in the environment.",
  );
const client = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data, error } = await client.auth.admin.getUserById(NOMI_ADMIN_USER_ID);
if (error || !data.user?.email_confirmed_at)
  throw new Error("Target user not found or email not confirmed.");
const result = await client.auth.admin.updateUserById(NOMI_ADMIN_USER_ID, {
  app_metadata: { ...data.user.app_metadata, nomi_role: "admin" },
});
if (result.error) throw new Error("Admin role update failed.");
console.log(
  "Administrator role assigned. The member must sign out and back in.",
);
