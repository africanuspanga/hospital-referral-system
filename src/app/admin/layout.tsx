import { LogOut } from "lucide-react";
import Link from "next/link";
import { AdminNav } from "@/components/admin-nav";
import { Logo } from "@/components/logo";
import { AutoRefresh } from "@/components/refresh";
import { signOut } from "@/lib/auth-actions";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/supabase";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaff();
  const { count } = await db().from("referrals").select("id", { count: "exact", head: true }).is("seen_at", null);
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[15rem_minmax(0,1fr)] print:block">
      <AutoRefresh />
      <aside className="border-b border-line bg-white px-4 py-3 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0 lg:py-5 print:hidden">
        <div className="flex items-center justify-between">
          <Link href="/admin" aria-label="Referral System, referrals"><Logo /></Link>
          <form action={signOut} className="lg:hidden">
            <button aria-label="Sign out" className="grid size-11 place-items-center rounded-lg text-muted hover:bg-ground"><LogOut className="size-5" /></button>
          </form>
        </div>
        <AdminNav unread={count ?? 0} />
        <form action={signOut} className="mt-auto hidden border-t border-line pt-4 lg:block">
          <p className="truncate px-3 font-semibold">{me.full_name}</p>
          <button className="btn mt-1 w-full justify-start px-3 font-medium text-muted hover:bg-ground hover:text-ink"><LogOut className="size-5" /> Sign out</button>
        </form>
      </aside>
      <main className="min-w-0 px-4 pt-6 pb-28 sm:px-8 lg:pt-9 lg:pb-16 print:p-0">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
