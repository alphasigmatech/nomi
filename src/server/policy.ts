export const banks = {
  US: [
    "Fed",
    "Target midpoint",
    "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
  ],
  XM: [
    "ECB",
    "Deposit facility",
    "https://www.ecb.europa.eu/press/govcdec/mopo/html/index.en.html",
  ],
  GB: [
    "BoE",
    "Bank Rate",
    "https://www.bankofengland.co.uk/monetary-policy-summary-and-minutes",
  ],
  JP: [
    "BoJ",
    "Overnight call target",
    "https://www.boj.or.jp/en/mopo/mpmdeci/index.htm",
  ],
} as const;
export type Bank = keyof typeof banks;
export const codes = Object.keys(banks) as Bank[];
export type Rates = Record<Bank, { date: string; rate: number }[]>;
export function parsePolicy(csv: string, today: string) {
  const rates: Rates = { US: [], XM: [], JP: [], GB: [] };
  const [header, ...rows] = csv.trim().split(/\r?\n/);
  if (
    !header.startsWith("FREQ,REF_AREA,UNIT_MEASURE,UNIT_MULT,") ||
    !header.endsWith("TIME_PERIOD,OBS_VALUE,OBS_STATUS,OBS_CONF,OBS_PRE_BREAK")
  )
    throw Error("Unexpected BIS columns");
  for (const line of rows) {
    // Compilation notes in the middle of BIS records may contain quoted commas.
    const fields = line.split(",");
    const [freq, area, unit, mult] = fields;
    const [date, value, , access] = fields.slice(-5);
    if (
      freq !== "D" ||
      !Object.hasOwn(banks, area) ||
      unit !== "368" ||
      mult !== "0" ||
      access !== "F" ||
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      date > today ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      !/^[-+]?\d+(\.\d+)?$/.test(value) ||
      Math.abs(Number(value)) > 100
    )
      continue;
    rates[area as Bank].push({ date, rate: Number(value) });
  }
  for (const code of codes)
    rates[code].sort((a, b) => b.date.localeCompare(a.date));
  return rates;
}

export function spread(data: Rates, base: Bank, quote: Bank) {
  const same = data[base].flatMap((a) => {
    const b = data[quote].find((row) => row.date === a.date);
    return b
      ? [{ date: a.date, bp: Number(((a.rate - b.rate) * 100).toFixed(2)) }]
      : [];
  });
  return same[0] ?? null;
}
