import "server-only"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { connection } from "next/server"

import { env } from "@/lib/env"
import type { Database } from "@/types/database"

/** Acts as the signed-in user, so RLS applies. The default choice. */
export async function createClient() {
  // Supabase reads the clock to check the session, which is not allowed while
  // prefetching. This also keeps account data out of prefetched pages.
  await connection()
  const cookieStore = await cookies()
  return createServerClient<Database>(env.supabaseUrl(), env.supabasePublishableKey(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options)
        } catch {
          // Server Components cannot write cookies. proxy.ts refreshes the session instead.
        }
      },
    },
  })
}
