import {
  availableOAuthProviders,
  oauthProviders,
  type OAuthProvider,
} from "../../../../server/member/oauth";
import {
  appURL,
  body,
  failure,
  memberClient,
  MemberError,
  response,
  sameOrigin,
} from "../../../../server/member/supabase";

export async function GET() {
  try {
    return response({ providers: await availableOAuthProviders() });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const input = await body(request);
    if (!oauthProviders.includes(input.provider))
      throw new MemberError("Choose Google or GitHub.", 400);
    const provider = input.provider as OAuthProvider;
    if (!(await availableOAuthProviders())[provider])
      throw new MemberError("This sign-in provider is not connected yet.", 503);
    const client = await memberClient();
    const { data, error } = await client.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${appURL()}/auth/callback`,
        skipBrowserRedirect: true,
      },
    });
    if (error || !data.url)
      throw new MemberError("Unable to start sign-in. Please try again.", 503);
    return response({ url: data.url });
  } catch (error) {
    return failure(error);
  }
}
