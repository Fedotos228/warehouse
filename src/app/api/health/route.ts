import { connection } from "next/server"

/** Answers whether the server is up. It does not check the database. */
export async function GET() {
  await connection()
  return Response.json({ status: "ok" })
}
