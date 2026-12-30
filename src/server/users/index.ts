import "server-only"
import { z } from "zod"

import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { APP_ROLES } from "@/server/auth/roles"
import { requireUser } from "@/server/auth/session"

const roles = z.array(z.enum(APP_ROLES))

export const inviteSchema = z.object({
  fullName: z.string().trim().min(1, "Enter a name"),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  roles: roles.min(1, "Choose at least one role"),
})

export const updateSchema = z.object({
  id: z.uuid(),
  roles,
  isActive: z.boolean(),
})

const USER_COLUMNS = "id, email, full_name, is_active, created_at, user_roles(role)"

export async function listUsers() {
  await requireUser("admin")
  const supabase = await createClient()
  const { data, error } = await supabase.from("users").select(USER_COLUMNS).order("full_name")
  if (error) throw new Error(`Could not load users: ${error.message}`)
  return data
}

export async function getUser(id: string) {
  await requireUser("admin")
  if (!z.uuid().safeParse(id).success) return null
  const supabase = await createClient()
  const { data, error } = await supabase.from("users").select(USER_COLUMNS).eq("id", id).maybeSingle()
  if (error) throw new Error(`Could not load the user: ${error.message}`)
  return data
}

/** Emails a link to set a password. Inviting a pending account again resends it. */
export async function inviteUser(input: z.infer<typeof inviteSchema>) {
  await requireUser("admin")
  const { data, error } = await createAdminClient().auth.admin.inviteUserByEmail(input.email, {
    data: { full_name: input.fullName },
  })
  if (error?.code === "email_exists") return { error: "This email already has an account" }
  if (error) {
    console.error("inviteUser failed", error)
    return { error: "The invite could not be sent" }
  }

  // Through the admin's own session, so the audit log records who did it.
  const supabase = await createClient()
  const { error: rolesError } = await supabase.rpc("set_user_roles", {
    target: data.user.id,
    new_roles: input.roles,
  })
  if (rolesError) {
    console.error("inviteUser roles failed", rolesError)
    return { error: "The invite was sent, but the roles were not saved. Open the user to set them." }
  }
  return {}
}

export async function updateUser(input: z.infer<typeof updateSchema>) {
  const me = await requireUser("admin")
  if (input.id === me.id) return { error: "You cannot change your own access" }

  const supabase = await createClient()
  const { error: rolesError } = await supabase.rpc("set_user_roles", {
    target: input.id,
    new_roles: input.roles,
  })
  const { error: activeError } = await supabase
    .from("users")
    .update({ is_active: input.isActive })
    .eq("id", input.id)
  if (rolesError || activeError) {
    console.error("updateUser failed", rolesError ?? activeError)
    return { error: "Some changes were not saved. Reload the page and try again." }
  }
  return {}
}
