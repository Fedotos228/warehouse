"use server"

import { redirect } from "next/navigation"
import { z } from "zod"

import type { FormState } from "@/components/shared/form-message"
import { safePath } from "@/lib/safe-path"
import { createClient } from "@/lib/supabase/server"

const credentials = z.object({ email: z.string().trim().min(1), password: z.string().min(1) })

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const input = credentials.safeParse(Object.fromEntries(form))
  if (!input.success) return { error: "Enter your email and password" }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(input.data)
  if (error?.code === "invalid_credentials") return { error: "Wrong email or password" }
  if (error) {
    console.error("signIn failed", error)
    return { error: "Could not sign in. Try again in a minute." }
  }
  redirect(safePath(form.get("next")))
}

export async function signOut() {
  const supabase = await createClient()
  // Only this device: the default would end the user's sessions everywhere.
  await supabase.auth.signOut({ scope: "local" })
  redirect("/login")
}

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim())
  if (!email.success) return { error: "Enter a valid email" }

  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(email.data)
  if (error) console.error("requestPasswordReset failed", error)
  // The same answer either way, so the form does not reveal who has an account.
  return { success: "If this email has an account, a reset link is on its way." }
}

const newPassword = z
  .object({
    token_hash: z.string().min(1),
    type: z.enum(["invite", "recovery"]),
    password: z.string().min(10, "Use at least 10 characters").max(72, "Use at most 72 characters"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, "The passwords do not match")

export interface SetPasswordState extends FormState {
  /** The one-time link was used on an earlier try, which left a session behind. */
  verified?: boolean
}

/**
 * The link is spent here, on submit, and not when the page opens: mail scanners
 * open links and would use it up before the user does.
 */
export async function setPassword(state: SetPasswordState, form: FormData): Promise<SetPasswordState> {
  const input = newPassword.safeParse(Object.fromEntries(form))
  if (!input.success) return { ...state, success: undefined, error: input.error.issues[0].message }

  const supabase = await createClient()
  if (!state.verified) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: input.data.token_hash,
      type: input.data.type,
    })
    if (error) return { error: "This link has expired or was already used. Ask for a new one." }
  }
  const { error } = await supabase.auth.updateUser({ password: input.data.password })
  if (error?.code === "same_password") {
    return { verified: true, error: "Choose a password different from the old one" }
  }
  if (error) {
    console.error("setPassword failed", error)
    return { verified: true, error: "The password was not saved. Try again." }
  }
  redirect("/")
}
