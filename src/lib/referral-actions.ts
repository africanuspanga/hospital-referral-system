"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { requireDoctor } from "./auth";
import { CLINICS, SOURCES } from "./constants";
import { sendEmail } from "./email";
import { normalizePhone, today } from "./format";
import { siteUrl } from "./site";
import { db } from "./supabase";
import type { FormState } from "./types";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const UUID = /^[0-9a-f-]{36}$/i;

export async function createReferral(_: FormState, form: FormData): Promise<FormState> {
  const doctor = await requireDoctor();
  const f = {
    patient_name: str(form, "patient_name"),
    patient_phone: str(form, "patient_phone"),
    patient_gender: str(form, "patient_gender"),
    patient_address: str(form, "patient_address"),
    referral_date: str(form, "referral_date"),
    concern: str(form, "concern"),
    service_id: str(form, "service_id"),
  };
  const phone = normalizePhone(f.patient_phone);
  if (f.patient_name.length < 2 || f.patient_name.length > 120) return { error: "Enter the patient’s full name." };
  if (!phone) return { error: "Check the patient’s phone number. Example: 0712 345 678." };
  if (f.patient_gender !== "male" && f.patient_gender !== "female") return { error: "Choose the patient’s gender." };
  if (f.patient_address.length > 200) return { error: "The address is too long." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.referral_date) || Number.isNaN(Date.parse(f.referral_date)) || f.referral_date > today())
    return { error: "Check the date. It can’t be in the future." };
  if (!UUID.test(f.service_id)) return { error: "Choose the service the patient needs." };
  if (f.concern.length < 2) return { error: "Write the area of concern." };
  if (f.concern.length > 2000) return { error: "The area of concern is too long. Keep it under 2,000 characters." };

  const { data: service } = await db().from("services").select("*").eq("id", f.service_id).eq("is_active", true).maybeSingle();
  if (!service) return { error: "That service is no longer offered. Choose another one." };

  const { data: saved, error } = await db()
    .from("referrals")
    .insert({
      ...f,
      patient_phone: phone,
      slip_token: randomBytes(24).toString("base64url"),
      doctor_id: doctor.id,
      doctor_name: doctor.full_name,
      doctor_phone: doctor.phone,
      doctor_source_type: doctor.source_type,
      doctor_workplace: doctor.workplace,
      doctor_specialty: doctor.specialty,
      service_name: service.name,
      service_department: service.department,
      clinic: service.clinic,
    })
    .select("id, number")
    .single();
  if (error || !saved) {
    console.error("Referral not saved:", error?.message);
    return { error: "The referral was not saved. Check your connection and send it again." };
  }

  const base = await siteUrl();
  after(async () => {
    const { data: settings } = await db().from("settings").select("alert_emails").single();
    // No patient details in the email: staff open the referral to see them.
    await sendEmail(
      settings?.alert_emails ?? [],
      `New referral ${saved.number}: ${service.name}`,
      [`${doctor.full_name} referred a patient to ${CLINICS[service.clinic as keyof typeof CLINICS].name}.`, `Service: ${service.name}`],
      { label: "Open referral", url: `${base}/admin/referrals/${saved.id}` },
    );
  });
  redirect(`/referrals/${saved.id}?sent=1`);
}

export async function updateAccount(_: FormState, form: FormData): Promise<FormState> {
  const doctor = await requireDoctor();
  const full_name = str(form, "full_name");
  const phone = normalizePhone(str(form, "phone"));
  const source_type = str(form, "source_type");
  const workplace = str(form, "workplace");
  const specialty = str(form, "specialty");
  if (full_name.length < 2 || full_name.length > 120) return { error: "Enter your full name." };
  if (!phone) return { error: "Check the phone number. Example: 0712 345 678." };
  if (!(source_type in SOURCES)) return { error: "Choose who you refer as." };
  if (workplace.length > 200 || specialty.length > 120) return { error: "Workplace or specialty is too long." };
  const { error } = await db().from("profiles").update({ full_name, phone, source_type, workplace, specialty }).eq("id", doctor.id);
  if (error) return { error: error.code === "23505" ? "Another account already uses this phone number." : "Your changes were not saved. Try again." };
  revalidatePath("/", "layout");
  return { ok: "Saved. New referrals will use these details." };
}
