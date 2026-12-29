import Link from "next/link";
import { ResetLinkButton } from "@/components/admin-forms";
import { Submit } from "@/components/ui";
import { setDoctorActive } from "@/lib/admin-actions";
import { requireStaff } from "@/lib/auth";
import { SOURCES } from "@/lib/constants";
import { formatDate, formatPhone, telLink } from "@/lib/format";
import { db } from "@/lib/supabase";
import type { Profile } from "@/lib/types";

export const metadata = { title: "Doctors" };
type Row = Profile & { referral_count: number; arrived_count: number; last_referral_at: string | null };

export default async function Doctors() {
  await requireStaff();
  const { data, error } = await db().from("doctor_stats").select("*").order("referral_count", { ascending: false }).order("created_at", { ascending: false }).limit(1000);
  if (error) throw new Error(error.message);
  const doctors = data as Row[];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">Doctors</h1>
        <Link href="/admin/settings" className="btn btn-primary">Invite doctors</Link>
      </div>
      {doctors.length === 0 ? (
        <div className="panel mt-5 p-6">
          <p className="text-lg font-semibold">No doctors yet</p>
          <p className="mt-1 text-muted">Doctors appear here once they sign up with the invitation link.</p>
        </div>
      ) : (
        <ul className="panel mt-5 divide-y divide-line">
          {doctors.map((d) => (
            <li key={d.id} className="grid gap-x-6 gap-y-3 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] lg:items-center">
              <div className="min-w-0">
                <p className="font-semibold">
                  {d.full_name}
                  {!d.is_active && <span className="ml-2 rounded-md bg-danger-soft px-2 py-0.5 text-sm text-danger">Blocked</span>}
                </p>
                <p className="text-[0.95rem] text-muted">{[SOURCES[d.source_type], d.workplace, d.specialty].filter(Boolean).join(", ")}</p>
                <p className="text-[0.95rem] break-words"><a href={telLink(d.phone)} className="hover:underline">{formatPhone(d.phone)}</a> · {d.email}</p>
              </div>
              <div>
                <Link href={`/admin?q=${encodeURIComponent(d.full_name)}`} className="font-semibold text-action underline-offset-4 hover:underline">
                  {d.referral_count} {d.referral_count === 1 ? "referral" : "referrals"}
                </Link>
                <p className="text-sm text-muted">
                  {d.arrived_count} arrived{d.last_referral_at ? `, last sent ${formatDate(d.last_referral_at)}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-start gap-2 lg:max-w-md lg:justify-end">
                {d.is_active && <ResetLinkButton id={d.id} />}
                <form action={setDoctorActive}>
                  <input type="hidden" name="id" value={d.id} />
                  <input type="hidden" name="active" value={String(!d.is_active)} />
                  <Submit pending="Saving…" className="btn-quiet">{d.is_active ? "Block" : "Unblock"}</Submit>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
