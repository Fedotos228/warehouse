import "server-only"
import { createClient } from "@supabase/supabase-js"

import { env } from "@/lib/env"
import type { Database } from "@/types/database"

/** Bypasses RLS. Only for what a user's own session cannot do, such as sending an invite. */
export function createAdminClient() {
  return createClient<Database>(env.supabaseUrl(), env.supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
