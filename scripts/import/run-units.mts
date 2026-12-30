/**
 * Imports units from Fleetrock. Safe to repeat: units are matched by their Fleetrock ID.
 *
 *   pnpm import:units --dry-run            compares and reports, writes nothing
 *   pnpm import:units                      imports the active units
 *   pnpm import:units --status inactive    imports the inactive ones
 *   pnpm import:units --file units.json    reads a saved GetUnits answer
 */
import { readFile } from "node:fs/promises"
import { parseArgs } from "node:util"

import { createScriptClient, requiredEnv, type ScriptClient } from "../client"
import { fleetrockGet, readCollection } from "./fleetrock"
import { diffUnits, IMPORTED_COLUMNS, mapUnits, type ImportedUnit } from "./units"

const BATCH = 500

const { values: args } = parseArgs({
  options: {
    "dry-run": { type: "boolean", default: false },
    status: { type: "string", default: "active" },
    file: { type: "string" },
  },
})
const status = args.status
if (status !== "active" && status !== "inactive") throw new Error("--status must be active or inactive")

const db = createScriptClient()

if (args["dry-run"]) {
  report(await importUnits(db, status, true))
} else {
  const { data: run, error } = await db.from("import_runs").insert({ entity: "units" }).select("id").single()
  if (error) throw error
  const finish = async (result: { status: "succeeded" | "failed"; summary?: Summary; error?: string }) => {
    const { error } = await db
      .from("import_runs")
      .update({ ...result, finished_at: new Date().toISOString() })
      .eq("id", run.id)
    if (error) throw error
  }
  try {
    const summary = await importUnits(db, status, false)
    await finish({ status: "succeeded", summary })
    report(summary)
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : JSON.stringify(cause)
    console.error(`Import failed: ${message}`)
    console.error("Units written before the error are kept. Fix the cause and run the import again.")
    process.exitCode = 1
    await finish({ status: "failed", error: message })
  }
}

type Summary = {
  received: number
  created: number
  updated: number
  unchanged: number
  skipped: number
  readings: number
  warnings: string[]
}

async function importUnits(db: ScriptClient, status: "active" | "inactive", dryRun: boolean): Promise<Summary> {
  const rows = args.file
    ? readCollection(JSON.parse(await readFile(args.file, "utf8")), "units")
    : await fleetrockGet(
        { username: requiredEnv("FLEETROCK_USERNAME"), apiKey: requiredEnv("FLEETROCK_API_KEY") },
        "GetUnits",
        "units",
        { status },
      )
  // A changed or refused answer looks the same as an empty fleet.
  if (rows.length === 0) throw new Error("Fleetrock returned no units")

  const { mapped, skipped, warnings } = mapUnits(rows, status)
  const existing = await readAll((from, to) =>
    db.from("units").select(`id, ${IMPORTED_COLUMNS.join(", ")}` as "*")
      .not("fleetrock_id", "is", null).order("id").range(from, to),
  )
  const { created, updated, unchanged } = diffUnits(mapped.map((m) => m.unit), existing as ImportedUnit[])

  const idByFleetrockId = new Map(existing.map((unit) => [unit.fleetrock_id, unit.id]))
  if (!dryRun) {
    for (const batch of batches([...created, ...updated])) {
      const { data, error } = await db
        .from("units")
        .upsert(batch, { onConflict: "fleetrock_id" })
        .select("id, fleetrock_id")
      if (error) throw error
      for (const unit of data) idByFleetrockId.set(unit.fleetrock_id, unit.id)
    }
  }

  const latest = await readAll((from, to) =>
    db.from("latest_meter_readings").select("*").order("unit_id").order("kind").range(from, to),
  )
  const latestByKey = new Map(latest.map((reading) => [`${reading.unit_id}:${reading.kind}`, reading]))
  const newReadings = mapped.flatMap(({ unit, readings }) => {
    const unitId = idByFleetrockId.get(unit.fleetrock_id)
    return readings.flatMap(({ kind, value }) => {
      const current = latestByKey.get(`${unitId}:${kind}`)
      // Once another source reports a meter, Fleetrock's copy must not replace it.
      if (current && (current.source !== "fleetrock" || current.value === value)) return []
      return [{ unit_id: unitId ?? "", kind, value, source: "fleetrock" as const }]
    })
  })
  if (!dryRun) {
    for (const batch of batches(newReadings)) {
      const { error } = await db.from("meter_readings").insert(batch)
      if (error) throw error
    }
  }

  return {
    received: rows.length,
    created: created.length,
    updated: updated.length,
    unchanged,
    skipped,
    readings: newReadings.length,
    warnings,
  }
}

function report({ warnings, ...counts }: Summary) {
  console.log(args["dry-run"] ? "Dry run, nothing was written:" : "Import finished:")
  console.table(counts)
  if (warnings.length > 0) console.log(`${warnings.length} warnings:\n- ${warnings.join("\n- ")}`)
}

function batches<T>(items: T[]): T[][] {
  return Array.from({ length: Math.ceil(items.length / BATCH) }, (_, i) => items.slice(i * BATCH, (i + 1) * BATCH))
}

/** The API returns at most 1000 rows per request. */
async function readAll<T>(
  read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const all: T[] = []
  for (;;) {
    const { data, error } = await read(all.length, all.length + BATCH - 1)
    if (error) throw error
    all.push(...(data ?? []))
    if ((data ?? []).length < BATCH) return all
  }
}
