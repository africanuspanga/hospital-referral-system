import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/auth-forms";
import { AuthShell } from "@/components/auth-shell";
import { getProfile } from "@/lib/auth";
import { isDemo } from "@/lib/demo-mode";
import { db } from "@/lib/supabase";

export const metadata = { title: "Create your account", description: "Refer patients to three hospitals from one form." };

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const me = isDemo() ? null : await getProfile();
  if (me) redirect(me.role === "staff" ? "/admin" : "/");
  const { data } = await db().from("settings").select("invite_code").single();
  if (!data || data.invite_code !== code)
    return (
      <AuthShell title="This invitation link no longer works" intro="Ask the hospital’s marketing team for a new one.">
        <a href="/login" className="btn btn-quiet">Sign in instead</a>
      </AuthShell>
    );
  return (
    <AuthShell title="Create your account" intro="Then send your first referral right away.">
      <SignUpForm code={code} />
    </AuthShell>
  );
}
