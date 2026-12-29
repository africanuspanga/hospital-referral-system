import { findReferrals, readFilters } from "@/lib/admin-filters";
import { getProfile } from "@/lib/auth";
import { CLINICS, SOURCES, STATUSES } from "@/lib/constants";
import { today } from "@/lib/format";
import type { Referral } from "@/lib/types";

const HEADERS = ["Number", "Received", "Referral date", "Status", "Hospital", "Department", "Service", "Patient", "Patient phone", "Gender", "Patient address", "Area of concern", "Referred by", "Referrer phone", "Referral from", "Workplace", "Specialty", "Team notes"];

/** Quotes a value, and stops Excel running text that starts like a formula. */
function cell(v: string | number) {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const me = await getProfile();
  if (me?.role !== "staff") return new Response("Sign in as staff to export.", { status: 403 });
  const f = readFilters(Object.fromEntries(new URL(request.url).searchParams));
  const lines = [HEADERS.map(cell).join(",")];
  const STEP = 500;
  for (let at = 0; ; at += STEP) {
    const { data, error } = await findReferrals(f).order("number", { ascending: false }).range(at, at + STEP - 1);
    if (error && error.code !== "PGRST103") return new Response("The export failed. Try again.", { status: 500 });
    const rows = (data ?? []) as unknown as Referral[];
    for (const r of rows)
      lines.push(
        [
          r.number,
          new Date(r.created_at).toLocaleString("sv-SE", { timeZone: "Africa/Dar_es_Salaam" }).slice(0, 16),
          r.referral_date, STATUSES[r.status].label, CLINICS[r.clinic].name, r.service_department, r.service_name,
          r.patient_name, r.patient_phone, r.patient_gender, r.patient_address, r.concern,
          r.doctor_name, r.doctor_phone, SOURCES[r.doctor_source_type], r.doctor_workplace, r.doctor_specialty, r.staff_notes,
        ].map(cell).join(","),
      );
    if (rows.length < STEP) break;
  }
  // The leading byte-order mark makes Excel read accents correctly.
  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="referrals-${today()}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
