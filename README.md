# Nomi — Community Market Workspace

Nomi combines market discovery, published research and a personal trading workspace in a Next.js App Router application.

[Home](https://nomi-pied.vercel.app/) · [Market terminal](https://nomi-pied.vercel.app/overview) · [Research Hub](https://nomi-pied.vercel.app/research)

Nomi uses hosted TradingView widgets. Advanced Charts licensing, automated billing and broker connectivity are pending. Broker registration stays closed until configured.

## Workspace

| Route | Access and purpose |
|---|---|
| `/` | Public introduction with dated Treasury observations |
| `/dashboard` | Verified members can check membership and continue to Watcher, research, Vault or Journal |
| `/vault` | Public educational templates with private bookmarks for verified members. Copying a prompt does not send it to an AI service. |
| `/journal` | Private manual entries with optional exit prices and notes. No MT5 connection. |
| `/performance` | Private direction outcomes by date, symbol and side. Flat exits count toward closed trades. |
| `/community` | Public approved posts, discussions and contributor votes. Members submit under an alias and staff review in `/community/review`. |
| `/mt5` | Read-only local MT5 snapshot viewer for verified members. The optional Python exporter runs on the member’s Windows desktop. |
| `/trust` | Beta disclosures, privacy controls and data freshness guidance |
| `/admin/data` | Verified administrators only. On-demand feed checks, fallback status, market references and attribution guidance |
| `/admin/analytics` | Admin-only aggregate registration, IB and unexpired subscription counts |

Apply migrations in filename order. The workspace uses `202612140004` through `202612140010`. Journal and Vault policies exclude third-party OAuth clients. Run `node scripts/verify-workspace-db.mjs` against disposable local PostgreSQL via PGlite. With the production server on port 3000 and Chromium at /usr/bin/chromium, run `node scripts/verify-workspace.cjs` for desktop and mobile checks with simulated sessions.

See the [beta operations guide](docs/setup/beta-operations.md) for deployment checks, recovery drills, moderation and launch dependencies.

## Intelligence

Open `/intelligence` or use **Overview → Choose panels** to enable Fundamental drivers, News sentiment, Currency strength and Market regime. On the Markets tab, use Choose panels to toggle eight panels. Drag the handle or use the arrows to reorder. Resize with the edge grips or the width and height menus. The symbol selector stays visible when scrolling. Verified members sync Overview and Intelligence separately through the versioned Watcher preferences record. Existing personal Intelligence layouts can be uploaded with Save to account. Guest layouts stay local. Reset layout affects only the current workspace. Narrow screens stack panels at full width and preserve desktop widths. The profiles cover XAUUSD, EURUSD, GBPUSD, USDJPY, BTCUSD, XAGUSD and USOIL. US releases are common context. CFTC positioning appears only where the feed has a relevant contract. Other selectable panels include Central bank monitor, Rates and risk, Economic surprise, Daily Brief and Premium scenarios.

The BIS policy monitor uses daily Fed, ECB, BoE and BoJ observations. Spreads compare the same observation date. The dated snapshot in `src/data/bis-policy.json` comes from [BIS policy rates](https://data.bis.org/topics/CBPOL). Real yields come directly from Treasury. Economic surprise compares each release with the previous month by default. Conditional rate scenarios use the selected instrument. An optional user-entered consensus overrides the monthly comparison and can be saved in this browser. BLS actuals may be revised. The public checklist is temporary. Verified members can explicitly save by instrument and date, revisit entries in `/journal/briefs` and remove them independently of trades. Daily briefs are excluded from OAuth access.

The [SOFIA Tech education guide](https://github.com/sofiatechnology/fundamentals-analysis-forex) informed these workflows. See the included [MIT attribution](public/sofia-license.txt). A headline score requires at least three distinct directional headlines within 48 hours. The rules weight recent items more heavily and account for whether USD is the base or quote currency. Insufficient coverage produces no score.

For private historical analysis, run the read-only [candle exporter](public/nomi_candles.py) on Windows with a connected MT5 terminal and the MetaTrader5 Python package. Only use prices you may process. Load the JSON on the page where you want to use it. This file is separate from account snapshots. The technical panels share the in-memory file, which never uploads to Nomi. Check the timestamps and broker suffix. Daily bars reflect broker sessions.

The public `/intelligence/premium` page contains descriptive previews only. Predictions, model adaptation, validation and execution are reserved for future premium access. Implementation will require server-side entitlement checks before any protected data or actions are available.

## Current experience

| Area | Behaviour |
|---|---|
| Overview | TradingView market snapshot, S&P 500 sector heatmap and economic calendar, plus Nomi Watcher shortcuts |
| Forex | TradingView Forex screener, with its own supported universe and filters |
| Stocks | TradingView stock screener, initially US equities; use its market selector for supported exchanges |
| Crypto | TradingView cryptocurrency market screener |
| Commodities | TradingView market-quotes widget showing selected spot metals and energy CFDs; **not an exhaustive commodity screener** |
| Nomi Watcher | Star market cards or add symbols via Overview. Verified members can sync favourites across devices. |
| Instrument monitor | Select a starred Watcher symbol to load its TradingView chart |

TradingView handles the data inside its embeds. Nomi does not scrape, extract or redistribute those values. There are no fabricated prices or calculated direction badges in the active UI. Availability and delays depend on TradingView and its data providers.

TradingView filters and watchlists remain separate from Nomi favourites. Widget coverage varies by market.

### Screener market cards

Screener opens with a dark, three-column market-card grid inspired by a terminal market board. Forex, Commodities, Stocks and Crypto each show nine selected instruments with TradingView mini charts, quotes and changes over a one-day chart range. Cards collapse to two columns on tablets and one on phones. Commodities use labelled spot and CFD feeds. Cards are a curated snapshot, not all symbols in a category. **Full screener** retains the embedded screeners described above for broader discovery. Only the active category and display mode mount widgets; every card has a TradingView link and load-failure retry. Nomi does not extract or recolour widget data.

### Overview

Overview is a configurable full-width dashboard with Market snapshot, Sector heatmap, Economic calendar and Watcher shortcuts. Drag a panel handle or use its earlier/later arrow buttons to reorder it; use the minus/plus button to collapse or expand it. **Reset layout** restores the default order and expands all panels. Guest Overview settings use `nomi-dashboard-v1`. Collapsed widgets unmount and reload on expansion. Keyboard controls, screen-reader announcements and mobile buttons provide alternatives to dragging. Invalid preferences recover to valid panels; storage failures display a notice and retain controls for the current visit.

Overview is the default landing view at `/` and is also available at `/overview`. Its market snapshot has tabs for selected index CFDs, forex pairs, spot-metal/energy feeds and crypto. The sector heatmap starts with S&P 500 constituents, grouped by sector, sized by market capitalisation and coloured by daily price change. The economic calendar exposes TradingView’s event details and controls; consult the widget’s dates/times and importance indicators.

Watcher shortcuts include an Add & star form, so symbols can be added directly on Overview even when stars already exist. Validation, duplicate notices and storage warnings appear beside the form. Watcher shortcuts show up to eight existing Nomi stars. Clicking one opens Watcher with that symbol selected and clears any Watcher filters that could hide it. Empty Watchers offer an add-symbol action. Widget clicks do not create Nomi stars or sync selection across embeds. Each Overview widget has an independent loading state, retry option and direct source link. Coverage and data delays depend on TradingView; TradingView embeds are independent of the optional headline sentiment calculation.

### Header clocks and chart workspace

World clocks are shown in the header: Kuala Lumpur in gold, New York in blue and London in purple. Each includes current local time, local date and the current UTC offset, including daylight-saving changes. City labels distinguish the regions independently of colour.

Watcher prioritises the selected instrument chart in a large main display. Symbol entry, filters, starred symbols and membership information live in a compact left-hand rail. On small screens the chart appears above the controls. Overview remains the landing view.

### Starred-only Watcher

- Starts empty for a new browser.
- Offers preset suggestions for common tickers such as `XAUUSD` (Gold / US Dollar → `OANDA:XAUUSD`), `AAPL` and `EURUSD`. Suggestions are a small local catalogue, not a TradingView symbol-search API. Select a suggestion or submit a recognised shorthand directly.
- Accepts qualified symbols such as `NASDAQ:AAPL`, `FX:EURUSD`, `COINBASE:BTCUSD` or `COMEX:GC1!`.
- Recognised preset symbols select their known category automatically. For other qualified symbols, the user assigns the category.
- Normalises case, validates format and prevents duplicate starred symbols.
- **Add & star** places the symbol in the Watcher; unstarring removes it.
- Supports category and text filters. Clicking a symbol opens its chart.
- Format validation does not verify symbol existence. TradingView displays any unsupported-symbol message.
- Saves guest preferences in this browser. Verified members use private Supabase preferences.
- If storage fails, the UI explains that changes are session-only.



## TradingView licensing application

See [application notes](docs/tradingview-application.md) for the demonstrable product scope, integration boundaries and outstanding commercial decisions. Use this prototype as a product reference; it does not imply that a TradingView licence has been approved.

The hosted widgets and the **Advanced Charts library** are different products. Advanced Charts requires access approval and a separate licensed market-data feed. A library licence alone does not provide market data or public redistribution rights. Future private signals and annotations require server-side entitlement checks and must not be sent to public widgets.

TradingView branding and attribution links remain visible. Embeds connect visitors' browsers to TradingView. No widget data is used to calculate Nomi signals.

## Membership model

Public screening, charts and public research support discovery. Premium research for regular members requires both an active subscription and verified introducing-broker registration.

```text
premium = account_enabled AND subscription_entitlement_active AND ib_verification_approved
```

Admins have research access for publishing and review. Staff review IB references and activate time-limited subscriptions manually. Never collect broker passwords.

## Open decisions

| Decision | Placeholder |
|---|---|
| Launch market / ticker universe | [LAUNCH_MARKET] / [TICKER_UNIVERSE] |
| Licensed data provider / freshness | [DATA_PROVIDER] / [DATA_FRESHNESS] |
| Introducing broker / programme | [BROKER_NAME] / [IB_PROGRAM] |
| Verification / revalidation | [BROKER_VERIFICATION_METHOD] / [IB_REVALIDATION_POLICY] |
| Billing provider / price / currency | [PAYMENT_PROVIDER] / [SUBSCRIPTION_PRICE] / [BILLING_CURRENCY] |
| Jurisdictions | [TARGET_JURISDICTIONS] |

Widget defaults and displayed commodity feeds are demonstration choices, not commitments to an exchange, broker or launch universe.

## Run locally

Requires Node.js 22 or later:

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. For a production build:

```sh
npm run build
npm start
```

No API keys are required for the widgets. They need network access to TradingView. If an embed fails, use its retry control or the direct TradingView link.

## Deployment

Vercel Root Directory: `./`. Framework: **Next.js**. `vercel.json` selects `npm ci`, `npm run build` and `.next` output. Overview is served at `/` and `/overview`. Do not use the former `prototype/` directory.

## Structure

```text
src/app/                       # App Router, metadata, styles and icon
src/features/terminal/
  terminal.tsx                 # Views, manual Watcher and membership dialog
  overview.tsx                 # Snapshot, sector heatmap, calendar and Watcher shortcuts
  screener.tsx                 # Category-specific TradingView embeds
  tradingview-chart.tsx        # Selected symbol chart and recovery
  watcher-model.ts             # Categories, validation and legacy migrations
  world-clock.tsx              # Timezone clocks
scripts/verify-prototype.cjs    # UI, persistence and migration checks
scripts/verify-charts.cjs       # Chart/screener lifecycle and recovery checks
scripts/tradingview-stub.cjs    # Deterministic external-widget test double
docs/design/                   # Real-widget reference screenshots
docs/tradingview-application.md
.github/workflows/ci.yml        # Production build and TypeScript checks
```

## Verification

```sh
npm run build
npm run typecheck
# With a server running:
npm run test:e2e
npm run test:charts
npm run test:overview
npm run test:symbols
npm run test:layout
npm run test:cards
npm run test:dashboard
```

Set `BASE_URL` to test a different running server. Tests use `/usr/bin/chromium` where available, or Playwright's Chromium (`npx playwright install chromium`). `CHROMIUM_PATH` overrides the executable.

Automated browser tests stub TradingView so provider outages do not hide application regressions. They check category switching, empty/default Watcher, qualified symbols, duplicate handling, starred-only rows, unstar, filtering, chart selection, reload persistence, legacy migration, responsive layouts and retry controls. Real widget loading is verified separately; iframe load events do not guarantee every market or symbol is available.

## Visual reference

![Overview dashboard](docs/design/overview-desktop.png)

[Mobile Overview](docs/design/overview-mobile.png)

![TradingView screener](docs/design/screener-desktop.png)

![Nomi Watcher](docs/design/watcher-desktop.png)

[Mobile reference](docs/design/screener-mobile.png)

## Roadmap

[14 issues](https://github.com/alphasigmatech/nomi/issues) are organised into [five milestones](https://github.com/alphasigmatech/nomi/milestones): foundations, public discovery/Watcher, membership, premium publishing, and beta operations. The [original backlog](docs/github-issues.md) describes the eventual custom screener and backend. The embedded widgets support current discovery while custom data licensing remains pending. Supabase provides authentication. The original backlog predates recent releases.

Automated signals, trade execution, backtesting, broker-account connections and community chat remain outside the initial scope.

### Configurable dashboard screenshots

![Dashboard desktop](docs/design/dashboard-desktop.png)

[Mobile dashboard](docs/design/dashboard-mobile.png)

### Resizing and official macro context

Each Overview panel has Standard/Full width and Fit content/preset-height controls, plus a bottom grip for pointer/touch height resizing (320–1100px). Sizes persist in `nomi-dashboard-v1`; existing order and collapse preferences migrate without losing settings. Reset layout clears sizes too. Full width becomes a single column on mobile. Fixed-height panels scroll their contents, while hosted chart frames adjust to the selected height.

Two new panels are labelled **United States**; this initial geography does not select Nomi’s eventual target market or broker. Macro indicators use the BLS public API: LNS14000000 (seasonally adjusted unemployment), CUUR0000SA0 (all-items urban CPI, not seasonally adjusted; year-over-year change calculated using the same month one year earlier), and CES0000000001 (seasonally adjusted total nonfarm payrolls; month-over-month difference in thousands). Missing comparison months produce unavailable values, not zeros. BLS observations can be revised.

Yield curve uses the Treasury’s official daily par-yield XML, showing the latest available observation on or before the current UTC date and the preceding available observation. It includes 1M through 30Y maturities, an exact-value table, and the 10Y minus 2Y spread in basis points. Maturity labels are equally spaced; missing points break the chart line. This is a par-yield curve, not a zero-coupon curve or a forecast.

`/api/context` fetches official sources server-side with timeouts and six-hour Next.js fetch caching; responses are publicly cached for an hour (only a minute for partial errors). No API key is required for these selected public endpoints. BLS public API quotas still apply; higher traffic or more series may require registered access and a scheduled shared cache. Panels show observation dates and UTC check times. Reference links are grouped on /admin/data. The private directory API requires a verified admin session. Checks use the same cached feed responses as the panels. Last complete checks are stored per administrator in the current browser and exclude snapshots and partial failures. TradingView requires manual inspection. Last-check time is separate from the source observation period and is not a publication timestamp. Source failures stay unavailable; no synthetic fallback data is used.

Development in a proxy-based Cloud environment may require `NODE_USE_ENV_PROXY=1 npm start` on Node 24. This is an environment setting, not a production provider proxy.

Validation: `node scripts/verify-official-data.mjs` checks source parsing and economic calculations; `node scripts/verify-macro.cjs` checks official data rendering, resize persistence, mobile sizing and partial outages.

### Compact layout and official news

Dashboard panels now pack into the shortest available desktop column instead of sharing a row height. Resizing, collapse, filter changes and async content loading trigger remeasurement. Mobile uses one column in saved order. Full-width panels start below both columns; intentional space above a full-width panel can remain when preceding columns have different heights. The DOM retains saved order for keyboard navigation; no panel overlaps another. Existing layout preferences migrate with the two new panels appended.

Central bank announcements use ECB and Federal Reserve RSS. Market news combines those official macro announcements with SEC press releases and EIA Today in Energy. This is selected regulatory, policy and energy coverage, not a comprehensive commercial news wire. Both panels filter by All, Forex, Commodities, Stocks and Crypto. Tags are deterministic Nomi topic matches: bank sources default to Forex, SEC to Stocks, EIA to Commodities, with additional keyword matches. They are not publisher labels or investment signals. The same official story can appear in both panels.

The app displays headline text, publisher, original source link and publication time in UTC. It does not republish full articles or descriptions. Source requests are cached server-side for 30 minutes, with a five-minute public response cache; timestamps refer to original publication, while Last checked refers to Nomi’s fetch/check cycle. Unknown publication times remain unavailable rather than using the current time. Source failures are isolated and shown individually. Only HTTPS links on each configured publisher host are accepted; duplicate links and future-dated entries are removed.

Sources: [ECB RSS](https://www.ecb.europa.eu/rss/press.html), [Federal Reserve RSS](https://www.federalreserve.gov/feeds/press_all.xml), [SEC RSS](https://www.sec.gov/news/pressreleases.rss), [EIA RSS](https://www.eia.gov/rss/todayinenergy.xml). Publisher terms apply; ECB attribution is retained ([notice](https://www.ecb.europa.eu/services/disclaimer/html/index.en.html)). No publisher affiliation is implied.

Checks: `npm run test:news-data` verifies feed parsing, links, date handling and categories. `npm run test:news-layout` exercises live feeds, category filtering, compact placement, full-width/mobile layouts and source outages.

### CFTC positioning

Overview includes an instrument-filtered CFTC panel for S&P 500 E-mini, Nasdaq 100 E-mini, Euro FX, Japanese yen, 10-year Treasury notes, gold, silver and WTI. It uses official CFTC Public Reporting Environment datasets: [TFF Combined](https://publicreporting.cftc.gov/d/yw9f-hn96) for financial instruments and [Disaggregated](https://publicreporting.cftc.gov/d/rxbv-e226) with an explicit Combined filter for commodities. The UI consistently labels **combined futures and options**, expressed in futures-equivalent contracts. These are futures market positions; Euro FX/yen contracts are not broker spot-FX positioning.

Financial report groups are Asset managers, Leveraged funds, Dealers/intermediaries, Other reportables and Non-reportables. Commodity groups are Managed money, Producers/merchants/processors/users, Swap dealers, Other reportables and Non-reportables. The app never relabels commodity Managed money as financial Asset managers.

Net contracts = long minus short. Weekly change = current net minus previous net only when observation dates are exactly seven days apart. Missing positions or a missing prior week display **—**, while genuine zero stays zero. Spreading positions are not added to net. Positive/negative signs describe long/short balance, not buy/sell advice. Contract codes, report family and Combined status are checked before calculation. Future observations and duplicate report dates are excluded.

Each selected instrument shows its current positions-as-of date, prior report date, contract code and UTC last-check time. Report dates are observation dates, not publication timestamps. Observations older than 14 days receive a visible warning. Each instrument loads independently; one failed source response does not suppress other instruments. Server source requests are cached for six hours, successful responses for one hour, and partial errors for one minute.

The new panel participates in saved order, collapse, resizing and compact layout; existing saved layouts gain it at the end. Initial selection is Gold. Validation: `npm run test:cftc-data` checks report matching, calculation and missing values; `npm run test:positioning` checks all eight live instruments, dates, links, report labels, mobile layout and unavailable-data handling.

### Published financial stress indicator

The Financial stress panel uses the Federal Reserve Bank of St. Louis’s **St. Louis Fed Financial Stress Index, version 4 (STLFSI4)**, retrieved from [FRED](https://fred.stlouisfed.org/series/STLFSI4). This is the published weekly indicator, not a Nomi composite. Citation is retained in the panel. The index combines 18 weekly series (seven interest rates, six yield spreads, five other indicators), is not seasonally adjusted, and is expressed in index units rather than percentages.

The Fed’s interpretation is shown explicitly: zero represents normal conditions; readings above zero suggest above-average financial stress; readings below zero suggest below-average stress. Increasing values indicate increasing stress even when the reading remains negative. No arbitrary crisis thresholds or trading signals are assigned.

`/api/stress` retrieves the official `fredgraph.csv?id=STLFSI4` data and reads the series page’s Dataset JSON-LD `dateModified` metadata for FRED’s update timestamp. Data loading does not depend on metadata availability. Source requests are cached for six hours, with one-hour public response caching; failed data responses cache for only a minute. No API key or invented fallback series is used. If the production server cannot reach FRED, it serves a checked-in copy retrieved from the official source, visibly labelled Saved official snapshot. Its original retrieval, observation and update dates are preserved. A weekday GitHub Actions workflow refreshes that file from FRED and commits only successful data; failed refreshes preserve the previous copy. The 21-day observation-age warning still applies. The panel separates the observation week ending Friday, FRED’s last update, and Nomi’s last check. Missing publication metadata is labelled unavailable. Values may be revised.

The panel shows up to 13 observations, an exact-value history table, a zero-baseline chart and a weekly difference only for consecutive seven-day observations. Missing values stay missing and break chart segments; future dates are excluded. Observations older than 21 days show a warning. Saved dashboard layouts gain the panel at the end, with the existing collapse, resize and reorder controls.

Checks: `npm run test:stress-data` covers parsing, baseline interpretation, missing/zero/negative values and source metadata; `npm run test:stress` checks the live FRED reading, dates, mobile layout, dashboard controls and outage handling.

### Dragging panel widths

Each expanded desktop panel has a right-edge resize handle. Drag horizontally for a custom pixel width, or focus the handle and use Left/Right arrows in 20px steps (Home for minimum width, End for the workspace width). Custom widths are saved independently with each panel’s height, order and collapse preferences. Standard/Full width presets and Reset layout clear custom widths. The minimum custom desktop width is 320px; widths are bounded by the workspace. On mobile, panels use the full available width and hide width handles, retaining desktop preferences for the next desktop visit.

The layout places variable-size panels into available non-overlapping spaces instead of assuming two equal columns. `npm run test:panel-width` covers pointer/keyboard resizing, saved custom widths, independent panel dimensions, collision checks, mobile bounds and preset/reset recovery.

## Member accounts and IB onboarding

The app includes Supabase-backed email accounts, private Watcher sync, and a manual IB verification workflow. Activation requires a Supabase project, the included database migration and Vercel environment settings. Broker details remain placeholders and registration is disabled until configured. See [member setup](docs/setup/member-accounts.md). Guest Watcher settings continue to work without the backend. Billing remains unconnected; premium eligibility requires active subscription plus verified IB registration.

## Market summary, sessions and alerts

Overview and Intelligence show a rule-based instrument bias. Two agreeing factors are required and opposing votes give a mixed result. Inputs are Treasury rate changes, weekly CFTC net changes where relevant and directional headlines. US stress and curve readings give context. No TradingView prices are extracted. The model has no validated predictive accuracy.

Overview and /calendar show indicative weekday FX hours with daylight saving and selected US BLS and BEA releases. Holidays and broker closures can differ. The server checks official schedules with hourly caching. A labelled saved schedule may be used for up to seven days if retrieval fails. Only future releases are shown.

The Alerts button opens an in-app inbox over the current workspace. Press Escape or click outside to dismiss it. Old /alerts bookmarks open the inbox on Overview. It shows public research, release reminders, current session overlaps and changes between observed bias readings. Read state, topic settings and observed bias history are scoped to this browser and account. No background delivery, trading actions or private research data are involved.

### Prediction validation

Overview shows the majority share among directional votes, with at least two votes. Coverage counts usable factors including neutral ones. Neither measures future returns.

The hourly bias workflow samples the public feeds at run time and appends factor signs for seven profiles to the separate public `bias-history` branch. Each row contains a UTC millisecond timestamp and ordered votes (yield where applicable, CFTC where applicable, headline tone). Only directional cases enter validation. The workflow skips duplicate UTC hours and never reconstructs missed runs. GitHub scheduling may be delayed. Keep the v1 rule fixed for this series and start a new version for changed rules.

In Intelligence → Premium, verified IB members with active subscriptions and administrators can compare these records against their own UTC hourly closes. With desktop MT5 and Python's MetaTrader5 package installed, run `python nomi_validation.py XAUUSD --watch` from the downloaded exporter directory, then follow the JSON file or load a snapshot. Check the instrument suffix and UTC alignment first. A fixed offset does not correct DST shifts. The browser keeps prices in memory and recomputes results locally. No MT5 trades, account data or quotes go into the public archive. File following requires a supported browser and an open tab.

Horizons are elapsed time from the next hourly close. Accuracy counts non-overlapping windows with exact endpoints. Flat outcomes miss. The directional probability experiment fits one instrument, direction and horizon at a time. It requires 60 prior outcomes and 40 subsequent forward tests, a Brier score below 0.25, an absolute mean calibration gap at most 0.10 and a 95% Wilson lower bound above 0.50 on forward hits. Shared endpoints unavailable at issue time are excluded from fitting. These initial screens do not establish independent returns, adjust for multiple comparisons or guarantee accuracy. Results depend on the supplied price history and exclude costs.

### Bias timing and history

Last evaluated is the browser calculation time in the viewer’s timezone. The calculation runs when inputs change and every minute to age out evidence. Daily Treasury and weekly CFTC releases make the bias delayed even after successful checks. Offline readings and overdue checks (over 10 minutes for news or two hours for applicable Treasury and CFTC feeds) show Snapshot. Partial flags incomplete feeds or older comparisons. An unrelated FRED stress snapshot does not affect this indicator.

Bias history shows the latest shared reading and up to eight changes or sampling gaps over seven days, alongside up to five changes observed in this browser for this profile and account. Missing hours are never interpolated. Shared observations are sampled separately from browser evaluations.

### Private MT5 Data Bridge

Administrators can use [Data Bridge](/admin/bridge) with the [Windows connector](public/nomi_bridge.py). For an independent deployment, apply `supabase/migrations/202612150001_market_bridge.sql` after member setup and set the Python URL to the trusted HTTPS deployment before pairing. No service-role key is required. View the [setup and verification checklist](docs/setup/data-bridge.md).

Only the paired owner can review broker data. The previous statement about prices staying in memory applies to file imports. Opting into the bridge stores quotes and closed bars in a private Supabase schema. The public bias archive and guest dashboards never receive these prices.

### Scheduled XAUUSD research

Apply the two 20261216 migrations in order. Before deploying to another domain, change the fixed HTTPS worker URL in the scheduler migration. Supabase Cron and pg_net run every 15 minutes. The job starts paused. A database owner can run `select nomi_editor.dispatch(true)` while paused for a nonpublishing connection test. The admin publisher at /research/admin controls automatic publication, session and release schedules, and public summary visibility. Changes affect future jobs. Archive an existing report through the publisher.

The worker uses the Vercel AI Gateway and official Treasury, BLS and BEA inputs. A typed model decision selects a constrained yield thesis and risk. Nomi renders the facts and scenario language. Stale yields and rejected model outputs skip publication and can retry within the window. No broker credentials, private MT5 data or member records are sent to the model. Summaries use macro facts only. Full reports use existing premium access rules.

Session windows start at 07:00 local time in Kuala Lumpur, London and New York on weekdays, plus Sunday 20:00 Kuala Lumpur. Event windows start 24 hours and one hour before supported releases. CPI and payroll updates require a verified previous-month observation within 12 hours of release. Historical gold returns, consensus surprise probabilities, trading signals and chart overlays are outside this pilot. Direction scoring uses the first available later-dated Treasury observation received within five observation-date days, excluding uncertain calls. Repeated outlooks may be correlated.

Run `node scripts/verify-automation.mjs` with Node 24. This exercises the schedule and publication transaction in PGlite with stubbed cron and HTTP transport.

If the gateway rejects access, the worker can use a local nearest-neighbour classifier based on up to 260 real yield observations. It needs 100 observations and the same latest two readings as the briefing. It compares the three most recent moves with 25 historical patterns and abstains when the net vote is below 10. This experimental baseline has no calibrated confidence. The research-calendar workflow refreshes a public copy of the BLS schedule every three hours (with a New York Fed calendar fallback for selected BLS releases) for direct-source outages. The worker rejects copies over six hours old.

### Economic event briefs

For supported US releases, the scheduled worker checks Myfxbook's public calendar once per due batch. It uses individual consensus and previous figures for attributed analysis. No raw calendar is stored. A matching US series, USD currency, official release timestamp, expected unit and an empty actual are required. Missing or stale results leave the scenarios qualitative. The calendar markup is an external dependency. Commercial redistribution permissions have not been verified. The Events setting controls these scheduled checks and reports.

Run `node scripts/verify-consensus.mjs` to check the time and unit matching and compact brief format.
