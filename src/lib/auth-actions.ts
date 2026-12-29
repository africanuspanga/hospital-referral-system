"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { getProfile } from "./auth";
import { isDemo } from "./demo-mode";
import { sendEmail } from "./email";
import { normalizePhone } from "./format";
import { resetLink } from "./reset-link";
import { siteUrl } from "./site";
import { authClient, db } from "./supabase";
import { SOURCES } from "./constants";
import type { FormState } from "./types";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 200;

/** Finds the account behind an email address or phone number. */
async function findProfile(login: string) {
  const email = login.includes("@") ? login.toLowerCase() : null;
  const phone = email ? null : normalizePhone(login);
  if (!email && !phone) return null;
  const { data } = await db()
    .from("profiles")
    .select("id, email, role, is_active, full_name")
    .eq(email ? "email" : "phone", (email ?? phone)!)
    .maybeSingle();
  return data;
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  if (isDemo()) redirect("/");
  const login = str(form, "login");
  const password = String(form.get("password") ?? "");
  const wrong = { error: "That login and password don’t match. Check both and try again.", values: { login } };
  if (!login || !password) return { error: "Enter your email or phone number, and your password.", values: { login } };

  const profile = await findProfile(login);
  if (!profile) return wrong;
  const supabase = await authClient();
  const { error } = await supabase.auth.signInWithPassword({ email: profile.email, password });
  if (error) {
    if (error.status === 429) return { error: "Too many tries. Wait a few minutes, then try again.", values: { login } };
    return wrong;
  }
  if (!profile.is_active) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "This account is blocked. Contact the hospital’s marketing team.", values: { login } };
  }
  redirect(profile.role === "staff" ? "/admin" : "/");
}

export async function signOut() {
  if (isDemo()) redirect("/login");
  const supabase = await authClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const values = Object.fromEntries(
    ["full_name", "phone", "email", "source_type", "workplace", "specialty"].map((k) => [k, str(form, k)]),
  );
  const password = String(form.get("password") ?? "");
  const fail = (error: string) => ({ error, values });

  const { data: settings } = await db().from("settings").select("invite_code").single();
  if (!settings || settings.invite_code !== str(form, "code"))
    return fail("This invitation link no longer works. Ask the hospital for a new one.");

  const phone = normalizePhone(values.phone);
  const email = values.email.toLowerCase();
  if (values.full_name.length < 2 || values.full_name.length > 120) return fail("Enter your full name.");
  if (!phone) return fail("Check the phone number. Example: 0712 345 678.");
  if (!isEmail(email)) return fail("Check the email address.");
  if (password.length < 8) return fail("Use a password with at least 8 characters.");
  if (values.workplace.length > 200 || values.specialty.length > 120) return fail("Workplace or specialty is too long.");

  if (isDemo()) return { ok: "Your details are fine. In the real system your account would be ready now. This test version doesn’t create accounts.", values };

  const { data: taken } = await db().from("profiles").select("id").eq("phone", phone).maybeSingle();
  if (taken) return fail("An account with this phone number already exists. Sign in instead.");

  const admin = db();
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { app: "rufaa" },
  });
  if (error || !created.user) {
    if (error?.code === "email_exists") return fail("An account with this email already exists. Sign in instead.");
    if (error?.code === "weak_password") return fail("That password is too easy to guess. Choose a longer one.");
    console.error("Sign-up failed:", error?.message);
    return fail("The account could not be created. Try again in a minute.");
  }
  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    role: "doctor",
    full_name: values.full_name,
    email,
    phone,
    source_type: values.source_type in SOURCES ? values.source_type : "doctor",
    workplace: values.workplace,
    specialty: values.specialty,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    console.error("Profile not saved:", profileError.message);
    return fail("The account could not be created. Try again in a minute.");
  }
  const supabase = await authClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  redirect(signInError ? "/login" : "/");
}

export async function requestReset(_: FormState, form: FormData): Promise<FormState> {
  const login = str(form, "login");
  if (!login) return { error: "Enter your email or phone number." };
  const base = await siteUrl();
  // Runs after the reply, so the answer is the same whether or not the account exists.
  after(async () => {
    const profile = await findProfile(login);
    if (!profile?.is_active) return;
    const link = await resetLink(profile.email, base);
    if (link)
      await sendEmail([profile.email], "Set a new Referral System password", ["Use this link to set a new password. It works once and expires after an hour."], {
        label: "Set a new password",
        url: link,
      });
  });
  return { ok: "If that account exists, we’ve emailed a link to set a new password." };
}

export async function setPassword(_: FormState, form: FormData): Promise<FormState> {
  if (isDemo()) return { ok: "Passwords are not used in this test version." };
  const token_hash = str(form, "token");
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "Use a password with at least 8 characters." };
  const supabase = await authClient();
  const { data, error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash });
  if (error || !data.user) return { error: "This link has expired or was already used. Ask for a new one." };
  const { error: updateError } = await supabase.auth.updateUser({ password });
  if (updateError && updateError.code !== "same_password") {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "That password was not accepted. Ask for a new link and choose a longer one." };
  }
  const profile = await getProfile();
  redirect(profile ? (profile.role === "staff" ? "/admin" : "/") : "/login");
}
