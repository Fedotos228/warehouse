"use client"

import { useActionState } from "react"

import { Field } from "@/components/shared/field"
import { FormMessage } from "@/components/shared/form-message"
import { Button } from "@/components/ui/button"
import { setPassword } from "../actions"

export function SetPasswordForm({ tokenHash, type }: { tokenHash: string; type: string }) {
  const [state, action, pending] = useActionState(setPassword, {})
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={10} required />
      <Field label="Repeat password" name="confirm" type="password" autoComplete="new-password" required />
      <FormMessage state={state} />
      <Button type="submit" className="h-10" disabled={pending}>
        {pending ? "Saving…" : "Save password"}
      </Button>
    </form>
  )
}
