import { MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { StatusForm } from "@/components/admin-forms";
import { Slip } from "@/components/slip";
import { SlipActions } from "@/components/slip-actions";
import { StatusTag } from "@/components/status";
import { requireStaff } from "@/lib/auth";
import { CLINICS } from "@/lib/constants";
import { formatDateTime, telLink, waLink } from "@/lib/format";
import { isUuid } from "@/lib/referrals";
import { db } from "@/lib/supabase";
import type { Referral, Status } from "@/lib/types";

export const metadata = { title: "Referral" };

export default async function AdminReferral({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { data } = await db().from("referrals").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const r = data as Referral;
  if (!r.seen_at)
    after(async () => {
      await db().from("referrals").update({ seen_at: new Date().toISOString() }).eq("id", r.id).is("seen_at", null);
    });
  const { data: events } = await db().from("status_events").select("id, status, created_at").eq("referral_id", r.id).order("id", { ascending: false });

  return (
    <>
      <div className="mb-5 print:hidden">
        <Link href="/admin" className="font-semibold text-action underline-offset-4 hover:underline">Back to referrals</Link>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{r.patient_name}</h1>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <a href={telLink(r.patient_phone)} className="btn btn-primary"><Phone className="size-5" /> Call patient</a>
          <a
            href={waLink(r.patient_phone, `Hello ${r.patient_name}. This is ${CLINICS[r.clinic].name}. ${r.doctor_name} referred you to us. When would you like to come in?`)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-quiet"
          >
            <MessageCircle className="size-5" /> WhatsApp patient
          </a>
          <a href={telLink(r.doctor_phone)} className="btn btn-quiet"><Phone className="size-5" /> Call doctor</a>
        </div>
      </div>
      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_20rem] print:block">
        <div>
          <Slip r={r} />
          <div className="mt-6"><SlipActions pdfUrl={`/slip/${r.slip_token}/pdf`} fileName={`referral-${r.number}.pdf`} /></div>
        </div>
        <div className="space-y-5 print:hidden">
          <section className="panel p-5"><StatusForm r={r} /></section>
          <section className="panel p-5">
            <h2 className="font-bold">History</h2>
            <ol className="mt-3 space-y-2.5">
              {(events ?? []).map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3">
                  <StatusTag status={e.status as Status} />
                  <span className="text-sm text-muted">{formatDateTime(e.created_at)}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
