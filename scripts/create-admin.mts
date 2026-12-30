/**
 * Invites the first admin. Later accounts are invited from the Users page.
 *   pnpm admin:create name@example.com "Full Name"
 */
import { createScriptClient } from "./client"

const [email, fullName = ""] = process.argv.slice(2)
if (!email) {
  console.error('Usage: pnpm admin:create name@example.com "Full Name"')
  process.exit(1)
}

const db = createScriptClient()
const { data, error } = await db.auth.admin.inviteUserByEmail(email, { data: { full_name: fullName } })
if (error) throw error
const { error: roleError } = await db.from("user_roles").insert({ user_id: data.user.id, role: "admin" })
// 23505: already an admin, so this run only resent the invite.
if (roleError && roleError.code !== "23505") throw roleError
console.log(`Invite sent to ${email}`)
