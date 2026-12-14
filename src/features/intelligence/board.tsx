"use client";
import { Preview } from "./preview";
import { Brief } from "./brief";

import { Surprise } from "./surprise";

import { Risk } from "./risk";

import { Policy } from "./policy";

import { LocalCandles, Strength, Regime } from "./technical";
import Link from "next/link";
import { Workspace } from "../workspace/shell";
import { DashboardSources, DataStatus } from "../terminal/data-status";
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
    "Performance validation",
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
      <Preview symbol={profile.symbol} />
      <strong>Models and automation</strong>
      <p>
        These four premium features are planned. There are no live forecasts,
        model results or trading controls here. Nomi cannot place orders.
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
        <div className="home-line">
          <ProfilePicker {...profile} />
          <Link href="/overview#choose-panels">Overview · Choose panels →</Link>
        </div>
        <DataStatus />
        <div className="intel-grid">
          <section>
            <h2>Fundamental drivers</h2>
            <Drivers symbol={profile.symbol} />
          </section>
          <section>
            <h2>News sentiment</h2>
            <Sentiment symbol={profile.symbol} />
          </section>
          <section>
            <h2>Central bank monitor</h2>
            <Policy symbol={profile.symbol} />
          </section>
          <section>
            <h2>Rates and risk</h2>
            <Risk symbol={profile.symbol} />
          </section>
          <section>
            <h2>Economic surprise</h2>
            <Surprise symbol={profile.symbol} />
          </section>
          <section id="daily-brief">
            <h2>Daily Brief</h2>
            <Brief symbol={profile.symbol} />
          </section>
          <section>
            <h2>Currency strength</h2>
            <Strength />
          </section>
          <section>
            <h2>Market regime</h2>
            <Regime symbol={profile.symbol} />
          </section>
        </div>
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
