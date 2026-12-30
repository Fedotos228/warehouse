import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { listUnits, unitFilters, type UnitFilters } from "@/server/units"

export const metadata: Metadata = { title: "Units" }

type Props = Pick<PageProps<"/units">, "searchParams">

export default function UnitsPage({ searchParams }: Props) {
  return (
    <div className="grid grid-cols-1 gap-5">
      <h1 className="text-2xl font-semibold">Units</h1>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading units…</p>}>
        <Units searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

const selectClass =
  "h-10 rounded-lg border border-input bg-card px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

async function Units({ searchParams }: Props) {
  const filters = unitFilters.parse(await searchParams)
  const { units, hasNext } = await listUnits(filters)

  return (
    <>
      <form key={JSON.stringify(filters)} className="flex flex-wrap gap-2">
        <Input
          type="search"
          name="q"
          aria-label="Search units"
          placeholder="Unit number, VIN or plate"
          defaultValue={filters.q}
          className="h-10 w-full bg-card sm:w-72"
        />
        <select name="kind" aria-label="Type" defaultValue={filters.kind ?? ""} className={selectClass}>
          <option value="">All types</option>
          <option value="truck">Trucks</option>
          <option value="trailer">Trailers</option>
          <option value="other">Other</option>
        </select>
        <select name="status" aria-label="Status" defaultValue={filters.status} className={selectClass}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="all">Any status</option>
        </select>
        <Button type="submit" className="h-10 px-4">Search</Button>
      </form>

      {units.length === 0 ? (
        <p className="rounded-lg border bg-card p-6 text-sm">
          {filters.q || filters.kind || filters.page > 1
            ? "No units match this search."
            : "No units yet. They appear here after the first Fleetrock import."}
        </p>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Unit</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>VIN</TableHead>
                <TableHead>Group</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {units.map((unit) => (
                <TableRow key={unit.id}>
                  <TableCell>
                    <Link href={`/units/${unit.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                      {unit.unit_number}
                    </Link>
                  </TableCell>
                  <TableCell className="capitalize">{unit.kind}</TableCell>
                  <TableCell>{[unit.year, unit.make, unit.model].filter(Boolean).join(" ") || "—"}</TableCell>
                  <TableCell className="font-mono text-xs">{unit.vin ?? "—"}</TableCell>
                  <TableCell>{unit.fleet_group ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={unit.status === "active" ? "secondary" : "outline"} className="capitalize">
                      {unit.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {(filters.page > 1 || hasNext) && (
        <nav aria-label="Pages" className="flex items-center gap-3 text-sm">
          {filters.page > 1 && <PageLink filters={filters} page={filters.page - 1}>Previous</PageLink>}
          <span>Page {filters.page}</span>
          {hasNext && <PageLink filters={filters} page={filters.page + 1}>Next</PageLink>}
        </nav>
      )}
    </>
  )
}

function PageLink({ filters, page, children }: { filters: UnitFilters; page: number; children: React.ReactNode }) {
  const query = { q: filters.q, kind: filters.kind ?? "", status: filters.status, page }
  return (
    <Link href={{ pathname: "/units", query }} className={buttonVariants({ variant: "outline" })}>
      {children}
    </Link>
  )
}
