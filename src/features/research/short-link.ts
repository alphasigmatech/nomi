// Matches research_link_code in Postgres. Encode just the first six UUID bytes.
export function researchPath(id: string) {
  const hex = id.replaceAll("-", "").slice(0, 12);
  if (!/^[a-f0-9]{12}$/i.test(hex)) throw new Error("Invalid research ID");
  const bytes = hex.replace(/../g, (pair) =>
    String.fromCharCode(parseInt(pair, 16)),
  );
  return "/r/" + btoa(bytes).replaceAll("+", "-").replaceAll("/", "_");
}
