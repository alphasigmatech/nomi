import {
  memberConfigured,
  memberClient,
  brokerConfig,
  response,
  failure,
} from "../../../server/member/supabase";
export async function GET() {
  try {
    const broker = brokerConfig();
    if (!memberConfigured())
      return response({ configured: false, user: null, broker });
    const client = await memberClient();
    const {
      data: { user },
      error,
    } = await client.auth.getUser();
    if (!user) {
      // Missing/expired sessions are guests; service outages must not overwrite account state.
      if (
        error &&
        error.name !== "AuthSessionMissingError" &&
        error.status &&
        error.status >= 500
      )
        throw error;
      return response({ configured: true, user: null, broker });
    }
    return response({
      configured: true,
      user: {
        id: user.id,
        email: user.email,
        verified: Boolean(user.email_confirmed_at),
        name:
          typeof user.user_metadata?.display_name === "string"
            ? user.user_metadata.display_name
            : "",
        admin: user.app_metadata?.nomi_role === "admin",
      },
      broker,
    });
  } catch (error) {
    return failure(error);
  }
}
