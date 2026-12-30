import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { SetPasswordForm } from "./form"

// The URL carries a one-time token, so it must not reach other sites. Not
// "no-referrer": that sends `Origin: null` and Next.js then refuses the form.
export const metadata: Metadata = { title: "Choose a password", referrer: "same-origin" }

export default function SetPasswordPage({ searchParams }: PageProps<"/set-password">) {
  return (
    <>
      <h1 className="text-2xl font-semibold">Choose a password</h1>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
        <FormFromLink searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function FormFromLink({ searchParams }: Pick<PageProps<"/set-password">, "searchParams">) {
  const { token_hash, type } = await searchParams
  if (typeof token_hash !== "string" || typeof type !== "string") {
    return (
      <p className="text-sm">
        This link is incomplete. <Link href="/forgot-password" className="text-primary underline">Ask for a new one</Link>.
      </p>
    )
  }
  return <SetPasswordForm tokenHash={token_hash} type={type} />
}
