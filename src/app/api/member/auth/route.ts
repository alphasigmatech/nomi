import {
  appURL,
  memberClient,
  authenticated,
  sameOrigin,
  body,
  response,
  failure,
  MemberError,
} from "../../../../server/member/supabase";
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const input = await body(request);
    const client = await memberClient();
    const email =
      typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    const password = typeof input.password === "string" ? input.password : "";
    if (
      ["signin", "signup", "reset"].includes(input.action) &&
      (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    )
      throw new MemberError("Enter a valid email address.", 400);
    if (
      ["signup", "password"].includes(input.action) &&
      (password.length < 12 || password.length > 128)
    )
      throw new MemberError(
        "Use a password between 12 and 128 characters.",
        400,
      );
    if (input.action === "signup") {
      const name =
        typeof input.name === "string" ? input.name.trim().slice(0, 80) : "";
      const { error } = await client.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: name },
          emailRedirectTo: `${appURL()}/auth/callback`,
        },
      });
      if (error)
        throw new MemberError(
          error.status === 429
            ? "Please wait before requesting another email."
            : "Unable to create the account. Try signing in or resetting your password.",
          error.status === 429 ? 429 : 400,
        );
      return response({
        message:
          "Check your email to confirm your account, then sign in. If you already have an account, use sign in or reset password.",
      });
    }
    if (input.action === "signin") {
      if (!password || password.length > 128)
        throw new MemberError("Enter your password.", 400);
      const { error } = await client.auth.signInWithPassword({
        email,
        password,
      });
      if (error)
        throw new MemberError(
          "Sign-in failed. Check your credentials and confirm your email.",
          401,
        );
      return response({ message: "Signed in." });
    }
    if (input.action === "signout") {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error)
        throw new MemberError("Could not sign out. Please try again.", 503);
      return response({ message: "Signed out." });
    }
    if (input.action === "reset") {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: `${appURL()}/auth/callback?next=password`,
      });
      if (error && error.status === 429)
        throw new MemberError(
          "Please wait before requesting another email.",
          429,
        );
      if (error)
        throw new MemberError(
          "Password reset is temporarily unavailable.",
          503,
        );
      return response({
        message:
          "If an account exists, a password-reset email is on its way. Open it in this browser.",
      });
    }
    if (input.action === "password") {
      await authenticated();
      const { error } = await client.auth.updateUser({ password });
      if (error)
        throw new MemberError(
          "Unable to update the password. Request a new reset link or reauthenticate.",
          400,
        );
      return response({ message: "Password updated." });
    }
    throw new MemberError("Unknown account action.", 400);
  } catch (error) {
    return failure(error);
  }
}
