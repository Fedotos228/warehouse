"use client"

import { useActionState } from "react"

import { Field } from "@/components/shared/field"
import { FormMessage } from "@/components/shared/form-message"
import { Button } from "@/components/ui/button"
import { requestPasswordReset } from "../actions"

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, {})
  return (
    <form action={action} className="grid gap-4">
      <Field label="Email" name="email" type="email" autoComplete="username" required />
      <FormMessage state={state} />
      <Button type="submit" className="h-10" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  )
}
