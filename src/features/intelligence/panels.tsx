"use client";
import { useState, useEffect } from "react";
import { useDashboardData } from "../terminal/data-status";
import { useMember } from "../member/member-provider";
import { analyse, type Profile } from "./tone";
import "./intel.css";
import { profiles } from "./profiles";
export function useProfile() {
  const [symbol, select] = useState<Profile>("XAUUSD");
  useEffect(() => {
    try {
      const v = localStorage.getItem("nomi-profile");
      if (v && Object.hasOwn(profiles, v)) select(v as Profile);
    } catch {}
  }, []);
  return {
    symbol,
    change: (s: Profile) => {
      select(s);
      try {
        localStorage.setItem("nomi-profile", s);
      } catch {}
    },
  };
}
export function ProfilePicker({
  symbol,
  change,
}: ReturnType<typeof useProfile>) {
  const { preferences } = useMember();
  return (
    <div className="intel-switch">
      {(Object.keys(profiles) as Profile[]).map((s) => (
        <button key={s} aria-pressed={s === symbol} onClick={() => change(s)}>
          {s}
          {preferences.items.some((i) => i.symbol.endsWith(":" + s))
            ? " ★"
            : ""}
        </button>
      ))}
    </div>
  );
}
function Reading({
  label,
  value,
  date,
  href,
  days = 80,
}: {
  label: string;
  value: string;
  date?: string | null;
  href: string;
  days?: number;
}) {
  const stale = date && Date.now() - Date.parse(date) > days * 86400000;
  return (
    <div className="intel-row">
      <div>
        {label}
        <small>
          {date || "Date unavailable"} {stale && "· Older observation"}
        </small>
      </div>
      <div>
        <b>{value}</b>
        <small>
          <a target="_blank" rel="noreferrer" href={href}>
            Source ↗
          </a>
        </small>
      </div>
    </div>
  );
}
export function Drivers({ symbol }: { symbol: Profile }) {
  const { context, positioning, stress } = useDashboardData();
  const [name, driver, contextText, challenge, code, contract] =
    profiles[symbol];
  const commodity = ["XAUUSD", "XAGUSD", "USOIL"].includes(symbol);
  const r = positioning.data?.reports.find(
    (r) => r.code === code && r.status === "ok",
  );
  const g = r?.groups.find(
    (g) => g.name === (commodity ? "Managed money" : "Leveraged funds"),
  );
  const curves = context.data?.curves;
  const yieldAt = (i: number) =>
    curves?.[i]?.points.find((p) => p.label === "10Y")?.value;
  const current = yieldAt(0),
    prior = yieldAt(1);
  const diff =
    current != null && prior != null
      ? Math.round((current - prior) * 100)
      : null;
  const stressRow =
    stress.data?.status === "ok" ? stress.data.observations[0] : null;
  return (
    <div className="intel-body">
      <b className="intel-label">{name}</b>
      <strong>{driver}</strong>
      <p>{contextText}</p>
      <details>
        <summary>Challenge this interpretation</summary>
        <p>{challenge}</p>
        <a href="/sofia-license.txt" target="_blank" rel="noreferrer">
          Framework credit · SOFIA Tech ↗
        </a>
      </details>
      <small>US context · Observations have different release dates</small>
      {context.loading && !context.data ? (
        <p>Loading US releases…</p>
      ) : (
        <>
          <Reading
            label="US Treasury · 10Y"
            value={
              current == null
                ? "Unavailable"
                : current.toFixed(2) +
                  "%" +
                  (diff != null
                    ? " · " + (diff > 0 ? "+" : "") + diff + " bp vs prior"
                    : "")
            }
            date={curves?.[0]?.date}
            days={7}
            href="https://home.treasury.gov/resource-center/data-chart-center/interest-rates"
          />
          {context.data?.metrics.map((m) => (
            <Reading
              key={m.id}
              label={m.label}
              date={m.date}
              value={
                m.value == null
                  ? "Unavailable"
                  : m.value.toLocaleString("en-US", {
                      maximumFractionDigits: 2,
                    }) +
                    " " +
                    m.unit
              }
              href={m.url}
            />
          ))}
        </>
      )}
      {code && (
        <Reading
          label={
            "CFTC · " +
            contract +
            (commodity ? " / managed money" : " / leveraged funds")
          }
          date={r?.reportDate}
          days={21}
          href={
            r?.sourceUrl ||
            "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm"
          }
          value={
            g?.net != null
              ? g.net.toLocaleString("en-US") +
                " net" +
                (g.weeklyChange != null
                  ? " · " +
                    (g.weeklyChange > 0 ? "+" : "") +
                    g.weeklyChange.toLocaleString("en-US") +
                    " WoW"
                  : "")
              : positioning.loading
                ? "Loading…"
                : "Unavailable"
          }
        />
      )}
      <Reading
        label={
          "US financial stress" +
          (stress.data?.delivery === "snapshot" ? " · snapshot" : "")
        }
        date={stressRow?.date}
        days={21}
        value={
          stressRow?.value?.toFixed(3) ??
          (stress.loading ? "Loading…" : "Unavailable")
        }
        href="https://fred.stlouisfed.org/series/STLFSI4"
      />
      <small>
        CFTC net contracts cover futures and options. Positive stress readings
        indicate above-average US financial stress.
      </small>
      {[context, positioning, stress].some((f) => f.error) && (
        <button
          onClick={() =>
            [context, positioning, stress].forEach((f) => {
              if (f.error) f.retry();
            })
          }
        >
          Retry missing data
        </button>
      )}
    </div>
  );
}
export function Sentiment({ symbol }: { symbol: Profile }) {
  const { news } = useDashboardData();
  const [clock, tick] = useState(0);
  useEffect(() => {
    tick(Date.now());
    const t = setInterval(() => tick(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);
  if (news.error)
    return (
      <div className="intel-body">
        News unavailable. <button onClick={news.retry}>Retry</button>
      </div>
    );
  if (!news.data || !clock) return <p className="note">Loading headlines…</p>;
  const { result, score, count } = analyse(news.data.items, symbol, clock);
  const history = new Map<string, (typeof news.data.items)[number]>();
  for (const item of news.data.items) {
    if (
      !item.publishedAt ||
      !(Date.parse(item.publishedAt) < clock - 48 * 3600000)
    )
      continue;
    if (
      item.sourceId !== "fed" &&
      !(symbol === "EURUSD" && item.sourceId === "ecb")
    )
      continue;
    if (
      !/interest rate|monetary policy|FOMC statement|policy decisions|federal funds|economic projections/i.test(
        item.title,
      )
    )
      continue;
    if (!history.has(item.sourceId)) history.set(item.sourceId, item);
  }
  return (
    <div className="intel-body">
      <div className="intel-label">{symbol} · 48 HOURS</div>
      <strong>
        {score == null
          ? "Insufficient evidence"
          : (score > 0 ? "+" : "") +
            score +
            " / 100 · " +
            (score > 0 ? "Positive" : score < 0 ? "Negative" : "Balanced")}
      </strong>
      <p>
        {count} directional / {result.length} relevant headlines ·{" "}
        {news.data.sources.filter((s) => s.status === "ok").length} of{" "}
        {news.data.sources.length} sources available
      </p>
      {score !== null && (
        <div className="tone-track">
          <i style={{ left: 50 + score / 2 + "%" }} />
        </div>
      )}
      <details>
        <summary>How the score works</summary>
        <p>
          Rules match explicit rises or falls for the instrument or its
          currencies. Quote currency direction is reversed. Oil uses direct WTI
          and crude oil language only. Ambiguous or conflicting headlines remain
          unscored. At least three directional headlines are required. Each vote
          loses half its weight every six hours. The weighted average ranges
          from −100 to +100. This describes headline language only.
        </p>
      </details>
      {result.map(({ item, sign }) => (
        <div key={item.id} className="intel-story">
          <small>
            {sign > 0 ? "Positive" : sign < 0 ? "Negative" : "Unscored"} ·{" "}
            {item.source} · {new Date(item.publishedAt!).toUTCString()}
          </small>
          <a href={item.url} target="_blank" rel="noreferrer">
            {item.title} ↗
          </a>
        </div>
      ))}
      {!result.length && <p>No matching releases in the last 48 hours.</p>}
      {score === null && history.size > 0 && (
        <>
          <div className="intel-label">
            EARLIER POLICY RELEASES · EXCLUDED FROM SCORE
          </div>
          {[...history.values()].map((item) => (
            <div className="intel-story" key={item.id}>
              <small>
                {item.source} · {new Date(item.publishedAt!).toUTCString()}
              </small>
              <a href={item.url} target="_blank" rel="noreferrer">
                {item.title} ↗
              </a>
            </div>
          ))}
        </>
      )}
      <small>Checked {new Date(news.data.checkedAt).toUTCString()}</small>
      <div className="intel-switch">
        {news.data.sources.map((s) => (
          <a href={s.url} key={s.id} target="_blank" rel="noreferrer">
            {s.id.toUpperCase()} ↗
          </a>
        ))}
      </div>
    </div>
  );
}
