/** A path inside this app, or "/" for anything that could lead to another site. */
export function safePath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/")) return "/"
  const base = "http://app.invalid"
  try {
    const url = new URL(value, base)
    return url.origin === base ? url.pathname + url.search : "/"
  } catch {
    return "/"
  }
}
