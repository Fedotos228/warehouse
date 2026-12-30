"use client"

import { useActionState } from "react"

import { Field } from "@/components/shared/field"
import { FormMessage } from "@/components/shared/form-message"
import { Button } from "@/components/ui/button"
import { APP_ROLES, ROLES, type AppRole } from "@/server/auth/roles"
import { inviteUserAction, updateUserAction } from "./actions"

const checkboxClass = "mt-0.5 size-4 shrink-0 accent-primary"

function RoleFields({ selected = [] }: { selected?: AppRole[] }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-medium">Roles</legend>
      {APP_ROLES.map((role) => (
        <label key={role} className="flex gap-2.5 py-1 text-sm">
          <input type="checkbox" name="roles" value={role} defaultChecked={selected.includes(role)} className={checkboxClass} />
          <span>
            {ROLES[role].label}
            <span className="block text-muted-foreground">{ROLES[role].description}</span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}

export function InviteForm() {
  const [state, action, pending] = useActionState(inviteUserAction, {})
  return (
    <form action={action} className="grid gap-4 rounded-lg border bg-card p-5">
      <h2 className="text-lg font-semibold">Invite a user</h2>
      <Field label="Name" name="fullName" autoComplete="off" required />
      <Field label="Email" name="email" type="email" autoComplete="off" required />
      <RoleFields />
      <FormMessage state={state} />
      <Button type="submit" className="h-10" disabled={pending}>{pending ? "Sending…" : "Send invite"}</Button>
    </form>
  )
}

export function EditUserForm({ id, roles, isActive }: { id: string; roles: AppRole[]; isActive: boolean }) {
  const [state, action, pending] = useActionState(updateUserAction, {})
  return (
    // Remounts when the saved values change, so the boxes show what was stored.
    <form key={`${roles.join()}-${isActive}`} action={action} className="grid gap-4 rounded-lg border bg-card p-5">
      <input type="hidden" name="id" value={id} />
      <RoleFields selected={roles} />
      <label className="flex gap-2.5 border-t pt-4 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={isActive} className={checkboxClass} />
        <span>
          Active
          <span className="block text-muted-foreground">When off, the account sees nothing, even if it is signed in.</span>
        </span>
      </label>
      <FormMessage state={state} />
      <Button type="submit" className="h-10 justify-self-start px-4" disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button>
    </form>
  )
}
