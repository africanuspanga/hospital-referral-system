"use client";

import { useActionState } from "react";
import { addService, addStaff, makeResetLink, replaceInvite, saveAlerts, updateReferral } from "@/lib/admin-actions";
import { CLINICS, STATUS_KEYS, STATUSES } from "@/lib/constants";
import type { Referral, Settings } from "@/lib/types";
import { CopyButton, Field, Notice, Submit } from "./ui";

export function StatusForm({ r }: { r: Pick<Referral, "id" | "status" | "staff_notes"> }) {
  const [state, action] = useActionState(updateReferral, null);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="id" value={r.id} />
      <fieldset>
        <legend className="mb-1.5 text-[0.95rem] font-semibold">Status</legend>
        <div className="grid grid-cols-2 gap-2" key={r.status}>
          {STATUS_KEYS.map((k) => (
            <label key={k} className="choice">
              <input type="radio" name="status" value={k} defaultChecked={k === r.status} className="sr-only" />
              {STATUSES[k].label}
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-sm text-muted">The referring doctor sees the status.</p>
      </fieldset>
      <Field label="Team notes" hint="Only your team sees these." optional>
        <textarea name="staff_notes" rows={4} maxLength={4000} defaultValue={r.staff_notes} key={r.staff_notes} className="field" />
      </Field>
      <Notice state={state} />
      <Submit pending="Saving…" className="btn-primary w-full">Save changes</Submit>
    </form>
  );
}

export function LinkResult({ link }: { link: string }) {
  return (
    <div className="rounded-lg bg-notice p-3.5">
      <p>Send this link to them. It works once, for one hour, and lets them set a password.</p>
      <p className="my-2 text-sm break-all">{link}</p>
      <CopyButton text={link} label="Copy link" />
    </div>
  );
}

export function ResetLinkButton({ id }: { id: string }) {
  const [state, action] = useActionState(makeResetLink, null);
  if (state?.link) return <div className="basis-full"><LinkResult link={state.link} /></div>;
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <Submit pending="Making link…" className="btn-quiet">Password link</Submit>
      <Notice state={state} />
    </form>
  );
}

export function ReplaceInvite() {
  return (
    <details>
      <summary className="btn btn-quiet list-none">Replace link</summary>
      <form action={replaceInvite} className="mt-3 rounded-lg bg-danger-soft p-3.5">
        <p>The current link will stop working for anyone who hasn’t signed up yet. Doctors with accounts are not affected.</p>
        <Submit pending="Replacing…" className="mt-3 bg-danger text-white">Replace the link now</Submit>
      </form>
    </details>
  );
}

export function AlertsForm({ settings }: { settings: Settings }) {
  const [state, action] = useActionState(saveAlerts, null);
  return (
    <form action={action} className="space-y-5">
      <Field label="Email new referrals to" hint="Separate several addresses with commas." optional>
        <textarea name="alert_emails" rows={2} defaultValue={settings.alert_emails.join(", ")} className="field" />
      </Field>
      <Field label="WhatsApp number doctors can message">
        <input name="whatsapp_number" type="tel" required defaultValue={settings.whatsapp_number} className="field" />
      </Field>
      <Notice state={state} />
      <Submit pending="Saving…">Save changes</Submit>
    </form>
  );
}

export function StaffForm() {
  const [state, action] = useActionState(addStaff, null);
  const v = state?.error ? state.values : undefined;
  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name"><input name="full_name" autoComplete="off" required defaultValue={v?.full_name} className="field" /></Field>
        <Field label="Phone number"><input name="phone" type="tel" autoComplete="off" required defaultValue={v?.phone} className="field" /></Field>
      </div>
      <Field label="Email"><input name="email" type="email" autoComplete="off" required defaultValue={v?.email} className="field" /></Field>
      <Notice state={state} />
      {state?.link && <LinkResult link={state.link} />}
      <Submit pending="Adding…">Add team member</Submit>
    </form>
  );
}

export function ServiceForm({ departments }: { departments: string[] }) {
  const [state, action] = useActionState(addService, null);
  const v = state?.error ? state.values : undefined;
  return (
    <form action={action} className="space-y-5">
      <Field label="Service name"><input name="name" autoComplete="off" required maxLength={200} defaultValue={v?.name} className="field" /></Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Hospital">
          <select name="clinic" required defaultValue={v?.clinic ?? ""} className="field">
            <option value="" disabled>Choose</option>
            {Object.entries(CLINICS).map(([k, c]) => <option key={k} value={k}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Department">
          <input name="department" list="departments" autoComplete="off" required maxLength={80} defaultValue={v?.department} className="field" />
          <datalist id="departments">{departments.map((d) => <option key={d} value={d} />)}</datalist>
        </Field>
      </div>
      <Notice state={state} />
      <Submit pending="Adding…">Add service</Submit>
    </form>
  );
}
