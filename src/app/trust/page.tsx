import { banks } from "../../server/policy";
import { stressSource, stressDownload } from "../../server/stress-data";
import { feeds } from "../../server/news-feeds";
import Link from "next/link";
import { Workspace } from "../../features/workspace/shell";
const references = [
  [
    "US Treasury yields",
    "https://home.treasury.gov/resource-center/data-chart-center/interest-rates",
  ],
  ["Unemployment", "https://data.bls.gov/timeseries/LNS14000000"],
  ["Consumer prices", "https://data.bls.gov/timeseries/CUUR0000SA0"],
  ["Nonfarm payrolls", "https://data.bls.gov/timeseries/CES0000000001"],
  ["BIS policy rates", "https://data.bis.org/topics/CBPOL"],
  ...Object.values(banks).map(([name, , url]) => [name + " decisions", url]),
  ["CFTC financial futures", "https://publicreporting.cftc.gov/d/yw9f-hn96"],
  ["CFTC commodities", "https://publicreporting.cftc.gov/d/rxbv-e226"],
  ["St. Louis Fed Financial Stress Index", stressSource],
  ["FRED weekly history (CSV)", stressDownload],
  ...feeds.map((feed) => [feed.id.toUpperCase() + " announcements", feed.home]),
];
export default function Trust() {
  return (
    <Workspace title="Trust & access" access="public">
      <section className="tile">
        <span className="home-kicker">BETA / MARKET RESEARCH</span>
        <strong>Check the source and time before relying on a reading.</strong>
        <p>
          Trading can cause losses. Nomi provides education and market context.
          Research, community posts and AI output can be wrong. Decide
          independently and seek qualified advice for your circumstances.
        </p>
        <p>
          TradingView hosts the charts. Quotes may be delayed or unavailable.
          Government releases and positioning reports describe earlier periods.
          In Overview, use Data status and the dates on each panel to check
          freshness. A saved snapshot can outlast a source outage.
        </p>
        <details>
          <summary>Market data references</summary>
          <div className="home-line">
            {references.map(([label, url]) => (
              <a
                key={label}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {label} ↗
              </a>
            ))}
          </div>
        </details>
        <Link href="/overview">Check data status →</Link>
      </section>
      <div className="tiles">
        <section className="tile">
          <span className="home-kicker">MEMBERSHIP</span>
          <strong>Premium access</strong>
          <p>
            Regular members need both verified introducing broker (IB)
            registration and an active, unexpired subscription. Admins have
            research access for review. Subscription activation is manual. This
            beta has no automatic billing.
          </p>
          <p>
            An introducing broker may receive compensation for referrals or
            trading activity, creating a potential conflict. Broker registration
            is closed for this beta. No broker partnership is implied.
          </p>
          <Link href="/account">Check membership →</Link>
        </section>
        <section className="tile">
          <span className="home-kicker">PRIVACY</span>
          <strong>Local and cloud data</strong>
          <p>
            Guest favourites stay in this browser. Verified accounts use
            Supabase for Watcher preferences, saved templates and private
            Journal entries. Performance uses recorded prices. MT5 files are
            read locally. Clear the display and delete local exports after use.
          </p>
          <p>
            Sign out on shared devices. Never submit trading passwords, API keys
            or account statements. Delete individual trades in Journal and
            remove favourites or saved prompts in their original screens.
          </p>
          <Link href="/account/settings">Account settings →</Link>
        </section>
        <section className="tile">
          <span className="home-kicker">COMMUNITY</span>
          <strong>Sharing and review</strong>
          <p>
            Posts and replies are public under an assigned alias after review.
            Avoid personal information, private research, promotions and trade
            instructions. You can withdraw contributions from My posts. Other
            people may already have copied them.
          </p>
          <p>
            Helpful votes measure feedback. They do not verify returns or
            trading ability. Read prompts before pasting them into an AI
            service.
          </p>
          <Link href="/community/mine">Manage submissions →</Link>
        </section>
        <section className="tile">
          <span className="home-kicker">CONNECTED SERVICES</span>
          <strong>Control what you share</strong>
          <p>
            TradingView embeds and external sign-in or sharing services receive
            requests directly from your browser. Nomi records research
            engagement, including share clicks and attributed registrations. A
            click does not confirm that a message was sent.
          </p>
          <p>
            Connecting ChatGPT can allow Watcher and authorised research reads.
            Admin draft creation requires permission. Review access and revoke
            connections you no longer need.
          </p>
          <Link href="/account/connections">Manage connections →</Link>
        </section>
      </div>
      <p>
        For access issues, privacy requests or content reports, contact the
        administrator who invited you through your private beta channel. Include
        only the page, time and a brief description. Public launch terms and
        regional availability are pending review.
      </p>
    </Workspace>
  );
}
