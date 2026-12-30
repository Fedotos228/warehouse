import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ROLES } from "@/server/auth/roles"
import { listUsers } from "@/server/users"
import { InviteForm } from "./forms"

export const metadata: Metadata = { title: "Users" }

export default function UsersPage() {
  return (
    <div className="grid grid-cols-1 gap-5">
      <h1 className="text-2xl font-semibold">Users</h1>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading users…</p>}>
        <UserList />
      </Suspense>
    </div>
  )
}

async function UserList() {
  const users = await listUsers()
  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Roles</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id}>
                <TableCell>
                  <Link href={`/admin/users/${user.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                    {user.full_name || user.email}
                  </Link>
                </TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>{user.user_roles.map((r) => ROLES[r.role].label).join(", ") || "None"}</TableCell>
                <TableCell>
                  <Badge variant={user.is_active ? "secondary" : "outline"}>{user.is_active ? "Active" : "Off"}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <InviteForm />
    </div>
  )
}
