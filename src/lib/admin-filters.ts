import "server-only";
import { CLINICS, STATUSES } from "./constants";
import { db } from "./supabase";

type Raw = Record<string, string | string[] | undefined>;
export type Filters = { q: string; status: string; clinic: string; from: string; to: string };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim() : "");
const day = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : "");

export function readFilters(raw: Raw): Filters {
  const status = one(raw.status);
  const clinic = one(raw.clinic);
  return {
    q: one(raw.q).slice(0, 100),
    status: status in STATUSES ? status : "",
    clinic: clinic in CLINICS ? clinic : "",
    from: day(one(raw.from)),
    to: day(one(raw.to)),
  };
}

export function toQuery(f: Partial<Filters> & { page?: number }) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Referrals matching the filters. Pass "count" to get only how many there are. */
export function findReferrals(f: Filters, columns = "*", head = false) {
  let query = db().from("referrals").select(columns, { count: "exact", head });
  // Phone numbers are stored as +255712345678, so "0712 345" has to be looked up as "712345".
  const q = /^[\d\s+]+$/.test(f.q) ? f.q.replace(/\s/g, "").replace(/^0/, "") : f.q.toLowerCase();
  if (q) query = query.ilike("search", `%${q.replace(/[\\%_]/g, "\\$&")}%`);
  if (f.status) query = query.eq("status", f.status);
  if (f.clinic) query = query.eq("clinic", f.clinic);
  if (f.from) query = query.gte("created_at", `${f.from}T00:00:00+03:00`);
  if (f.to) query = query.lte("created_at", `${f.to}T23:59:59.999+03:00`);
  return query;
}
