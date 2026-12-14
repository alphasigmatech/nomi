import {
  authenticated,
  failure,
  MemberError,
  response,
} from "../../../server/member/supabase";
export async function GET(request: Request) {
  try {
    const days = Number(new URL(request.url).searchParams.get("days") || 0);
    if (![0, 7, 30, 90].includes(days))
      throw new MemberError("Choose a supported period.", 400);
    const { client } = await authenticated();
    const { data, error } = await client.rpc("journal_performance", { days });
    if (error || !data) throw new Error("Performance unavailable");
    return response(data);
  } catch (e) {
    return failure(e);
  }
}
