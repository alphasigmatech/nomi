import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
export const memberConfigured = () =>
  Boolean(
    process.env.SUPABASE_URL &&
    process.env.SUPABASE_PUBLISHABLE_KEY &&
    process.env.APP_URL,
  );
export function appURL() {
  const url = new URL(process.env.APP_URL || "http://localhost:3000");
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:")
    throw new Error("APP_URL must use HTTPS");
  return url.origin;
}
export async function memberClient() {
  if (!memberConfigured())
    throw new MemberError("Member accounts are not connected yet.", 503);
  const jar = await cookies();
  return createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      },
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (values) =>
          values.forEach(({ name, value, options }) =>
            jar.set(name, value, options),
          ),
      },
    },
  );
}
export class MemberError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function authenticated() {
  const client = await memberClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user || !data.user.email_confirmed_at)
    throw new MemberError("Sign in with a verified email to continue.", 401);
  return { client, user: data.user };
}
export function sameOrigin(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    throw new MemberError("Request origin is not allowed.", 403);
}
export async function body(request: Request, maxLength = 100_000) {
  const text = await request.text();
  if (text.length > maxLength)
    throw new MemberError("Request is too large.", 413);
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new Error();
    return value;
  } catch {
    throw new MemberError("Invalid request.", 400);
  }
}
export function response(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export function failure(error: unknown) {
  return response(
    {
      error:
        error instanceof MemberError
          ? error.message
          : "The member service is unavailable. Please try again.",
    },
    error instanceof MemberError ? error.status : 503,
  );
}
export function brokerConfig() {
  const name = process.env.BROKER_NAME || "[BROKER_NAME]";
  let registrationURL: string | null = null;
  try {
    const url = new URL(process.env.IB_REGISTRATION_URL || "");
    if (url.protocol === "https:" && process.env.BROKER_NAME)
      registrationURL = url.href;
  } catch {
    /* Broker remains a placeholder. */
  }
  return {
    name,
    program: process.env.IB_PROGRAM || "[IB_PROGRAM]",
    registrationURL,
    configured: Boolean(registrationURL),
  };
}
