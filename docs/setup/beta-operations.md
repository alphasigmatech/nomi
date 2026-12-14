# Nomi beta operations

Use the [release skill](../../.agents/skills/nomi-build/SKILL.md) for each change. The operator running the beta owns triage. Assign a contact and backup before inviting participants. Show [Trust & access](/src/app/trust/page.tsx) in onboarding.

## Release and monitoring

- Check the GitHub Actions build and match the Vercel production commit. Run **Check Nomi production** manually in GitHub Actions if the host does not send a successful production deployment event. The same command works locally with Node 24 using `node scripts/check-release.mjs`. Subscribe the responsible maintainer to workflow failures. Verify delivery before relying on alerts.
- The read-only check retries once, checks principal pages, makes anonymous requests to private APIs, checks the community feed and tests official data coverage. Treasury observations older than ten days, CFTC or stress reports older than 21 days and unavailable news sources fail the check. A usable stress fallback is identified separately. Each threshold is a smoke test, not a service commitment.
- Review Overview source dates and widget content on the actual presentation network. Check Vercel function errors by route and time, and inspect Supabase availability. Never copy request bodies, cookies, tokens, journal text or broker references into tickets or logs.
- Confirm with dedicated test accounts that Watcher syncs, premium access requires both conditions for members and admin preview works. Test a private manual entry and withdrawal of a test submission in staging only. Exercise keyboard navigation and phone widths. Rehearse MT5 with a demo account on Windows before displaying a real session.

## Triage and rollback

1. Record UTC time, affected route, deployment SHA, expected behaviour and redacted evidence. Stop invitations for a privacy issue, unavailable access control or misleading market data.
2. If private data appears publicly, restrict the affected service immediately, revoke compromised sessions and remove public copies where possible. Keep a restricted incident timeline. Escalate for notification review. Hide unsafe community posts and archive incorrect research from their admin pages.
3. For a release regression, restore the last compatible deployment through Vercel. Review migrations separately. Avoid dropping tables to reverse a code change. For a feed failure, check the upstream publisher, preserve the observation date, and avoid representing cached values as current.
4. Verify the fix with focused tests, CI and live anonymous checks. Reopen only after a second access check. Record impact, root cause, recovery time and prevention.

## Backups and recovery

- Verify the Supabase project's actual backup frequency, retention, point-in-time recovery entitlement and storage coverage. Agree recovery objectives before collecting production records.
- The CI database suite creates synthetic members, saves a disposable PGlite backup, restores an independent instance and checks Journal ownership after restore. Run `node scripts/verify-workspace-db.mjs` to repeat it. It does not exercise hosted backups.
- For a hosted drill, use an isolated, access-restricted recovery project. Disable external messages and jobs, restore a selected backup per Supabase's current procedure, and reconcile schema versions, row counts, grants, policies and any separately stored objects. Verify owner isolation, revocation, draft privacy and public summaries. Record elapsed time and gaps. Remove the temporary copy under the retention policy. Never restore over production as a test.

## Support, moderation and data requests

Verify identity through an existing authenticated channel. Record only a random case ID, category, affected route, time and disposition. Never request credentials. Confirm scope before any deletion. Members can remove individual trades, bookmarks, favourites, community posts and connections. For full deletion, review research attribution, audit and legal retention obligations before removing account records and related data. Document backup expiry separately. Agree a retention schedule and private support contact before wider release.

Use the review queue to check posts and replies for secrets, personal data, copied paid material, trade instructions and promotions. An approval makes the text public. Review private reports and hide unsafe material promptly. A public alias is pseudonymous. Text can still identify the author. Helpful votes measure engagement only.

## Outstanding launch decisions

- Keep broker onboarding closed pending a written agreement, regional review and data display rights. Do not present an implied partnership.
- Keep subscriptions manual. Payment provider, pricing, refunds, webhook replay tests and paid conversion reporting require a billing decision.
- Finalise the licensed feed, trend rules and drawing rights before building custom data ingestion and chart overlays. The current widgets are hosted by TradingView.
- Approve legal terms, referral disclosures, retention, incident contacts and monitoring delivery for the chosen jurisdictions. Validate the hosted restore process and actual MT5 configuration.
- For each invited user test, record a pseudonymous case ID, device, task, expected result, observed result, severity, owner and retest status in a private tracker. Track verified approvals separately from requests and actual payments separately from manual eligibility. No participant feedback or paid conversions are assumed.
