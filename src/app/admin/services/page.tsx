import { ServiceForm } from "@/components/admin-forms";
import { Submit } from "@/components/ui";
import { setServiceActive } from "@/lib/admin-actions";
import { requireStaff } from "@/lib/auth";
import { CLINICS } from "@/lib/constants";
import { db } from "@/lib/supabase";
import type { Service } from "@/lib/types";

export const metadata = { title: "Services" };

export default async function Services() {
  await requireStaff();
  const { data, error } = await db().from("services").select("*").order("sort_order").order("name");
  if (error) throw new Error(error.message);
  const groups = new Map<string, Service[]>();
  for (const s of data as Service[]) {
    const k = `${s.clinic}|${s.department}`;
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  const departments = [...new Set((data as Service[]).map((s) => s.department))];
  return (
    <>
      <h1 className="text-2xl font-bold sm:text-3xl">Services</h1>
      <p className="mt-1 text-muted">Doctors pick from this list. Each service belongs to a hospital, which decides where the referral goes.</p>
      <div className="mt-5 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="panel divide-y divide-line">
          {[...groups].map(([k, list]) => {
            const c = CLINICS[list[0].clinic];
            return (
              <details key={k} className="group">
                <summary className="flex min-h-15 items-center justify-between gap-3 px-4 py-2 sm:px-5">
                  <span>
                    <span className="block font-semibold">{list[0].department}</span>
                    <span className="block text-sm font-medium" style={{ color: c.color }}>{c.name}</span>
                  </span>
                  <span className="text-sm text-muted">{list.filter((s) => s.is_active).length} shown</span>
                </summary>
                <ul className="divide-y divide-line border-t border-line bg-ground/60">
                  {list.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                      <span className={s.is_active ? "" : "text-muted line-through"}>
                        {s.name}
                        {s.category && <span className="block text-sm text-muted">{s.category}</span>}
                      </span>
                      <form action={setServiceActive}>
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="active" value={String(!s.is_active)} />
                        <Submit pending="Saving…" className="btn-quiet">{s.is_active ? "Hide" : "Show"}<span className="sr-only"> {s.name}</span></Submit>
                      </form>
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
        </div>
        <section className="panel p-5">
          <h2 className="mb-4 text-lg font-bold">Add a service</h2>
          <ServiceForm departments={departments} />
        </section>
      </div>
    </>
  );
}
