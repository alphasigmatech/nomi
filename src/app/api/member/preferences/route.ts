import {
  authenticated,
  sameOrigin,
  body,
  response,
  failure,
  MemberError,
} from "../../../../server/member/supabase";
import { validPreferences } from "../../../../features/member/preferences";
export async function GET() {
  try {
    const { client, user } = await authenticated();
    const { data, error } = await client
      .from("member_preferences")
      .select("preferences,version")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;
    return response({
      preferences: data?.preferences ?? null,
      version: data?.version ?? 0,
    });
  } catch (error) {
    return failure(error);
  }
}
export async function PUT(request: Request) {
  try {
    sameOrigin(request);
    const { client, user } = await authenticated();
    const input = await body(request);
    if (
      !validPreferences(input.preferences) ||
      !Number.isSafeInteger(input.version) ||
      input.version < 0
    )
      throw new MemberError("Invalid workspace preferences.", 400);
    const row = {
      preferences: input.preferences,
      version: input.version + 1,
      updated_at: new Date().toISOString(),
    };
    const result =
      input.version === 0
        ? await client
            .from("member_preferences")
            .insert({ ...row, user_id: user.id })
            .select("version")
            .single()
        : await client
            .from("member_preferences")
            .update(row)
            .eq("user_id", user.id)
            .eq("version", input.version)
            .select("version")
            .maybeSingle();
    if (result.error?.code === "23505" || (!result.error && !result.data))
      throw new MemberError(
        "Your cloud preferences changed on another device. Load the cloud version before saving again.",
        409,
      );
    if (result.error) throw result.error;
    return response({ version: result.data!.version });
  } catch (error) {
    return failure(error);
  }
}
