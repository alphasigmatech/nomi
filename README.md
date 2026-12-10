# Nomi — Community Screener & Watcher

A community-first market screener: public ticker discovery and general market direction, with signals, chart mapping and analysis available only to members who have **both an active subscription and verified introducing-broker (IB) registration**.

**Status:** planning pack and interactive visual prototype. Production authentication, billing, data ingestion, broker verification and TradingView integration are not implemented. The prototype contains fabricated demo data and no investment recommendations. Branding is provisional. The GitHub repository is public; no credentials, broker references or restricted vendor assets are included.

## Project decisions

| Decision | Placeholder |
|---|---|
| Launch market / ticker universe | [LAUNCH_MARKET] / [TICKER_UNIVERSE] |
| Data provider / freshness / update schedule | [DATA_PROVIDER] / [DATA_FRESHNESS] / [UPDATE_SCHEDULE] |
| Introducing broker / programme | [BROKER_NAME] / [IB_PROGRAM] |
| Verification method / ongoing eligibility | [BROKER_VERIFICATION_METHOD] / [IB_REVALIDATION_POLICY] |
| Billing provider / price / currency | [PAYMENT_PROVIDER] / [SUBSCRIPTION_PRICE] / [BILLING_CURRENCY] |
| Target jurisdictions / GitHub destination | [TARGET_JURISDICTIONS] / alphasigmatech/nomi |

The design demonstrates Forex, Commodities, Stocks and Crypto. Launch with one selected market and enable other categories only when data rights and operational support are confirmed. Demo symbols are illustrative and do not decide the launch universe.

## MVP

- Public: searchable category screener, bullish/neutral/bearish direction, timeframe, explicit freshness, and instrument chart.
- Registered: saved watcher grouped by category, account management, IB status and subscription status.
- Premium: published signals, chart mappings and written research.
- Admin: broker verification, research publishing, corrections and audit history.

Watcher means saved watchlists in this MVP. Automated alerts, automated signals, trade execution, broker-account connections, backtesting and community chat are deferred.

## Premium access policy

```text
premium = account_enabled AND subscription_entitlement_active AND ib_verification_approved
```

| Account | Subscription | IB | Premium |
|---|---|---|---|
| Enabled | Active | Approved | Allow |
| Enabled | Active | Any other state | Deny |
| Enabled | Inactive or expired | Any state | Deny |
| Disabled | Any | Any | Deny |

Preferred onboarding: register → submit IB reference → staff verifies with broker → subscribe → access research. Display both requirements before checkout. Broker credentials must never be collected. Approved registration is not inferred from a referral click.

Cancellation, payment-failure grace periods, refunds, verification expiry and ongoing broker-activity requirements remain policy decisions. Production defaults deny access without a confirmed current entitlement. Enforce eligibility on the server, database and private asset access; UI hiding alone is insufficient. Audit approval and revocation. Protect against shared-cache leaks and webhook replay.

## Market data and charting

TradingView Advanced Charts is a charting library, **not a data source**. Obtain library access and verify licence suitability for intended public and gated use. Supply separately licensed data through its Datafeed API. Confirm display, derived-data, historical-storage and paid-use rights for [DATA_PROVIDER]. Do not commit restricted vendor assets to a public repository.

Direction is a versioned, reproducible calculation on a documented timeframe, not simply the daily percentage change. Method and thresholds remain TBD. Display source timestamp, timeframe and stale/unavailable states. Never silently substitute synthetic values into production.

## Proposed production architecture

```mermaid
flowchart LR
  Provider[Licensed data provider] --> Worker[Scheduled ingestion and trends]
  Worker --> DB[(Postgres)]
  DB --> API[Server APIs and entitlement checks]
  API --> Public[Public screener and watcher]
  API --> Premium[Protected research and mappings]
  Billing[Verified billing webhooks] --> DB
  Admin[Admin IB verification and publishing] --> API
```

Recommended: Next.js + TypeScript, Supabase Postgres/Auth/private storage, a suitable billing provider, and Vercel for the web application. Worker hosting depends on the selected data workload. Use one repository with feature modules; no microservices required initially.

Core records: profiles, subscriptions, IB verifications, instruments (including venue/type), market bars where licensed, trend snapshots, watchlists/items, research posts, signals, chart mappings, audit events and processed webhook events. Retain original published signals and traceable revisions.

## Repository layout

```text
README.md
.github/ISSUE_TEMPLATE/task.md
.github/pull_request_template.md
docs/github-issues.md          # Milestone-organised backlog
docs/issues/I01.md … I14.md   # Published issue snapshots
docs/github-backlog.json     # Structured milestone and issue manifest
prototype/index.html          # Standalone interactive design
prototype/styles.css
prototype/app.js
scripts/verify-prototype.cjs   # Browser smoke checks + screenshots
```

Planned application directories when implementation begins:

```text
src/app/{(public),(account),(premium),admin,api}
src/components/{charts,screener,ui}
src/features/{access,billing,ib-verification,market-data,trends,watchlists,research}
src/jobs/
src/lib/
supabase/migrations/
tests/{integration,e2e}/
```

## Visual design

The prototype follows a dense, dark market-terminal layout: compact top navigation, four side-by-side market panels (Forex, Commodities, Stocks and Crypto), sparklines, direction distributions, world clocks, a saved-watcher summary and an instrument monitor. Category/search/direction filters, persistent stars and the two-requirement membership explanation are interactive. Panels reflow for tablet and mobile. World clocks use the current time; all quotes and direction remain fixed demo data.

![Screener desktop](prototype/screener-desktop.png)

![Watcher desktop](prototype/watcher-desktop.png)

[Mobile design](prototype/screener-mobile.png)

## Run the prototype

No build step or external assets are required. With Python 3 installed, from the repository root:

```sh
python -m http.server 3000 --bind 0.0.0.0 --directory prototype
```

Open your local `http://localhost:3000`. Filter categories/direction, search tickers, star instruments, switch to Watcher and inspect member requirements. Saved stars persist only in this browser's local storage, with an in-memory fallback if storage is unavailable. The chart is an illustrative SVG, not TradingView. No live quotes, payments, login or broker submissions take place.

## Deploy to Vercel

Import `alphasigmatech/nomi` with **Root Directory** set to the repository root (`./`) and **Framework Preset** set to **Other**. The committed `vercel.json` disables build/install commands and publishes `prototype/` as the static output directory. No environment variables or dependencies are needed for this prototype.

After deployment, `/` serves the terminal, with `/styles.css` and `/app.js` alongside it. If an existing deployment returns 404 at `/` but works at `/prototype/`, redeploy the latest `main` commit containing `vercel.json`. Leave Root Directory at `./`; setting it to `prototype` while also using an output directory of `prototype` would resolve the wrong directory.

## Milestones and issues

See the [complete backlog](docs/github-issues.md), with **14 issues across five milestones**:

1. Product and foundations — decisions, methodology, access policy and scaffold.
2. Public screener and watcher — ingestion, trends, screener and saved instruments.
3. Membership and eligibility — IB verification, billing and protected access.
4. Premium research and publishing — admin workflow, chart mapping and research.
5. Private beta and operations — integration checks, monitoring and launch readiness.

Each issue includes scope, dependencies and testable acceptance criteria. All **14 issues and five milestones are published** in [GitHub Issues](https://github.com/alphasigmatech/nomi/issues) and [Milestones](https://github.com/alphasigmatech/nomi/milestones). Dependencies link to the corresponding GitHub issues. Planning IDs such as I01 remain stable reference IDs. Area labels listed in issue bodies are suggested classifications; the milestone assignments are applied.

Suggested project board: Backlog → Ready → In progress → In review → Done. Use milestones and area labels; assign owners and dates when known. The existing repository is public. Keep production secrets and member information outside source control.

## Validation and definition of done

Prototype smoke checks cover category filters, search/empty results, direction filters, instrument selection, persistent stars, grouped watcher, membership explanation, keyboard dialog dismissal and mobile overflow. With Playwright available, run `node scripts/verify-prototype.cjs` against the server above.

Production completion requires meaningful checks for entitlement combinations, disabled accounts, direct premium API/storage requests, cross-member watchlists, replayed/out-of-order webhooks, expired subscription, revoked IB approval, stale feeds and retries. Also require accessible mobile flows, reviewed data licences, applicable referral/privacy/subscription disclosures, monitoring and a tested backup restore.
