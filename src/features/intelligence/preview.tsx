"use client";
import { useState } from "react";
import Link from "next/link";
import { profiles } from "./profiles";
import type { Profile } from "./tone";

const examples: Record<Profile, [string, string, string]> = {
  XAUUSD: [
    "A fall in real yields could reduce the cost of holding gold.",
    "Dollar weakness alongside falling real yields would support a rates explanation.",
    "A stronger dollar or cooling demand for safety could offset the yield move.",
  ],
  EURUSD: [
    "An unexpected shift towards tighter ECB policy could support the euro relative to the dollar.",
    "A widening euro yield advantage after the decision would support that explanation.",
    "A parallel Fed shift or weaker euro area demand could erase the advantage.",
  ],
  GBPUSD: [
    "Persistent wage growth could delay expected Bank of England easing.",
    "A relative rise in UK short yields would support the policy explanation.",
    "A downturn in hiring could turn attention back to growth.",
  ],
  USDJPY: [
    "A narrowing US yield advantage could reduce demand for dollar carry trades.",
    "A sustained decline in the yield gap alongside a firmer yen would fit.",
    "A temporary intervention move could reverse even as the rate gap stays wide.",
  ],
  BTCUSD: [
    "An easing in financing conditions could support speculative demand.",
    "A broad recovery across risk assets would be consistent with a liquidity explanation.",
    "Crypto-specific news could drive an isolated move without wider confirmation.",
  ],
  XAGUSD: [
    "Improving factory demand could support silver even if yields hold steady.",
    "Stronger industrial indicators alongside firmer base metals would support the hypothesis.",
    "A rise in real yields or a stronger dollar could pressure precious metals.",
  ],
  USOIL: [
    "An unexpected inventory draw could point to tighter physical supply.",
    "Several draws alongside steady refinery demand would strengthen that interpretation.",
    "Temporary changes in imports could explain a single draw without stronger demand.",
  ],
};
const modes = [
  "Market narrative",
  "Scenario analysis",
  "Policy divergence",
  "Personalised brief",
  "Weekly outlook",
] as const;
export function Preview({ symbol }: { symbol: Profile }) {
  const [mode, choose] = useState<(typeof modes)[number]>(modes[0]);
  const [hypothesis, confirm, alternative] = examples[symbol];
  const [, driver, , question] = profiles[symbol];
  const example = {
    "Market narrative": [
      ["Possible driver", driver],
      ["Hypothesis", hypothesis],
      ["Challenge", question],
    ],
    "Scenario analysis": [
      ["If conditions change", hypothesis],
      ["Confirming evidence", confirm],
      ["Alternative outcome", alternative],
    ],
    "Policy divergence": [
      [
        "Policy comparison",
        symbol === "USDJPY"
          ? "Fed vs BoJ"
          : symbol === "GBPUSD"
            ? "BoE vs Fed"
            : symbol === "EURUSD"
              ? "ECB vs Fed"
              : "Fed policy and dollar funding conditions",
      ],
      [
        "What would matter",
        "Compare guidance with pre-meeting expectations. Separate a change in policy from a change in market pricing.",
      ],
      ["Conflicting evidence", alternative],
    ],
    "Personalised brief": [
      ["Example focus", symbol + " · " + driver],
      ["Research question", question],
      [
        "Proposed output",
        "A prioritised list of releases, open questions and evidence gaps for your chosen instruments. This preview reads no private notes.",
      ],
    ],
    "Weekly outlook": [
      [
        "Before the release",
        "Record consensus and publication times for events affecting " +
          driver.toLowerCase() +
          ".",
      ],
      ["After the release", confirm],
      [
        "Friday review",
        "Compare the original hypothesis with the observed reaction. " +
          alternative,
      ],
    ],
  }[mode];
  return (
    <div className="intel-body intel-preview">
      <div className="preview-label">PREMIUM PREVIEW · {symbol}</div>
      <p>
        Illustrative scenarios only. No current market assessment or AI
        prediction.
      </p>
      <div className="intel-switch">
        {modes.map((v) => (
          <button key={v} aria-pressed={mode === v} onClick={() => choose(v)}>
            {v}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {example.map(([label, text]) => (
          <div key={label} className="intel-story">
            <small>{label.toUpperCase()}</small>
            {text}
          </div>
        ))}
      </div>
      <Link href="/account">Membership requirements →</Link>
    </div>
  );
}
