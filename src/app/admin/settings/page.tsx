import { MessageCircle } from "lucide-react";
import { AlertsForm, ReplaceInvite, ResetLinkButton, StaffForm } from "@/components/admin-forms";
import { CopyButton, Submit } from "@/components/ui";
import { removeStaff } from "@/lib/admin-actions";
import { requireStaff } from "@/lib/auth";
import { emailReady } from "@/lib/email";
import { formatPhone } from "@/lib/format";
import { siteUrl } from "@/lib/site";
import { db } from "@/lib/supabase";
import type { Profile, Settings } from "@/lib/types";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const me = await requireStaff();
  const [{ data: settings, error }, { data: team }, base] = await Promise.all([
    db().from("settings").select("invite_code, alert_emails, whatsapp_number").single(),
    db().from("profiles").select("*").eq("role", "staff").order("created_at"),
    siteUrl(),
  ]);
  if (error) throw new Error(error.message);
  const s = settings as Settings;
  const invite = `${base}/join/${s.invite_code}`;
  const message = `You are invited to refer patients to International Eye Hospital, Hope IVF International and International Medical Center online. Create your account here: ${invite}`;

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold sm:text-3xl">Settings</h1>

      <section className="panel mt-5 p-5 sm:p-6">
        <h2 className="text-lg font-bold">Invitation link for doctors</h2>
        <p className="mt-1 text-muted">Anyone with this link can create a doctor account.</p>
        <p className="my-4 rounded-lg bg-ground px-3.5 py-3 break-all">{invite}</p>
        <div className="flex flex-wrap items-start gap-2.5">
          <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
            <MessageCircle className="size-5" /> Share on WhatsApp
          </a>
          <CopyButton text={invite} label="Copy link" />
          <ReplaceInvite />
        </div>
      </section>

      <section className="panel mt-5 p-5 sm:p-6">
        <h2 className="mb-4 text-lg font-bold">New referral alerts</h2>
        {!emailReady() && <p className="mb-4 rounded-lg bg-notice px-3.5 py-3">Email alerts are off until an email sending domain is connected. New referrals still appear here.</p>}
        <AlertsForm settings={s} />
      </section>

      <section className="panel mt-5 p-5 sm:p-6">
        <h2 className="text-lg font-bold">Marketing team</h2>
        <p className="mt-1 text-muted">Everyone here can see all referrals and change these settings.</p>
        <ul className="my-4 divide-y divide-line border-y border-line">
          {((team ?? []) as Profile[]).map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="block font-semibold">{p.full_name}{p.id === me.id && " (you)"}</span>
                <span className="block text-[0.95rem] break-words text-muted">{p.email} · {formatPhone(p.phone)}</span>
              </span>
              <span className="flex flex-wrap gap-2">
                <ResetLinkButton id={p.id} />
                {p.id !== me.id && (
                  <form action={removeStaff}>
                    <input type="hidden" name="id" value={p.id} />
                    <Submit pending="Removing…" className="btn-quiet text-danger">Remove</Submit>
                  </form>
                )}
              </span>
            </li>
          ))}
        </ul>
        <h3 className="mb-4 font-bold">Add someone</h3>
        <StaffForm />
      </section>
    </div>
  );
}
