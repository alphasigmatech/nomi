// Supabase authorization IDs are opaque URL-safe values, not necessarily UUIDs.
// Auth still validates ownership, expiration and legitimacy of every request.
export function validAuthorizationId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(value);
}
