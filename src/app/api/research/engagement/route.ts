import { cookies } from "next/headers";
import {
  authenticated,
  memberClient,
  body,
  failure,
  response,
  sameOrigin,
  MemberError,
} from "../../../../server/member/supabase";
import { researchAdmin } from "../../../../server/member/research";
const receipt = "nomi-research-visit";
export async function GET() {
  try {
    const { client } = await researchAdmin();
    const { data, error } = await client.rpc("research_engagement");
    if (error) throw error;
    return response({ rows: data });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const { action, id } = await body(req, 512);
    const jar = await cookies();
    if (action === "claim") {
      const token = jar.get(receipt)?.value;
      if (token) {
        const { client } = await authenticated();
        const { error } = await client.rpc("claim_research_visit", {
          p_receipt: token,
        });
        if (error) throw error;
        jar.delete(receipt);
      }
      return response({ ok: true });
    }
    if (
      ![
        "view",
        "whatsapp",
        "telegram",
        "facebook",
        "copy",
        "download",
      ].includes(action) ||
      typeof id !== "string" ||
      !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
    )
      throw new MemberError("Invalid event.", 400);
    const client = await memberClient();
    const { data, error } = await client.rpc("record_research_event", {
      p_id: id,
      p_action: action,
    });
    if (error) throw error;
    if (action === "view" && data) {
      jar.set(receipt, data, {
        httpOnly: true,
        secure: req.url.startsWith("https:"),
        sameSite: "lax",
        path: "/",
        maxAge: 604800,
      });
    }
    return response({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
