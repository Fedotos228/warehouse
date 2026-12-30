import "server-only"
import { z } from "zod"

import { createClient } from "@/lib/supabase/server"
import { requireUser } from "@/server/auth/session"

export const PAGE_SIZE = 50

/** Turns the URL's search params into filters. Anything invalid falls back to the default. */
export const unitFilters = z.object({
  q: z.string().trim().max(100).catch(""),
  kind: z.enum(["truck", "trailer", "other"]).optional().catch(undefined),
  status: z.enum(["active", "inactive", "all"]).catch("active"),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
})
export type UnitFilters = z.infer<typeof unitFilters>

export async function listUnits({ q, kind, status, page }: UnitFilters) {
  await requireUser()
  const supabase = await createClient()
  const from = (page - 1) * PAGE_SIZE

  let query = supabase
    .from("units")
    .select("id, unit_number, vin, kind, status, year, make, model, fleet_group")
    .order("unit_number")
    .order("id")
    // One extra row tells whether there is a next page.
    .range(from, from + PAGE_SIZE)
  if (status !== "all") query = query.eq("status", status)
  if (kind) query = query.eq("kind", kind)
  if (q) query = query.ilike("search_text", `%${q.toLowerCase().replace(/[\\%_]/g, "\\$&")}%`)

  const { data, error } = await query
  if (error) throw new Error(`Could not load units: ${error.message}`)
  return { units: data.slice(0, PAGE_SIZE), hasNext: data.length > PAGE_SIZE }
}

export async function getUnit(id: string) {
  await requireUser()
  if (!z.uuid().safeParse(id).success) return null
  const supabase = await createClient()
  const [unit, readings] = await Promise.all([
    supabase.from("units").select("*").eq("id", id).maybeSingle(),
    supabase.from("latest_meter_readings").select("kind, value, source, read_at").eq("unit_id", id),
  ])
  const error = unit.error ?? readings.error
  if (error) throw new Error(`Could not load the unit: ${error.message}`)
  return unit.data && { ...unit.data, readings: readings.data ?? [] }
}
