import type { Metadata } from "next"

import { Button } from "@/components/ui/button"
import { signOut } from "../actions"

export const metadata: Metadata = { title: "No access" }

export default function NoAccessPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">No access yet</h1>
      <p className="text-sm">Your account is switched off or has no role. Ask an administrator to set it up.</p>
      <form action={signOut}>
        <Button type="submit" variant="outline">Sign out</Button>
      </form>
    </>
  )
}
