# TradingView application — prototype reference

Status: preparing an application; no approval or endorsement claimed.

- Product: **Nomi**, a web-based market-discovery and research community.
- Prototype: https://nomi-pied.vercel.app
- Repository: https://github.com/alphasigmatech/nomi
- Current implementation: Next.js, TypeScript, hosted TradingView screeners/market-quotes and Advanced Chart widget.

## Demonstrable workflows

The default Overview page provides TradingView market snapshot tabs, a sector-grouped S&P 500 heatmap, an economic calendar, and shortcuts to Nomi stars. Each widget retains attribution and operates independently; Nomi does not derive signals from its displayed data.

1. Browse Forex, Stocks and Crypto via TradingView-hosted screening widgets.
2. View a selected spot-metal and energy CFD list, with a link to broader TradingView coverage. This is a quotes widget, not an all-commodity screener.
3. Manually add a qualified symbol and category to the separate Nomi Watcher. Adding stars it; unstarring removes it.
4. Select a starred symbol to display its TradingView chart.
5. View the intended premium-access requirements: subscription **and** introducing-broker verification.

## Intended licensed implementation

Nomi intends to evaluate Advanced Charts for public chart display and, subject to approved terms, premium chart mappings and research. The desired architecture uses a separately licensed market-data provider through the Datafeed API. Proposed use behind membership gates must be described explicitly and confirmed with TradingView before implementation.

The application should explain that free screening supports community discovery while paid signals, mappings and analysis require both an active subscription and an approved introducing-broker registration. The organisation, broker and provider details below remain undecided; do not submit invented details.

## Integration boundaries

- Hosted widgets supply their own displayed data; Nomi does not scrape them or treat them as a feed API.
- Nomi cannot subscribe to user selection/star events inside cross-origin TradingView screeners. Its Watcher is intentionally independent.
- Current Watcher storage is browser-local, not a member-account backend.
- No paid checkout, IB verification, premium research, trade execution or broker connection exists yet.
- Widgets preserve TradingView attribution. Their presence does not grant Advanced Charts rights or market-data redistribution rights.
- Existing symbols and widget defaults demonstrate the UI and do not determine the eventual launch universe.

## Information to complete before submitting

- [LEGAL_ENTITY], [BUSINESS_WEBSITE], [CONTACT_NAME], [CONTACT_EMAIL]
- [TARGET_JURISDICTIONS], [LAUNCH_MARKET], [TICKER_UNIVERSE]
- [DATA_PROVIDER], supported exchanges, freshness and public/paid display rights
- [BROKER_NAME], [IB_PROGRAM], referral and verification arrangements
- [SUBSCRIPTION_PRICE], [BILLING_CURRENCY], exact gated features
- Expected user volume and traffic estimates, supplied by the project owner
- Confirmation of licence suitability for public and gated chart usage

No application has been submitted by this task. This document is a factual product brief and completion checklist.
