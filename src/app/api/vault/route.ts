import {
  authenticated,
  body,
  sameOrigin,
  response,
  failure,
  MemberError,
} from "../../../server/member/supabase";
import { prompts } from "../../../features/workspace/prompts";
export async function GET() {
  try {
    const { client, user } = await authenticated();
    const { data, error } = await client
      .from("vault_saves")
      .select("prompt_id")
      .eq("user_id", user.id);
    if (error) throw error;
    return response({ saved: data.map((row) => row.prompt_id) });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const { client, user } = await authenticated();
    const { id, save } = await body(request, 512);
    if (typeof save !== "boolean" || !prompts.some(([key]) => key === id))
      throw new MemberError("Invalid prompt.", 400);
    const table = client.from("vault_saves");
    const { error } = save
      ? await table.insert({ user_id: user.id, prompt_id: id })
      : await table.delete().eq("user_id", user.id).eq("prompt_id", id);
    if (error && !(save && error.code === "23505")) throw error;
    return response({ saved: save });
  } catch (e) {
    return failure(e);
  }
}
