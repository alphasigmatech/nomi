# Premium research pilot

The publisher is `/research/admin`; the member library is `/research`. The terminal's Research link opens the library. Both use the existing dark terminal layout.

## Database and access

Apply `supabase/migrations/202612110002_research.sql` after the member migration. It adds research posts, publishing audit events, entitlement revision numbers and manual subscription audit events. Applied to the Nomi Supabase project on 11 December 2026.

Authenticated members can read only published research and only while `has_premium_access()` is true: verified IB registration **and** active subscription with a future expiry. Research APIs enforce this rule; PostgreSQL RLS also protects direct queries. Guests, drafts and archived content are excluded. Admins may preview all research through the publisher, but the member library continues to require both conditions even for admins.

All mutations use administrator-only database functions with version checks and append-only audit events. Admin status is trusted `app_metadata.nomi_role`, never client/user-editable metadata. After admin assignment, sign out and back in to refresh the role in the session token.

## Publishing

1. Open the publisher and select New research.
2. Enter title, category, instrument, research type and content.
3. Save draft, inspect Preview, then Publish research.
4. Select an existing post to edit it. Save draft unpublishes it; Archive removes it from the member library without deleting history.
5. If a conflicting update is reported, copy any unsaved work, refresh the queue and reopen the latest post.

Content is plain text, rendered without HTML execution. No public content previews, image uploads or attachments are included. External private attachments would need a separate protected storage implementation. Publishing audit events are stored in `research_audit`; they record actor, transition, version and time, not full revision snapshots.

## Manual subscriptions

Use the Manual subscriptions panel beneath the publisher. Find a confirmed member by exact email. Choose a future expiry in your local time and enter an activation/reference note. Activate/extend or cancel the subscription. The panel shows the latest 20 changes. These actions do not charge anyone and do not verify IB affiliation.

Broker name/program stay placeholders. IB submission stays disabled until actual broker configuration is provided. Do not mark IB verified merely to simulate payment or bypass the access rule. The existing `/account/admin` queue is for real broker-record verification once configured.

## Limits and validation

The library and editorial queue display the latest 100 matching posts. Library filters cover category/type and title/instrument search within those results. The reader refreshes on focus and every minute; server/database checks apply on every fetch. Content already delivered to a member cannot be retracted from their possession.

Checks: `npm run build`, `npm run test:research-database`, `npm run test:research-ui` (local app on port 3108 by default). Database tests use embedded PostgreSQL with simulated Auth claims; UI tests mock member/research responses. Real provider consent and a complete paid-member pilot should also be checked before public launch.
