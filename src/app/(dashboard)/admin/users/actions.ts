"use server"

import { refresh } from "next/cache"

import type { FormState } from "@/components/shared/form-message"
import { inviteSchema, inviteUser, updateSchema, updateUser } from "@/server/users"

export async function inviteUserAction(_: FormState, form: FormData): Promise<FormState> {
  const input = inviteSchema.safeParse({
    fullName: form.get("fullName"),
    email: form.get("email"),
    roles: form.getAll("roles"),
  })
  if (!input.success) return { error: input.error.issues[0].message }
  const { error } = await inviteUser(input.data)
  refresh()
  return error ? { error } : { success: `Invite sent to ${input.data.email}` }
}

export async function updateUserAction(_: FormState, form: FormData): Promise<FormState> {
  const input = updateSchema.safeParse({
    id: form.get("id"),
    roles: form.getAll("roles"),
    isActive: form.get("isActive") === "on",
  })
  if (!input.success) return { error: input.error.issues[0].message }
  const { error } = await updateUser(input.data)
  refresh()
  return error ? { error } : { success: "Saved" }
}
