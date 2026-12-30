import { createClient } from "@supabase/supabase-js"

import type { Database } from "@/types/database"

export function requiredEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Missing environment variable ${name}`)
  return value
}

/** Bypasses RLS: scripts run by hand, with no signed-in user. */
export const createScriptClient = () =>
  createClient<Database>(requiredEnv("SUPABASE_URL"), requiredEnv("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  })

export type ScriptClient = ReturnType<typeof createScriptClient>
