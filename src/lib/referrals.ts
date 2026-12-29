import "server-only";
import { SLIP_LINK_DAYS } from "./constants";
import { getProfile } from "./auth";
import { db } from "./supabase";
import type { Referral } from "./types";

/**
 * The slip behind a private link. Links stop working for the public after
 * SLIP_LINK_DAYS; the doctor who wrote it and staff can always open it.
 */
export async function getSlip(token: string): Promise<Referral | null> {
  if (!/^[\w-]{32,64}$/.test(token)) return null;
  const { data } = await db().from("referrals").select("*").eq("slip_token", token).maybeSingle();
  if (!data) return null;
  const r = data as Referral;
  if (Date.now() - Date.parse(r.created_at) < SLIP_LINK_DAYS * 86_400_000) return r;
  const me = await getProfile();
  return me && (me.role === "staff" || me.id === r.doctor_id) ? r : null;
}

export const isUuid = (s: string) => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);
