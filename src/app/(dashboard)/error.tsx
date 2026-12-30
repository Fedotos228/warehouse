"use client"

import { Button } from "@/components/ui/button"

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="grid justify-items-start gap-3">
      <h1 className="text-xl font-semibold">This page could not load</h1>
      <p className="text-sm">Try again. If it keeps happening, tell an administrator.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  )
}
