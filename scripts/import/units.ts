import type { Database } from "@/types/database"

type UnitRow = Database["public"]["Tables"]["units"]["Row"]
type MeterKind = Database["public"]["Enums"]["meter_kind"]

/** The columns the import owns. */
export const IMPORTED_COLUMNS = [
  "fleetrock_id", "unit_number", "vin", "kind", "source_type", "status",
  "year", "make", "model", "license_number", "fleet_group", "tag",
] as const
export type ImportedUnit = Pick<UnitRow, (typeof IMPORTED_COLUMNS)[number]> & { fleetrock_id: string }

export interface MappedUnit {
  unit: ImportedUnit
  readings: { kind: MeterKind; value: number }[]
}

const text = (value: unknown) => String(value ?? "").trim() || null

/** Fleetrock sends numbers as text, sometimes with thousands separators. */
function number(value: unknown): number | null {
  const raw = text(value)
  if (!raw) return null
  const parsed = Number(raw.replace(/,/g, ""))
  return Number.isFinite(parsed) ? parsed : NaN
}

/**
 * Maps the GetUnits rows. Nothing is dropped silently: every skipped row and
 * odd value ends up in `warnings`.
 */
export function mapUnits(rows: unknown[], requestedStatus: "active" | "inactive") {
  const mapped = new Map<string, MappedUnit>()
  const unitsByVin = new Map<string, string[]>()
  const warnings: string[] = []
  let skipped = 0

  for (const [index, row] of rows.entries()) {
    const raw = (row ?? {}) as Record<string, unknown>
    const id = text(raw.asset_id)
    const unitNumber = text(raw.unit_number)
    const name = `Unit ${unitNumber ?? "?"} (asset ${id ?? "?"})`

    if (!id || !unitNumber || mapped.has(id)) {
      skipped++
      const reason = !id ? "no asset_id" : !unitNumber ? "no unit number" : "asset_id appears twice"
      warnings.push(`Row ${index + 1}, ${name}: skipped, ${reason}`)
      continue
    }

    const vin = text(raw.vin)?.toUpperCase() ?? null
    if (vin) unitsByVin.set(vin, [...(unitsByVin.get(vin) ?? []), unitNumber])
    else warnings.push(`${name}: no VIN, so it cannot be matched with ShopOS by VIN`)

    const sourceType = text(raw.type)
    const kind = /trailer/i.test(sourceType ?? "") ? "trailer" : /truck|tractor/i.test(sourceType ?? "") ? "truck" : "other"

    const year = number(raw.year)
    const validYear = year !== null && Number.isInteger(year) && year >= 1900 && year <= 2100
    if (year !== null && !validYear) warnings.push(`${name}: ignored year "${raw.year}"`)

    const ownStatus = text(raw.status)?.toLowerCase()
    const readings: MappedUnit["readings"] = []
    for (const [reading, value] of [["miles", raw.odometer_miles], ["engine_hours", raw.engine_hours]] as const) {
      const parsed = number(value)
      // Zero is what a unit without a meter carries, not a reading.
      if (parsed === null || parsed === 0) continue
      if (parsed > 0 && parsed < 1e10) readings.push({ kind: reading, value: Math.round(parsed * 100) / 100 })
      else warnings.push(`${name}: ignored ${reading} "${value}"`)
    }

    mapped.set(id, {
      unit: {
        fleetrock_id: id,
        unit_number: unitNumber,
        vin,
        kind,
        source_type: sourceType,
        status: ownStatus === "active" || ownStatus === "inactive" ? ownStatus : requestedStatus,
        year: validYear ? year : null,
        make: text(raw.make),
        model: text(raw.model),
        license_number: text(raw.license_number),
        fleet_group: text(raw.group),
        tag: text(raw.tag),
      },
      readings,
    })
  }

  for (const [vin, units] of unitsByVin) {
    if (units.length > 1) warnings.push(`VIN ${vin} is on more than one unit: ${units.join(", ")}`)
  }
  return { mapped: [...mapped.values()], skipped, warnings }
}

/** Splits the units into new, changed and unchanged, so a repeated import writes only what moved. */
export function diffUnits(incoming: ImportedUnit[], existing: ImportedUnit[]) {
  const byId = new Map(existing.map((unit) => [unit.fleetrock_id, unit]))
  const created: ImportedUnit[] = []
  const updated: ImportedUnit[] = []
  let unchanged = 0
  for (const unit of incoming) {
    const current = byId.get(unit.fleetrock_id)
    if (!current) created.push(unit)
    else if (IMPORTED_COLUMNS.some((column) => current[column] !== unit[column])) updated.push(unit)
    else unchanged++
  }
  return { created, updated, unchanged }
}
