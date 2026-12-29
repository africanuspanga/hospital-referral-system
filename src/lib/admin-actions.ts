"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireStaff } from "./auth";
import { CLINICS, STATUSES } from "./constants";
import { isDemo } from "./demo-mode";
import { normalizePhone } from "./format";
import { resetLink } from "./reset-link";
import { siteUrl } from "./site";
import { db } from "./supabase";
import type { FormState } from "./types";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 200;

export async function updateReferral(_: FormState, form: FormData): Promise<FormState> {
  await requireStaff();
  const status = str(form, "status");
  const staff_notes = str(form, "staff_notes");
  if (!(status in STATUSES)) return { error: "Choose a status." };
  if (staff_notes.length > 4000) return { error: "The notes are too long." };
  const { error } = await db().from("referrals").update({ status, staff_notes }).eq("id", str(form, "id"));
  if (error) return { error: "Your changes were not saved. Try again." };
  revalidatePath("/admin", "layout");
  return { ok: "Saved." };
}

export async function setDoctorActive(form: FormData) {
  await requireStaff();
  const { error } = await db()
    .from("profiles")
    .update({ is_active: str(form, "active") === "true" })
    .eq("id", str(form, "id"))
    .eq("role", "doctor");
  if (error) throw new Error(error.message);
  revalidatePath("/admin/doctors");
}

export async function makeResetLink(_: FormState, form: FormData): Promise<FormState> {
  await requireStaff();
  if (isDemo()) return { error: "Password links are switched off in this test version." };
  const { data } = await db().from("profiles").select("email").eq("id", str(form, "id")).maybeSingle();
  const link = data && (await resetLink(data.email, await siteUrl()));
  return link ? { link } : { error: "The link could not be made. Try again." };
}

export async function replaceInvite() {
  await requireStaff();
  const { error } = await db().from("settings").update({ invite_code: randomBytes(9).toString("hex") }).eq("id", true);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/settings");
}

export async function saveAlerts(_: FormState, form: FormData): Promise<FormState> {
  await requireStaff();
  const alert_emails = [...new Set(str(form, "alert_emails").toLowerCase().split(/[\s,;]+/).filter(Boolean))];
  const bad = alert_emails.find((e) => !isEmail(e));
  if (bad) return { error: `Check this address: ${bad}` };
  if (alert_emails.length > 10) return { error: "Use 10 addresses or fewer." };
  const whatsapp_number = normalizePhone(str(form, "whatsapp_number"));
  if (!whatsapp_number) return { error: "Check the WhatsApp number. Example: 0725 829 595." };
  const { error } = await db().from("settings").update({ alert_emails, whatsapp_number }).eq("id", true);
  if (error) return { error: "Your changes were not saved. Try again." };
  revalidatePath("/admin/settings");
  return { ok: "Saved." };
}

export async function addStaff(_: FormState, form: FormData): Promise<FormState> {
  await requireStaff();
  const values = { full_name: str(form, "full_name"), email: str(form, "email").toLowerCase(), phone: str(form, "phone") };
  const phone = normalizePhone(values.phone);
  if (values.full_name.length < 2) return { error: "Enter their full name.", values };
  if (!isEmail(values.email)) return { error: "Check the email address.", values };
  if (!phone) return { error: "Check the phone number. Example: 0712 345 678.", values };
  if (isDemo()) return { ok: "Those details are fine. This test version doesn’t create logins." };
  const admin = db();
  const { data, error } = await admin.auth.admin.createUser({
    email: values.email,
    password: randomBytes(24).toString("base64url"),
    email_confirm: true,
    app_metadata: { app: "rufaa" },
  });
  if (error || !data.user)
    return { error: error?.code === "email_exists" ? "An account with this email already exists." : "The account could not be created. Try again.", values };
  const { error: profileError } = await admin.from("profiles").insert({ id: data.user.id, role: "staff", full_name: values.full_name, email: values.email, phone });
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: profileError.code === "23505" ? "Another account already uses this phone number." : "The account could not be created. Try again.", values };
  }
  revalidatePath("/admin/settings");
  const link = await resetLink(values.email, await siteUrl());
  return link ? { ok: `${values.full_name} was added.`, link } : { ok: `${values.full_name} was added. Make a password link for them below.` };
}

export async function removeStaff(form: FormData) {
  const me = await requireStaff();
  if (isDemo()) return;
  const id = str(form, "id");
  if (id === me.id) return;
  const { data } = await db().from("profiles").select("role").eq("id", id).maybeSingle();
  if (data?.role !== "staff") return;
  const { error } = await db().auth.admin.deleteUser(id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/settings");
}

export async function setServiceActive(form: FormData) {
  await requireStaff();
  const { error } = await db().from("services").update({ is_active: str(form, "active") === "true" }).eq("id", str(form, "id"));
  if (error) throw new Error(error.message);
  revalidatePath("/admin/services");
}

export async function addService(_: FormState, form: FormData): Promise<FormState> {
  await requireStaff();
  const values = { name: str(form, "name"), department: str(form, "department"), clinic: str(form, "clinic") };
  if (values.name.length < 2 || values.name.length > 200) return { error: "Enter the service name.", values };
  if (!(values.clinic in CLINICS)) return { error: "Choose the hospital.", values };
  if (values.department.length < 2 || values.department.length > 80) return { error: "Enter the department.", values };
  const { error } = await db().from("services").insert({ ...values, sort_order: 10000 });
  if (error) return { error: error.code === "23505" ? "That service is already in the list." : "The service was not added. Try again.", values };
  revalidatePath("/admin/services");
  return { ok: `${values.name} was added.` };
}
