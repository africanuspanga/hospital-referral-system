import { Plus, UserRound } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { requireDoctor } from "@/lib/auth";

export default async function DoctorLayout({ children }: { children: React.ReactNode }) {
  await requireDoctor();
  return (
    <>
      <header className="border-b border-line bg-white print:hidden">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <Link href="/" aria-label="Referral System, my referrals"><Logo /></Link>
          <nav className="flex items-center gap-2">
            <Link href="/account" className="btn text-ink hover:bg-ground"><UserRound className="size-5" /> Account</Link>
            <Link href="/new" className="btn btn-brand hidden sm:inline-flex"><Plus className="size-5" /> New referral</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 pt-6 pb-28 sm:pt-9 sm:pb-16 print:p-0">{children}</main>
    </>
  );
}
