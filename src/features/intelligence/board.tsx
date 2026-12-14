"use client";
import { Validation } from "./validation-panel";
import { Pulse } from "../intelligence/pulse";
import { Preview } from "./preview";
import { Brief } from "./brief";

import { Surprise } from "./surprise";

import { Risk } from "./risk";

import { Policy } from "./policy";

import { LocalCandles, Strength, Regime } from "./technical";
import Link from "next/link";
import { Workspace } from "../workspace/shell";
import { MarketDashboard } from "../terminal/dashboard";

import { DashboardSources } from "../terminal/data-status";
import { Drivers, Sentiment, ProfilePicker, useProfile } from "./panels";
const previews = [
  [
    "AI predictions",
    "Compare model outlooks across 1H, 4H and daily horizons. Each forecast would show its creation time and uncertainty.",
    "Horizon · Outlook · Uncertainty",
  ],
  [
    "Adaptive learning",
    "Inspect how new observations change model weights and when an unreliable model is excluded.",
    "Model · Weight change · Reason",
  ],
  [
    "AI performance validation",
    "Compare historical forecasts against later outcomes and a baseline on unseen periods.",
    "Sample size · Error · Baseline",
  ],
  [
    "Automated trading",
    "Review proposed execution rules, risk limits and stop controls before any future connection.",
    "Execution disabled · No order access",
  ],
];
function Premium() {
  const profile = useProfile();
  return (
    <>
      <ProfilePicker {...profile} />
      <Validation symbol={profile.symbol} />
      <Preview symbol={profile.symbol} />
      <strong>Models and automation</strong>
      <p>
        These previews are planned. The validation panel tracks rule-based bias
        only. Nomi cannot place orders.
      </p>
      <div className="intel-grid">
        {previews.map(([title, info, fields], i) => (
          <article className="tile premium-teaser" key={title}>
            <small>0{i + 1}　/　PREMIUM PREVIEW</small>
            <strong>{title}</strong>
            <p>{info}</p>
            <small>{fields}</small>
          </article>
        ))}
      </div>
      <p>
        Member access will require verified introducing broker registration and
        an active subscription. Broker registration is currently closed.
      </p>
      <Link href="/account">Check membership →</Link>
    </>
  );
}
function Markets() {
  const profile = useProfile();
  return (
    <DashboardSources>
      <LocalCandles>
        <div className="market-picker">
          <ProfilePicker {...profile} />
        </div>
        <Pulse symbol={profile.symbol} />
        <MarketDashboard
          panels={{
            drivers: {
              title: "Fundamental drivers",
              content: <Drivers symbol={profile.symbol} />,
            },
            sentiment: {
              title: "News sentiment",
              content: <Sentiment symbol={profile.symbol} />,
            },
            policy: {
              title: "Central bank monitor",
              content: <Policy symbol={profile.symbol} />,
            },
            risk: {
              title: "Rates and risk",
              content: <Risk symbol={profile.symbol} />,
            },
            surprise: {
              title: "Economic surprise",
              content: <Surprise symbol={profile.symbol} />,
            },
            brief: {
              title: "Daily Brief",
              content: <Brief symbol={profile.symbol} />,
            },
            strength: { title: "Currency strength", content: <Strength /> },
            regime: {
              title: "Market regime",
              content: <Regime symbol={profile.symbol} />,
            },
          }}
        />
        <p>
          Stars mark Watcher favourites. Readings reflect different reporting
          periods. Check the source date before comparing them.
        </p>
        <div className="tools">
          <Link href="/overview?view=watcher">Open Watcher →</Link>
          <Link href={"/vault?category=fundamentals&symbol=" + profile.symbol}>
            Fundamental prompts →
          </Link>
          <Link href="/research">Research Hub →</Link>
          <Link href="/calendar">Economic calendar →</Link>
        </div>
      </LocalCandles>
    </DashboardSources>
  );
}
export function Intelligence({ premium = false }: { premium?: boolean }) {
  return (
    <Workspace title="Market Intelligence" access="public">
      <nav className="intel-nav" aria-label="Intelligence views">
        <Link href="/intelligence" aria-current={!premium ? "page" : undefined}>
          Markets
        </Link>
        <Link
          href="/intelligence/premium"
          aria-current={premium ? "page" : undefined}
        >
          Premium
        </Link>
      </nav>
      {premium ? <Premium /> : <Markets />}
    </Workspace>
  );
}
