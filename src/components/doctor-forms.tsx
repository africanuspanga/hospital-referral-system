"use client";

import { startTransition, useActionState } from "react";
import { createReferral, updateAccount } from "@/lib/referral-actions";
import type { PickerService, Profile } from "@/lib/types";
import { SourceChoice } from "./auth-forms";
import { ServicePicker } from "./service-picker";
import { Field, Notice, Submit } from "./ui";

export function ReferralForm({ services, today }: { services: PickerService[]; today: string }) {
  const [state, action, pending] = useActionState(createReferral, null);
  return (
    // Submitted by hand so React doesn't clear the fields when something needs fixing.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-5"
    >
      <section className="panel space-y-5 p-5 sm:p-6">
        <h2 className="text-lg font-bold">Patient</h2>
        <Field label="Patient name">
          <input name="patient_name" autoComplete="off" required maxLength={120} className="field" />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Patient phone">
            <input name="patient_phone" type="tel" autoComplete="off" placeholder="0712 345 678" required className="field" />
          </Field>
          <fieldset>
            <legend className="mb-1.5 text-[0.95rem] font-semibold">Gender</legend>
            <div className="grid grid-cols-2 gap-2">
              <label className="choice"><input type="radio" name="patient_gender" value="male" required className="sr-only" />Male</label>
              <label className="choice"><input type="radio" name="patient_gender" value="female" required className="sr-only" />Female</label>
            </div>
          </fieldset>
          <Field label="Address" optional>
            <input name="patient_address" autoComplete="off" maxLength={200} className="field" />
          </Field>
          <Field label="Date">
            <input name="referral_date" type="date" required defaultValue={today} max={today} className="field" />
          </Field>
        </div>
      </section>

      <section className="panel space-y-5 p-5 sm:p-6">
        <h2 className="text-lg font-bold">Referral</h2>
        <ServicePicker services={services} />
        <Field label="Area of concern">
          <textarea name="concern" required rows={5} maxLength={2000} className="field" />
        </Field>
      </section>

      <Notice state={state} />
      <button type="submit" disabled={pending} className="btn btn-brand min-h-12 w-full sm:w-auto sm:px-8">
        {pending ? "Sending referral…" : "Send referral"}
      </button>
    </form>
  );
}

export function AccountForm({ me }: { me: Profile }) {
  const [state, action] = useActionState(updateAccount, null);
  return (
    <form action={action} className="panel space-y-5 p-5 sm:p-6">
      <Field label="Full name"><input name="full_name" autoComplete="name" required defaultValue={me.full_name} className="field" /></Field>
      <Field label="Phone number"><input name="phone" type="tel" autoComplete="tel" required defaultValue={me.phone} className="field" /></Field>
      <SourceChoice value={me.source_type} />
      <Field label="Hospital or clinic you work at" optional><input name="workplace" defaultValue={me.workplace} className="field" /></Field>
      <Field label="Specialty" optional><input name="specialty" defaultValue={me.specialty} className="field" /></Field>
      <p className="text-muted">You sign in with {me.email} or your phone number.</p>
      <Notice state={state} />
      <Submit pending="Saving…">Save changes</Submit>
    </form>
  );
}
