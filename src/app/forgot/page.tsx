import Link from "next/link";
import { ForgotForm } from "@/components/auth-forms";
import { AuthShell } from "@/components/auth-shell";
import { emailReady } from "@/lib/email";

export const metadata = { title: "Forgot password" };

export default function ForgotPage() {
  return (
    <AuthShell
      title="Forgot your password?"
      intro={emailReady() ? "We’ll email you a link to set a new one." : "Ask the hospital’s marketing team. They can send you a link to set a new one."}
    >
      {emailReady() && <ForgotForm />}
      <p className="mt-6"><Link href="/login" className="font-semibold text-action underline-offset-4 hover:underline">Back to sign in</Link></p>
    </AuthShell>
  );
}
