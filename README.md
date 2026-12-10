# Nomi — Community Screener & Watcher

A community-first market screener: public ticker discovery and general market direction, with signals, chart mapping and analysis available only to members who have **both an active subscription and verified introducing-broker (IB) registration**.

**Status:** Next.js App Router application with React and TypeScript, plus an MVP planning pack. Production authentication, billing, data ingestion, broker verification and the licensed Advanced Charts integration are not implemented. The instrument monitor now embeds TradingView’s hosted Advanced Chart widget. The prototype contains fabricated demo data and no investment recommendations. Branding is provisional. The GitHub repository is public; no credentials, broker references or restricted vendor assets are included.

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

Implemented: Next.js + TypeScript. Planned: Supabase Postgres/Auth/private storage, a suitable billing provider, and Vercel for the web application. Worker hosting depends on the selected data workload. Use one repository with feature modules; no microservices required initially.

Core records: profiles, subscriptions, IB verifications, instruments (including venue/type), market bars where licensed, trend snapshots, watchlists/items, research posts, signals, chart mappings, audit events and processed webhook events. Retain original published signals and traceable revisions.

## Repository layout

```text
src/app/layout.tsx             # Metadata and root layout
src/app/page.tsx               # Terminal route
src/app/globals.css            # Responsive terminal styles
src/features/terminal/
  terminal.tsx                # Client state, filters and membership dialog
  market-panels.tsx           # Market tables, charts and instrument details
  world-clock.tsx             # Hydration-safe clocks with timer cleanup
  demo-data.ts                # Typed sample instruments and categories
package.json / package-lock.json
vercel.json                   # Next.js build and output settings
.github/workflows/ci.yml       # Production build and type checks
scripts/verify-prototype.cjs   # Browser smoke checks + screenshots
docs/design/                  # Desktop/mobile captures
docs/github-issues.md          # Milestone-organised backlog
docs/issues/                  # Published issue snapshots
```

Future backend modules for access, billing, IB verification, market data, trends and research remain tracked in the backlog. The old standalone HTML/JavaScript application has been removed; React components are the single source of UI behaviour.

## Visual design

The prototype follows a dense, dark market-terminal layout: compact top navigation, four side-by-side market panels (Forex, Commodities, Stocks and Crypto), sparklines, direction distributions, world clocks, a saved-watcher summary and an instrument monitor. Category/search/direction filters, persistent stars and the two-requirement membership explanation are interactive. Panels reflow for tablet and mobile. World clocks use the current time; screener quotes and direction remain fixed demo data. The instrument monitor uses a separate TradingView chart feed.

![Screener desktop](docs/design/screener-desktop.png)

![Watcher desktop](docs/design/watcher-desktop.png)

[Mobile design](docs/design/screener-mobile.png)

## Run locally

Use Node.js 22 or later and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. To run the production build:

```sh
npm run build
npm start
```

Filter categories/direction, search tickers, star instruments, switch to Watcher and inspect member requirements. Saved stars retain the original `nomi-watchlist` local-storage key, so existing browser watchlists survive migration. Storage is read only after hydration, with an in-memory fallback if unavailable. Selecting a ticker loads its interactive TradingView chart. Screener prices, directions and small sparklines remain fabricated samples; they are not sourced from the widget. No payments, login or broker submissions take place.

## TradingView instrument monitor

The hosted Advanced Chart widget loads from TradingView when an instrument is selected. `src/features/terminal/tradingview-chart.tsx` contains explicit venue mappings for all 16 sample instruments: FX forex pairs, OANDA metals, TVC oil/gas, NASDAQ stocks and Coinbase crypto. These feed choices are provisional. Commodity CFDs/reference feeds do not establish a futures contract specification or a broker connection.

The widget uses a daily interval and dark theme. Switching tickers removes the previous widget. A loading message, failure timeout, retry button and direct TradingView chart link are provided. The chart frame may also display provider-specific availability messages. TradingView branding and attribution remain visible. Chart data availability/delay depends on the provider; it does not update the demo screener or grant a market-data redistribution licence.

This is the **hosted widget**, not the separately licensed **Advanced Charts library** with a custom Datafeed API. Premium annotations and signals are not supplied to the public widget. Loading the chart connects the visitor’s browser to TradingView.

`npm run test:charts` checks all symbol mappings, ticker switching, cleanup, retry and links using a deterministic widget stub. The general browser smoke test also stubs the widget, so network/provider failures do not make UI regression checks flaky. Real embed loading is verified separately.

## Deploy to Vercel

Import `alphasigmatech/nomi` with **Root Directory** set to `./` and **Framework Preset** set to **Next.js**. The committed `vercel.json` explicitly selects Next.js, runs `npm ci` and `npm run build`, and uses `.next` output. These settings replace the previous static `prototype/` output. No environment variables are required for the demo.

The App Router serves the terminal at `/`; Next.js manages its JavaScript and CSS assets. Deploy the latest `main` commit. Do not set Root Directory or Output Directory to `prototype`.

## Checks

```sh
npm run build
npm run typecheck
# With a server running at http://localhost:3000:
npm run test:e2e
```

The browser checks use Chromium from `/usr/bin/chromium` when available. Otherwise install Playwright Chromium with `npx playwright install chromium`, or set `CHROMIUM_PATH` to a Chromium executable. Set `BASE_URL` to check another running server. Reference screenshots are in `docs/design/`. Set `UPDATE_SCREENSHOTS=1` only when intentionally regenerating browser-test captures (which use a stubbed chart).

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

Prototype smoke checks cover category filters, search/empty results, direction filters, instrument selection, persistent stars, grouped watcher, membership explanation, keyboard dialog dismissal and mobile overflow. Run `npm run test:e2e` against the server above. Checks also fail on browser console errors, including React hydration failures.

Production completion requires meaningful checks for entitlement combinations, disabled accounts, direct premium API/storage requests, cross-member watchlists, replayed/out-of-order webhooks, expired subscription, revoked IB approval, stale feeds and retries. Also require accessible mobile flows, reviewed data licences, applicable referral/privacy/subscription disclosures, monitoring and a tested backup restore.
