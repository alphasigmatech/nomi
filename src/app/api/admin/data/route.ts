import { schedules } from "../../../../server/event-calendar";
import { researchAdmin } from "../../../../server/member/research";
import { response, failure } from "../../../../server/member/supabase";

import { stressSource, stressDownload } from "../../../../server/stress-data";
import { feeds } from "../../../../server/news-feeds";
const references = [
  ["BLS calendar", schedules.BLS],
  ["BEA calendar", schedules.BEA],
  [
    "US Treasury yields",
    "https://home.treasury.gov/resource-center/data-chart-center/interest-rates",
  ],
  ["Unemployment", "https://data.bls.gov/timeseries/LNS14000000"],
  ["Consumer prices", "https://data.bls.gov/timeseries/CUUR0000SA0"],
  ["Nonfarm payrolls", "https://data.bls.gov/timeseries/CES0000000001"],
  ["BIS policy rates", "https://data.bis.org/topics/CBPOL"],
  [
    "Fed decisions",
    "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
  ],
  [
    "ECB decisions",
    "https://www.ecb.europa.eu/press/govcdec/mopo/html/index.en.html",
  ],
  [
    "BoE decisions",
    "https://www.bankofengland.co.uk/monetary-policy-summary-and-minutes",
  ],
  ["BoJ decisions", "https://www.boj.or.jp/en/mopo/mpmdeci/index.htm"],
  ["CFTC financial futures", "https://publicreporting.cftc.gov/d/yw9f-hn96"],
  ["CFTC commodities", "https://publicreporting.cftc.gov/d/rxbv-e226"],
  ["St. Louis Fed Financial Stress Index", stressSource],
  ["FRED weekly history (CSV)", stressDownload],
  ...feeds.map((feed) => [feed.id.toUpperCase() + " announcements", feed.url]),
];

export async function GET() {
  try {
    await researchAdmin();
    return response({ references });
  } catch (error) {
    return failure(error);
  }
}
