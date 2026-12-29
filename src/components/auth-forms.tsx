"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestReset, setPassword, signIn, signUp } from "@/lib/auth-actions";
import { SOURCES } from "@/lib/constants";
import { Field, Notice, Password, Submit } from "./ui";

export function LoginForm() {
  const [state, action] = useActionState(signIn, null);
  return (
    <form action={action} className="space-y-5">
      <Notice state={state} />
      <Field label="Email or phone number">
        <input name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} required defaultValue={state?.values?.login} className="field" />
      </Field>
      <Field label="Password">
        <Password autoComplete="current-password" />
      </Field>
      <Submit pending="Signing in…" className="btn-primary min-h-12 w-full">Sign in</Submit>
      <p><Link href="/forgot" className="font-semibold text-action underline-offset-4 hover:underline">Forgot your password?</Link></p>
    </form>
  );
}

export function SignUpForm({ code }: { code: string }) {
  const [state, action] = useActionState(signUp, null);
  const v = state?.values ?? {};
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="code" value={code} />
      <Field label="Full name">
        <input name="full_name" autoComplete="name" required defaultValue={v.full_name} className="field" />
      </Field>
      <Field label="Phone number">
        <input name="phone" type="tel" autoComplete="tel" placeholder="0712 345 678" required defaultValue={v.phone} className="field" />
      </Field>
      <Field label="Email">
        <input name="email" type="email" autoComplete="email" required defaultValue={v.email} className="field" />
      </Field>
      <Field label="Password" hint="At least 8 characters. You can sign in with your phone number or your email.">
        <Password autoComplete="new-password" minLength={8} />
      </Field>
      <SourceChoice value={v.source_type || "doctor"} />
      <Field label="Hospital or clinic you work at" optional>
        <input name="workplace" autoComplete="organization" defaultValue={v.workplace} className="field" />
      </Field>
      <Field label="Specialty" optional>
        <input name="specialty" defaultValue={v.specialty} className="field" />
      </Field>
      <Notice state={state} />
      <Submit pending="Creating account…" className="btn-primary min-h-12 w-full">Create account</Submit>
      <p className="text-muted">
        Already have an account? <Link href="/login" className="font-semibold text-action underline-offset-4 hover:underline">Sign in</Link>
      </p>
    </form>
  );
}

export function SourceChoice({ value }: { value: string }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[0.95rem] font-semibold">I refer as a</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Object.entries(SOURCES).map(([k, label]) => (
          <label key={k} className="choice">
            <input type="radio" name="source_type" value={k} defaultChecked={k === value} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(requestReset, null);
  return (
    <form action={action} className="space-y-5">
      <Notice state={state} />
      <Field label="Email or phone number">
        <input name="login" autoComplete="username" autoCapitalize="none" required className="field" />
      </Field>
      <Submit pending="Sending…" className="btn-primary min-h-12 w-full">Email me a link</Submit>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState(setPassword, null);
  return (
    <form action={action} className="space-y-5">
      <Notice state={state} />
      <input type="hidden" name="token" value={token} />
      <Field label="New password" hint="At least 8 characters.">
        <Password autoComplete="new-password" minLength={8} />
      </Field>
      <Submit pending="Saving…" className="btn-primary min-h-12 w-full">Save password</Submit>
    </form>
  );
}
