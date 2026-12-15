export async function fetchHistory() {
  const r = await fetch(
    "https://raw.githubusercontent.com/alphasigmatech/nomi/bias-history/v1.json",
    { next: { revalidate: 300 }, signal: AbortSignal.timeout(10000) },
  );
  if (!r.ok) throw Error();
  return r.json();
}
