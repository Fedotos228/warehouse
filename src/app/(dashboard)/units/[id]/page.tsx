import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { formatDateTime, formatNumber } from "@/lib/format"
import { getUnit } from "@/server/units"

export const metadata: Metadata = { title: "Unit" }

type Props = Pick<PageProps<"/units/[id]">, "params">

export default function UnitPage({ params }: Props) {
  return (
    <div className="grid max-w-3xl grid-cols-1 gap-5">
      <Link href="/units" className="text-sm text-primary underline-offset-4 hover:underline">All units</Link>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading unit…</p>}>
        <Unit params={params} />
      </Suspense>
    </div>
  )
}

const READING_LABEL = { miles: "Miles", engine_hours: "Engine hours" }

async function Unit({ params }: Props) {
  const unit = await getUnit((await params).id)
  if (!unit) notFound()

  const details: [string, React.ReactNode][] = [
    ["Type", unit.source_type ?? unit.kind],
    ["Status", <span key="status" className="capitalize">{unit.status}</span>],
    ["VIN", unit.vin && <span className="font-mono">{unit.vin}</span>],
    ["Vehicle", [unit.year, unit.make, unit.model].filter(Boolean).join(" ")],
    ["Plate", unit.license_number],
    ["Group", unit.fleet_group],
    ["Tag", unit.tag],
    ["Fleetrock ID", unit.fleetrock_id],
  ]

  return (
    <>
      <h1 className="text-2xl font-semibold">Unit {unit.unit_number}</h1>
      <dl className="grid gap-x-8 rounded-lg border bg-card px-5 py-2 sm:grid-cols-2">
        {details.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right">{value || "—"}</dd>
          </div>
        ))}
      </dl>

      <h2 className="text-lg font-semibold">Latest readings</h2>
      {unit.readings.length === 0 ? (
        <p className="text-sm">No miles or engine hours recorded.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {unit.readings.map((reading) =>
            // View columns are typed nullable; the table behind them is not.
            reading.kind && reading.value !== null && reading.read_at ? (
              <li key={reading.kind} className="rounded-lg border bg-card p-5">
                <p className="text-sm text-muted-foreground">{READING_LABEL[reading.kind]}</p>
                <p className="text-2xl font-semibold tabular-nums">{formatNumber(reading.value)}</p>
                <p className="text-sm text-muted-foreground">
                  {formatDateTime(reading.read_at)} · <span className="capitalize">{reading.source}</span>
                </p>
              </li>
            ) : null,
          )}
        </ul>
      )}
    </>
  )
}
