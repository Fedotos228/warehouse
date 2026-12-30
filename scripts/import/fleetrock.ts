/**
 * Read-only Fleetrock client, for the import only.
 *
 * Fleetrock answers errors with HTTP 200 and an error envelope, and leaves the
 * collection out when nothing matches. Accounts with "Use JSON Web Tokens"
 * exchange the key for a token; for the others the key is the token.
 */
const BASE_URL = "https://www.fleetrock.com/API"
const TIMEOUT_MS = 60_000

export interface FleetrockLogin {
  username: string
  apiKey: string
}

async function getToken({ username, apiKey }: FleetrockLogin): Promise<string> {
  const query = new URLSearchParams({ username, key: apiKey })
  try {
    const res = await fetch(`${BASE_URL}/GetToken?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    const body = (await res.json()) as { token?: string }
    if (res.ok && body.token) return body.token
  } catch {
    // Use the raw key. If it is wrong too, the data request reports it.
  }
  return apiKey
}

export async function fleetrockGet(
  login: FleetrockLogin,
  endpoint: string,
  key: string,
  params: Record<string, string>,
): Promise<unknown[]> {
  const token = await getToken(login)
  const query = new URLSearchParams({ username: login.username, ...params })
  const res = await fetch(`${BASE_URL}/${endpoint}?${query}`, {
    // In a header, so the credential stays out of request logs.
    headers: { Authorization: `Basic ${Buffer.from(token).toString("base64")}`, Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (res.status === 403) throw new Error("Fleetrock rate limit exceeded (250 requests a minute). Try again shortly.")
  if (!res.ok) throw new Error(`Fleetrock ${endpoint} returned HTTP ${res.status}`)
  return readCollection(await res.json(), key)
}

export function readCollection(body: unknown, key: string): unknown[] {
  const json = (body ?? {}) as Record<string, unknown>
  const envelope = json.response
  if (Array.isArray(envelope) && envelope[0]?.result === "error") {
    throw new Error(`Fleetrock: ${envelope[0].message ?? "request failed"}`)
  }
  const collection = json[key]
  return Array.isArray(collection) ? collection : []
}
