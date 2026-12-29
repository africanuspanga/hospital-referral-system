import Link from "next/link";
import { ReferralForm } from "@/components/doctor-forms";
import { requireDoctor } from "@/lib/auth";
import { formatPhone, today } from "@/lib/format";
import { db } from "@/lib/supabase";
import type { PickerService } from "@/lib/types";

export const metadata = { title: "New referral" };

export default async function NewReferral() {
  const me = await requireDoctor();
  const { data, error } = await db()
    .from("services")
    .select("id, department, category, name, detail")
    .eq("is_active", true)
    .order("sort_order")
    .order("name");
  if (error) throw new Error(error.message);
  return (
    <>
      <h1 className="text-2xl font-bold sm:text-3xl">New referral</h1>
      <p className="mt-1 mb-5 text-muted">
        From {me.full_name}, {formatPhone(me.phone)}.{" "}
        <Link href="/account" className="font-semibold text-action underline-offset-4 hover:underline">Change my details</Link>
      </p>
      <ReferralForm services={data as PickerService[]} today={today()} />
    </>
  );
}
