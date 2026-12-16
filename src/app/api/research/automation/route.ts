import { z } from "zod";
import { researchAdmin } from "../../../../server/member/research";
import {
  response,
  failure,
  body,
  sameOrigin,
  MemberError,
} from "../../../../server/member/supabase";

async function panel(request?: Request) {
  try {
    if (request) sameOrigin(request);
    const { client } = await researchAdmin();
    const settings = request
      ? z
          .object({
            enabled: z.boolean(),
            sessions: z.boolean(),
            events: z.boolean(),
            previews: z.boolean(),
          })
          .strict()
          .safeParse(await body(request, 500))
      : null;
    if (
      settings &&
      (!settings.success ||
        (settings.data.enabled &&
          !settings.data.sessions &&
          !settings.data.events))
    )
      throw new MemberError(
        "Choose a schedule before enabling automation.",
        400,
      );
    const { data, error } = await client.rpc("research_automation_admin", {
      settings: settings?.data ?? null,
    });
    if (error)
      throw new MemberError(
        "Automation settings unavailable. Check the scheduler installation.",
        503,
      );
    return response(data);
  } catch (e) {
    return failure(e);
  }
}
export async function GET() {
  return panel();
}
export async function POST(request: Request) {
  return panel(request);
}
