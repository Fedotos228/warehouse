import { LogOut, Truck, Users } from "lucide-react"
import { Suspense } from "react"

import { NavLink } from "@/components/shared/nav-link"
import { getCurrentUser, requireUser } from "@/server/auth/session"
import { signOut } from "../(auth)/actions"

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside className="flex shrink-0 flex-wrap items-center gap-2 bg-sidebar p-3 text-sidebar-foreground md:sticky md:top-0 md:h-dvh md:w-56 md:flex-col md:flex-nowrap md:items-stretch">
        <p className="px-3 py-2 font-semibold">Warehouse</p>
        <nav aria-label="Main" className="flex gap-1 md:flex-col">
          <Suspense>
            <NavLink href="/units"><Truck aria-hidden />Units</NavLink>
            <AdminLinks />
          </Suspense>
        </nav>
        <div className="ml-auto flex items-center gap-2 md:mt-auto md:ml-0">
          <Suspense>
            <AccountName />
          </Suspense>
          <form action={signOut} className="ml-auto">
            <button
              type="submit"
              aria-label="Sign out"
              title="Sign out"
              className="grid size-10 place-items-center rounded-md hover:bg-sidebar-accent"
            >
              <LogOut aria-hidden className="size-4" />
            </button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  )
}

async function AdminLinks() {
  const user = await getCurrentUser()
  if (!user?.roles.includes("admin")) return null
  return <NavLink href="/admin/users"><Users aria-hidden />Users</NavLink>
}

async function AccountName() {
  const user = await requireUser()
  return <span className="hidden truncate px-3 text-sm md:block">{user.fullName || user.email}</span>
}
