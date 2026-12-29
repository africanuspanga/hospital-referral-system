import { Plus } from "lucide-react";
import Link from "next/link";
import { StatusTag } from "@/components/status";
import { requireDoctor } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { db } from "@/lib/supabase";
import type { Referral } from "@/lib/types";

export const metadata = { title: "My referrals" };
const PER_PAGE = 30;

export default async function MyReferrals({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const me = await requireDoctor();
  const page = Math.max(1, Math.floor(Number((await searchParams).page)) || 1);
  const { data, error } = await db()
    .from("referrals")
    .select("id, number, patient_name, service_name, status, created_at")
    .eq("doctor_id", me.id)
    .order("created_at", { ascending: false })
    .range((page - 1) * PER_PAGE, page * PER_PAGE);
  if (error) throw new Error(error.message);
  const more = data.length > PER_PAGE;
  const list = data.slice(0, PER_PAGE) as Pick<Referral, "id" | "number" | "patient_name" | "service_name" | "status" | "created_at">[];

  return (
    <>
      <h1 className="text-2xl font-bold sm:text-3xl">My referrals</h1>
      {list.length === 0 ? (
        <div className="panel mt-5 p-6">
          <p className="text-lg font-semibold">{page > 1 ? "No more referrals" : "No referrals yet"}</p>
          <p className="mt-1 text-muted">Fill in one form for the patient. You can then print it or send it to their phone.</p>
          <Link href="/new" className="btn btn-brand mt-5"><Plus className="size-5" /> New referral</Link>
        </div>
      ) : (
        <ul className="panel mt-5 divide-y divide-line overflow-hidden">
          {list.map((r) => (
            <li key={r.id}>
              <Link href={`/referrals/${r.id}`} className="flex items-start justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-ground sm:px-5">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{r.patient_name}</span>
                  <span className="block text-[0.95rem] text-muted">{r.service_name}</span>
                </span>
                <span className="shrink-0 text-right">
                  <StatusTag status={r.status} />
                  <span className="mt-1 block text-sm text-muted">{formatDate(r.created_at)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex gap-2.5">
        {page > 1 && <Link href={`/?page=${page - 1}`} className="btn btn-quiet">Newer</Link>}
        {more && <Link href={`/?page=${page + 1}`} className="btn btn-quiet">Older</Link>}
      </div>
      {list.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-line bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">
          <Link href="/new" className="btn btn-brand min-h-12 w-full"><Plus className="size-5" /> New referral</Link>
        </div>
      )}
    </>
  );
}
