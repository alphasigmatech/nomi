# Activate Nomi member accounts

The application is implemented for Supabase Auth and Postgres. Until the settings below are present, `/account` explains that setup is pending and disables account submission. Guest Watcher functionality stays available. No demo user is treated as an authenticated member.

## 1. Create the Supabase project

Create a new project in your Supabase organisation at https://supabase.com/dashboard. Select the project's region and plan in your own account. Keep the database password in your password manager; Nomi does not need it at runtime.

Open the SQL editor and run [`supabase/migrations/202612110001_members.sql`](../../supabase/migrations/202612110001_members.sql). Alternatively link the Supabase CLI to the new project and use `supabase db push`. This migration is for a new project and should be applied once. Test it in a non-production project before enabling accounts on an established project.

It creates private member preferences, IB requests, an audit log and subscription entitlements. Row-level security is enabled on every table. Members can only read/update their own preferences; review decisions must go through the administrator-only review function.

## 2. Configure authentication

In Supabase Authentication:

- Enable email/password sign-in and **Confirm email**.
- Set the Site URL to `https://nomi-pied.vercel.app`.
- Allow `https://nomi-pied.vercel.app/auth/callback**` for confirmation and password recovery. The application only redirects callbacks to `/account` or `/account/password`.
- For local development, also allow `http://localhost:3000/auth/callback**`.
- Configure the project's email delivery/SMTP so confirmation and reset messages reach real members. Supabase's built-in sender may restrict recipients or email volume.
- Set a minimum password length of 12. Leave authentication rate limits enabled.

The app uses a server-side PKCE code exchange and HTTP-only session cookies. Confirmation/reset emails must be opened in the browser that requested them. Preview deployments require explicit redirect configuration; production URLs are not interchangeable with arbitrary previews.

## 3. Set Vercel environment variables

In the **Nomi** project's Vercel environment settings, add these for Production (and the appropriate values for any separate test environment):

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | The new project's URL |
| `SUPABASE_PUBLISHABLE_KEY` | Its publishable key (legacy anon key is also supported) |
| `APP_URL` | `https://nomi-pied.vercel.app` |

Redeploy after setting them. Do not put a Supabase secret/service-role key in a browser variable or into this repository. The web app does **not** need a service-role key.

## 4. Confirm member behaviour

1. Create an account at `/account`, open its confirmation email in the same browser, then sign in.
2. Import browser favourites explicitly if desired. Import merges missing favourites without replacing cloud order/layout.
3. Change favourites, card order, category order and Watcher panel sizes. Wait for **Cloud saved**.
4. Sign in from a second browser and check the preferences.
5. Make conflicting edits from two devices. The older device must show **Unsaved changes**, and must not overwrite the newer cloud version. “Load cloud version (discard unsaved changes)” is an explicit discard action.
6. Sign out. Guest preferences must reappear; member preferences must not be written into guest local storage.
7. Verify password reset and change-password flows using real email delivery.

Cloud sync covers **Watcher** favourites, card ordering, category ordering and Watcher panel dimensions. Overview dashboard panel settings are still browser-local in this release. Offline edits are kept in memory, with a warning before leaving; they are not cached as account data in browser local storage.

## 5. Configure the IB program when ready

Leave these unset while the broker is a placeholder:

| Variable | Purpose |
| --- | --- |
| `BROKER_NAME` | Agreed broker name |
| `IB_PROGRAM` | Agreed introducing-broker program label |
| `IB_REGISTRATION_URL` | Real HTTPS registration/referral link |

Registration links and verification submissions remain disabled until the broker name and URL are configured. Members submit only an account reference and consent to verification. Do not ask for trading passwords or identity documents in this form.

## 6. Assign an administrator and review requests

There is no automatic first-user admin and no client-editable role. An administrator must be assigned through Supabase's trusted Auth Admin API using `app_metadata.nomi_role = "admin"`. `user_metadata` is never trusted for permissions.

The optional helper [`scripts/grant-member-admin.mjs`](../../scripts/grant-member-admin.mjs) requires `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `NOMI_ADMIN_USER_ID` in a **trusted local shell environment**. It preserves existing app metadata. Do not run it for an unverified identity or put the secret key into Vercel for this app. Sign out and back in after changing the role so the access token gets the new role.

Open `/account/admin`. Check each reference against the broker's records before approving. Approve/reject applies only to pending requests; revoke applies only to verified requests. Rejections/revocations require a member-visible reason. Reviews use version checks and record the actor and decision in an audit log.

A broker integration is **not** connected automatically by this code; manual review is the initial workflow.

## Premium access

Billing is not connected in this release. All accounts default to inactive subscription access. The database function `has_premium_access()` returns true only when the signed-in user has **verified IB registration AND an active subscription with a future expiry**. Future premium endpoints must enforce this function server-side; hiding UI is not sufficient. Populate entitlement records only through trusted billing/administration code after billing is implemented.

## Verification commands

- `npm run build`
- `npm run test:member-database` — actual embedded PostgreSQL engine, with simulated Supabase Auth roles/claims; validates RLS, revisions, reviews and the access rule.
- `npm run test:member-ui` — browser tests with mocked auth/data responses, plus real unauthenticated/origin checks. Does not send emails or claim a live Supabase integration test.
- `npm run test:e2e` and the existing Watcher tests — guest regressions.

Live signup, email delivery and cloud persistence must also be tested against the newly configured Supabase project before announcing accounts as active.

## Google and GitHub sign-in

Nomi supports both providers through Supabase's server-side PKCE flow. The account
page reads provider availability from Supabase; buttons stay disabled until the
provider is enabled. No extra Vercel secrets or deployment are needed to enable a
provider. OAuth client secrets belong only in Supabase's provider settings.

For the current Nomi Supabase project, both providers use this **provider callback**:

`https://amtqhvbqtvnerxdjizgk.supabase.co/auth/v1/callback`

This differs from Nomi's application callback, `https://nomi-pied.vercel.app/auth/callback`.
Supabase receives the provider response first and then redirects back to Nomi.

### GitHub

1. Open https://github.com/settings/developers and create an **OAuth App**.
2. Name: `Nomi Terminal`; Homepage: `https://nomi-pied.vercel.app`.
3. Authorization callback URL: the Supabase provider callback above.
4. Generate a client secret. Enter the client ID and secret in Supabase →
   Authentication → Sign In / Providers → GitHub, then enable and save.

### Google

1. Open https://console.cloud.google.com/auth/overview and select or create a project.
2. Configure the app's branding, audience and contact details. While in Testing,
   add the Google accounts that will test Nomi as test users.
3. Create a **Web application** OAuth client. Authorized JavaScript origin:
   `https://nomi-pied.vercel.app`. Authorized redirect URI: the Supabase provider
   callback above. Follow any domain/branding verification Google requires before
   opening the consent screen to the public.
4. Enter the client ID and secret in Supabase → Authentication → Sign In /
   Providers → Google, then enable and save. Leave email verification checks on.

Reload `/account` after saving. Test each provider's consent and cancellation,
then sign in in a second browser and check Watcher preferences. These OAuth flows
can be tested without a Nomi custom domain or SMTP sender; email/password signup
and recovery still require working email delivery. Use the same provider/account
across sessions. Nomi stores preferences by Supabase user ID and does not manually
merge different accounts or grant premium/admin access on social sign-in.
