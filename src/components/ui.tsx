"use client";

import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/types";

export function Field({ label, hint, children, optional }: { label: string; hint?: string; optional?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[0.95rem] font-semibold">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-sm text-muted">{hint}</span>}
    </label>
  );
}

export function Password({ autoComplete, minLength }: { autoComplete: string; minLength?: number }) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative block">
      <input name="password" type={show ? "text" : "password"} autoComplete={autoComplete} minLength={minLength} required className="field pr-13" />
      <button
        type="button"
        onClick={() => setShow(!show)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-lg text-muted hover:text-ink"
      >
        {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </span>
  );
}

export function Submit({ children, pending: pendingText, className = "btn-primary" }: { children: React.ReactNode; pending: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`btn ${className}`}>
      {pending ? pendingText : children}
    </button>
  );
}

export function Notice({ state }: { state: FormState }) {
  return (
    <div aria-live="polite" className="empty:hidden">
      {state?.error && <p className="rounded-lg bg-danger-soft px-3.5 py-3 text-danger">{state.error}</p>}
      {state?.ok && <p className="rounded-lg bg-good-soft px-3.5 py-3 text-good">{state.ok}</p>}
    </div>
  );
}

export function CopyButton({ text, label, className = "btn-quiet" }: { text: string; label: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={`btn ${className}`}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <Check className="size-4.5" /> : <Copy className="size-4.5" />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
