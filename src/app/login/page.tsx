import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { AuthShell } from "@/components/auth-shell";
import { getProfile } from "@/lib/auth";
import { isDemo } from "@/lib/demo-mode";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  const me = isDemo() ? null : await getProfile();
  if (me) redirect(me.role === "staff" ? "/admin" : "/");
  return (
    <AuthShell title="Sign in to refer a patient">
      <LoginForm />
      <p className="mt-8 border-t border-line pt-5 text-muted">New here? Ask the hospital’s marketing team for an invitation link.</p>
    </AuthShell>
  );
}
