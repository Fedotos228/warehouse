import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { requireUser } from "@/server/auth/session"
import { getUser } from "@/server/users"
import { EditUserForm } from "../forms"

export const metadata: Metadata = { title: "User" }

type Props = Pick<PageProps<"/admin/users/[id]">, "params">

export default function UserPage({ params }: Props) {
  return (
    <div className="grid max-w-xl gap-5">
      <Link href="/admin/users" className="text-sm text-primary underline-offset-4 hover:underline">All users</Link>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading user…</p>}>
        <EditUser params={params} />
      </Suspense>
    </div>
  )
}

async function EditUser({ params }: Props) {
  const me = await requireUser("admin")
  const user = await getUser((await params).id)
  if (!user) notFound()
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">{user.full_name || user.email}</h1>
        <p className="text-sm text-muted-foreground">{user.email}</p>
      </div>
      {user.id === me.id ? (
        <p className="rounded-lg border bg-card p-5 text-sm">This is your account. Another admin has to change your access.</p>
      ) : (
        <EditUserForm id={user.id} roles={user.user_roles.map((r) => r.role)} isActive={user.is_active} />
      )}
    </>
  )
}
