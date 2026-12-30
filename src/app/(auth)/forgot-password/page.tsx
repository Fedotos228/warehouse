import type { Metadata } from "next"
import Link from "next/link"

import { ForgotPasswordForm } from "./form"

export const metadata: Metadata = { title: "Reset password" }

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Reset your password</h1>
      <ForgotPasswordForm />
      <Link href="/login" className="text-sm text-primary underline-offset-4 hover:underline">
        Back to sign in
      </Link>
    </>
  )
}
