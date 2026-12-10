# GitHub issue backlog

Status: published to [alphasigmatech/nomi](https://github.com/alphasigmatech/nomi). All 14 issues are assigned to the five GitHub milestones. I01–I14 remain stable planning IDs; GitHub links are included below. Area labels in the bodies are suggested classifications.

Suggested board: Backlog → Ready → In progress → In review → Done. Use milestone, area and priority fields. No due dates are assumed.

## M1 · Product and foundations

Confirm the product rules and scaffold the application. Placeholder decisions must be resolved before real data or payments go live.

- [I01: Resolve launch market and commercial placeholders](https://github.com/alphasigmatech/nomi/issues/1) — dependencies: none
- [I02: Define trend methodology and entitlement policy](https://github.com/alphasigmatech/nomi/issues/2) — dependencies: I01
- [I03: Scaffold application, schema and CI](https://github.com/alphasigmatech/nomi/issues/3) — dependencies: I02

## M2 · Public screener and watcher

Ship licensed market data, a public directional screener, and saved watchlists for the selected launch market.

- [I04: Build market-data adapter and scheduled ingestion](https://github.com/alphasigmatech/nomi/issues/4) — dependencies: I01, I03
- [I05: Calculate versioned public trend snapshots](https://github.com/alphasigmatech/nomi/issues/5) — dependencies: I02, I04
- [I06: Build category screener and public instrument detail](https://github.com/alphasigmatech/nomi/issues/6) — dependencies: I05
- [I07: Build accounts and saved watcher](https://github.com/alphasigmatech/nomi/issues/7) — dependencies: I03, I06

## M3 · Membership and eligibility

Require active subscription AND approved introducing-broker registration for premium access.

- [I08: Implement introducing-broker verification](https://github.com/alphasigmatech/nomi/issues/8) — dependencies: I01, I03
- [I09: Implement subscriptions and verified billing webhooks](https://github.com/alphasigmatech/nomi/issues/9) — dependencies: I02, I03, I08
- [I10: Enforce central premium access and member checklist](https://github.com/alphasigmatech/nomi/issues/10) — dependencies: I08, I09

## M4 · Premium research and publishing

Publish traceable signals, chart mapping, and analysis through an admin workflow.

- [I11: Build admin research editor and publication workflow](https://github.com/alphasigmatech/nomi/issues/11) — dependencies: I03, I10
- [I12: Build premium chart mappings and research pages](https://github.com/alphasigmatech/nomi/issues/12) — dependencies: I06, I10, I11

## M5 · Private beta and operations

Prove access protection, failure handling, accessibility, and operational readiness before launch.

- [I13: Validate security, billing and data-failure journeys](https://github.com/alphasigmatech/nomi/issues/13) — dependencies: I07, I10, I12
- [I14: Prepare operations, disclosures and private beta](https://github.com/alphasigmatech/nomi/issues/14) — dependencies: I13
