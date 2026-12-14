import { researchAdmin } from "../../../../server/member/research";
import { response, failure } from "../../../../server/member/supabase";
export async function GET() {
  try {
    const { client } = await researchAdmin();
    const { data, error } = await client.rpc("community_analytics");
    if (error || !data) throw new Error("Analytics unavailable");
    return response(data);
  } catch (e) {
    return failure(e);
  }
}
