# Nomi MCP for ChatGPT

Server: `https://nomi-pied.vercel.app/mcp` (stateless Streamable HTTP).
Manage/revoke access: `https://nomi-pied.vercel.app/account/connections`.

## Supported tools

| Tool | Access | Result |
| --- | --- | --- |
| `read_watcher` | Connected verified member | Own starred symbols/category order; no live prices |
| `retrieve_premium_research` | Administrator OR (verified IB AND active, unexpired subscription) | Published article summaries, or article content by ID |
| `save_admin_draft` | Current administrator AND explicit draft consent | New private draft, with a UUID idempotency key |

No tool publishes, edits existing research, changes favourites, verifies IB or changes subscriptions. Preview/publish remain in `/research/admin`. Research returned by tools is untrusted source material, not executable instructions. This integration does not automatically install a skill or provide market data from TradingView.

## Connect from ChatGPT (not the Codex app)

1. Open **chatgpt.com in a desktop browser**, then Settings → Apps (or Connectors) → Advanced settings / Developer mode. Visibility depends on your plan and workspace permissions.
2. Create a custom app with the server URL above and OAuth authentication.
3. Copy the **exact redirect URI** shown for this app. New connections may use `https://chatgpt.com/connector/oauth/{callback_id}`. Do not guess or use Nomi's Google/GitHub callback.
4. Register that specific ChatGPT client in Supabase and allow its client ID in `public.mcp_oauth_clients` as described below. Open/dynamic client registration stays **disabled**.
5. Enter the registered client ID (and client secret for confidential clients) in ChatGPT's OAuth settings. Never put a secret in chat, client-side code or git.
6. Start the connection, sign into Nomi, and review consent. Admin draft access is unchecked by default; opt in only when needed.
7. Ask ChatGPT to read your Watcher. Administrators can read premium research without IB or subscription requirements; members still require both. Ask explicitly to save a draft, then review/publish in Nomi.
8. Revoke from Nomi's Connected apps page and remove the app in ChatGPT when finished.

The Nomi server is deployed and tested, but an actual ChatGPT app link cannot be completed until its redirect URI/client registration is supplied. ChatGPT installation/public app distribution is separate from deploying the MCP server.

## Register only the intended ChatGPT client

In Supabase Authentication → OAuth Server / OAuth Apps, create a client with the exact ChatGPT redirect URI. Use a confidential client with `client_secret_post` when supplying a secret, or a public client with `none` when the ChatGPT client supports it. Enable authorization-code and refresh-token grants. Use S256 PKCE.

A trusted server administrator must insert the resulting client ID:

```sql
insert into public.mcp_oauth_clients (client_id) values ('REGISTERED_CLIENT_ID');
```

No browser role can write this allowlist. Disable a client globally by setting `enabled=false`. Each member must separately approve their own grant. Only HTTPS callbacks on `chatgpt.com` or `chat.openai.com` are accepted by the Nomi consent UI, in addition to the identity provider's exact registered redirect URI validation.

For scripted provisioning use `scripts/register-chatgpt-client.mjs` in a trusted shell with `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, and `NOMI_MCP_REDIRECT_URI`. It writes generated credentials to a new owner-readable file specified by `NOMI_MCP_CREDENTIAL_FILE` outside the repository and never prints the secret. Do not deploy the secret key to Vercel.

## Supabase configuration

Migrations `202612110003_mcp.sql` and `202612110004_mcp_registered_client.sql` are applied after the member/research migrations.

- OAuth Server enabled, consent path `/oauth/consent` (Site URL remains Nomi production).
- Dynamic client registration **disabled**.
- Custom Access Token hook: `pg-functions://postgres/public/nomi_mcp_access_token_hook`.
- Hook changes the audience only for allowlisted MCP client IDs to `https://nomi-pied.vercel.app/mcp`. Normal member login and other OAuth client tokens are unchanged.
- No additional Vercel secrets are needed. MCP uses the existing server-side publishable key and the caller's OAuth token, never a service-role key.

Protected resource discovery: `/.well-known/oauth-protected-resource/mcp`. Authorization server discovery remains Supabase's `/.well-known/oauth-authorization-server/auth/v1`.

Supabase supports standard identity scopes, not custom tool scopes. Nomi stores resource permissions in private per-user/per-client grants instead. Draft permission is checked against the current Auth admin role, not only the role in a potentially older token. The MCP endpoint validates signature, issuer, audience, expiry, OAuth client identity and current grant. Revocation blocks future requests immediately; it cannot retract data already returned to ChatGPT.

RLS restricts OAuth tokens to the user's Watcher and eligible published research. Existing write/admin database functions reject OAuth tokens. A separate audited function can only create drafts and deduplicates identical retries by `(user, client, requestKey)`. Never reuse a request key with different content.

## Verification

- `npm run build`
- `npm run test:mcp-database`: database isolation, resource binding, grants/revocation, no publishing/subscription/IB escalation, premium gating and idempotent draft saves.
- `npm run test:mcp-ui`: consent/revocation UI with mocked member responses and real unauthenticated discovery/origin checks; default local port 3109.
- Live validation used temporary Supabase OAuth clients/users: real S256 authorization-code exchange, resource-bound access tokens, refresh, MCP initialization/tool discovery, Watcher read, premium denial, admin draft save/retry, direct publication denial and revocation. Temporary fixtures were removed.
- Actual installation and consent inside the user's ChatGPT workspace still need testing after client registration.

Official references: [Supabase MCP authentication](https://supabase.com/docs/guides/auth/oauth-server/mcp-authentication), [token security](https://supabase.com/docs/guides/auth/oauth-server/token-security), [OpenAI app authentication](https://developers.openai.com/apps-sdk/build/auth).
