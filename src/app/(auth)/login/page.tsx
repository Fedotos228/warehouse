import type { Metadata } from "next"
import { Suspense } from "react"

import { LoginForm } from "./form"

export const metadata: Metadata = { title: "Sign in" }

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <Suspense fallback={<LoginForm />}>
        <FormWithNext searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function FormWithNext({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { next } = await searchParams
  return <LoginForm next={typeof next === "string" ? next : undefined} />
}
