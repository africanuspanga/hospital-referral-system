import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Slip } from "@/components/slip";
import { SlipActions } from "@/components/slip-actions";
import { StatusTag } from "@/components/status";
import { requireDoctor } from "@/lib/auth";
import { CLINICS, STATUSES } from "@/lib/constants";
import { formatDateTime, waLink } from "@/lib/format";
import { isUuid } from "@/lib/referrals";
import { siteUrl } from "@/lib/site";
import { db } from "@/lib/supabase";
import type { Referral, Status } from "@/lib/types";

export const metadata = { title: "Referral" };

export default async function ReferralPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sent?: string }> }) {
  const me = await requireDoctor();
  const { id } = await params;
  const { sent } = await searchParams;
  if (!isUuid(id)) notFound();
  const { data } = await db().from("referrals").select("*").eq("id", id).eq("doctor_id", me.id).maybeSingle();
  if (!data) notFound();
  const r = data as Referral;
  const [{ data: events }, { data: settings }, base] = await Promise.all([
    db().from("status_events").select("id, status, created_at").eq("referral_id", r.id).order("id", { ascending: false }),
    db().from("settings").select("whatsapp_number").single(),
    siteUrl(),
  ]);
  const clinic = CLINICS[r.clinic].name;
  const toPatient = waLink(
    r.patient_phone,
    `Hello ${r.patient_name}. ${r.doctor_name} has referred you to ${clinic}. Open your referral form here and show it at reception: ${base}/slip/${r.slip_token}`,
  );
  const toHospital = waLink(settings?.whatsapp_number ?? CLINICS[r.clinic].phone, `Hello, I have sent referral ${r.number} to ${clinic} for ${r.service_name}. From ${r.doctor_name}.`);

  return (
    <>
      <div className="mb-5 print:hidden">
        {!sent && <Link href="/" className="font-semibold text-action underline-offset-4 hover:underline">Back to my referrals</Link>}
        <h1 className={`text-2xl font-bold sm:text-3xl ${sent ? "" : "mt-2"}`}>{sent ? "Referral sent" : r.patient_name}</h1>
        <p className="mt-1 text-muted">
          {sent ? "The hospital has it now. Give the patient a copy to take with them." : `Referral ${r.number}`}
        </p>
      </div>
      <SlipActions pdfUrl={`/slip/${r.slip_token}/pdf`} fileName={`referral-${r.number}.pdf`} sendUrl={toPatient} />
      <div className="mt-6 print:mt-0">
        <Slip r={r} animate={Boolean(sent)} />
      </div>
      <section className="panel mt-7 p-5 print:hidden">
        <h2 className="text-lg font-bold">Progress</h2>
        <ol className="mt-3 space-y-3">
          {(events ?? []).map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <StatusTag status={e.status as Status} />
              <span>{STATUSES[e.status as Status].doctor}</span>
              <span className="text-sm text-muted">{formatDateTime(e.created_at)}</span>
            </li>
          ))}
        </ol>
        <a href={toHospital} target="_blank" rel="noopener noreferrer" className="btn btn-quiet mt-5">
          <MessageCircle className="size-5" /> Message the hospital on WhatsApp
        </a>
      </section>
      {sent && <Link href="/" className="btn mt-4 text-action hover:bg-action-soft print:hidden">Go to my referrals</Link>}
    </>
  );
}
