import "server-only"
import { notFound, redirect } from "next/navigation"
import { cache } from "react"

import { createClient } from "@/lib/supabase/server"
import type { AppRole } from "./roles"

export interface CurrentUser {
  id: string
  email: string
  fullName: string
  isActive: boolean
  roles: AppRole[]
}

/**
 * The signed-in account, or null. Read from the database once per request and
 * not cached longer, so a role change or a deactivation applies at once.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims) return null

  const { data, error } = await supabase
    .from("users")
    .select("id, email, full_name, is_active, user_roles(role)")
    .eq("id", auth.claims.sub)
    .maybeSingle()
  if (error) throw new Error(`Could not load the current user: ${error.message}`)
  if (!data) return null

  return {
    id: data.id,
    email: data.email,
    fullName: data.full_name,
    isActive: data.is_active,
    roles: data.user_roles.map((r) => r.role),
  }
})

/** Call in every page and action. With roles given, the user needs one of them. */
export async function requireUser(...allowed: AppRole[]): Promise<CurrentUser> {
  const user = await getCurrentUser()
  if (!user) redirect("/login")
  if (!user.isActive || user.roles.length === 0) redirect("/no-access")
  if (allowed.length > 0 && !allowed.some((role) => user.roles.includes(role))) notFound()
  return user
}
