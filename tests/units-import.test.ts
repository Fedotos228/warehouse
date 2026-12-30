import { readFileSync } from "node:fs"
import { expect, test } from "vitest"

import { readCollection } from "../scripts/import/fleetrock"
import { diffUnits, mapUnits } from "../scripts/import/units"

const fixture = JSON.parse(readFileSync(new URL("./fixtures-units.json", import.meta.url), "utf8"))

test("maps Fleetrock's text values", () => {
  const { mapped } = mapUnits(fixture.units, "active")
  expect(mapped[0]).toEqual({
    unit: {
      fleetrock_id: "1001", unit_number: "501", vin: "1XKTEST0000000001", kind: "truck", source_type: "Truck",
      status: "active", year: 2022, make: "Kenworth", model: "T680", license_number: "P123456",
      fleet_group: "Chicago", tag: null,
    },
    readings: [{ kind: "miles", value: 412350 }, { kind: "engine_hours", value: 9120.5 }],
  })
  expect(mapped.map((m) => m.unit.kind)).toEqual(["truck", "trailer", "other"])
  expect(mapped[1].readings).toEqual([])
})

test("reports what it skips or ignores", () => {
  const { mapped, skipped, warnings } = mapUnits(fixture.units, "active")
  expect(mapped).toHaveLength(3)
  expect(skipped).toBe(1)
  expect(warnings).toEqual([
    expect.stringContaining("no VIN"),
    expect.stringContaining('ignored year "n/a"'),
    expect.stringContaining('ignored engine_hours "-4"'),
    expect.stringContaining("no asset_id"),
  ])
})

test("reports a repeated asset and a shared VIN", () => {
  const unit = { asset_id: "1", unit_number: "A", vin: "V1" }
  const { mapped, warnings } = mapUnits([unit, unit, { ...unit, asset_id: "2", unit_number: "B" }], "active")
  expect(mapped).toHaveLength(2)
  expect(warnings).toEqual([expect.stringContaining("appears twice"), "VIN V1 is on more than one unit: A, B"])
})

test("trusts the unit's own status over the one asked for", () => {
  const rows = [{ asset_id: "1", unit_number: "A", status: "Active" }, { asset_id: "2", unit_number: "B" }]
  expect(mapUnits(rows, "inactive").mapped.map((m) => m.unit.status)).toEqual(["active", "inactive"])
})

test("writes only new and changed units", () => {
  const [a, b, c] = mapUnits(fixture.units, "active").mapped.map((m) => m.unit)
  const result = diffUnits([a, b, c], [a, { ...b, status: "inactive" }])
  expect(result).toEqual({ created: [c], updated: [b], unchanged: 1 })
})

test("turns an error inside a 200 answer into an error", () => {
  expect(() => readCollection({ response: [{ result: "error", message: "Bad key" }] }, "units")).toThrow("Bad key")
  expect(readCollection({}, "units")).toEqual([])
})
