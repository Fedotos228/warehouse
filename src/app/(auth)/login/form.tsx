"use client"

import Link from "next/link"
import { useActionState } from "react"

import { Field } from "@/components/shared/field"
import { FormMessage } from "@/components/shared/form-message"
import { Button } from "@/components/ui/button"
import { signIn } from "../actions"

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(signIn, {})
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="next" value={next ?? "/"} />
      <Field label="Email" name="email" type="email" autoComplete="username" required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <FormMessage state={state} />
      <Button type="submit" className="h-10" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <Link href="/forgot-password" className="text-sm text-primary underline-offset-4 hover:underline">
        Forgot your password?
      </Link>
    </form>
  )
}
