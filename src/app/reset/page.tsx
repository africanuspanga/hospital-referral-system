import { ResetForm } from "@/components/auth-forms";
import { AuthShell } from "@/components/auth-shell";

export const metadata = { title: "Set your password" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return (
    <AuthShell title="Set your password">
      <ResetForm token={typeof token === "string" ? token : ""} />
    </AuthShell>
  );
}
