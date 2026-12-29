import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { demoProfile } from "./demo";
import { isDemo } from "./demo-mode";
import { authClient, db } from "./supabase";
import type { Profile } from "./types";

/** The signed-in person, or null. Blocked accounts count as signed out. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  if (isDemo()) return demoProfile();
  const supabase = await authClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile, error } = await db().from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  if (error) throw new Error(error.message);
  return profile?.is_active ? (profile as Profile) : null;
});

export async function requireDoctor() {
  const p = await getProfile();
  if (!p) redirect("/login");
  if (p.role !== "doctor") redirect("/admin");
  return p;
}

export async function requireStaff() {
  const p = await getProfile();
  if (!p) redirect("/login");
  if (p.role !== "staff") redirect("/");
  return p;
}
