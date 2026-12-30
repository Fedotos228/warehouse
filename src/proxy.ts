import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

import { env } from "@/lib/env"

const PUBLIC_PATHS = ["/login", "/forgot-password", "/set-password"]

/**
 * Refreshes the session cookie and sends signed-out visitors to the login page.
 * This is a convenience, not the access check: pages call requireUser() and the
 * database applies RLS.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(env.supabaseUrl(), env.supabasePublishableKey(), {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options)
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value)
      },
    },
  })

  const { data } = await supabase.auth.getClaims()
  const { pathname, search } = request.nextUrl

  if (!data?.claims && !PUBLIC_PATHS.includes(pathname)) {
    const login = new URL("/login", request.url)
    if (pathname !== "/") login.searchParams.set("next", pathname + search)
    return NextResponse.redirect(login)
  }
  return response
}

export const config = {
  // API routes authenticate themselves and answer with a status code, not a redirect.
  matcher: ["/((?!api/|_next/|.*\\..*).*)"],
}
