import { Download, Search, SlidersHorizontal } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { StatusTag } from "@/components/status";
import { findReferrals, readFilters, toQuery } from "@/lib/admin-filters";
import { requireStaff } from "@/lib/auth";
import { CLINIC_KEYS, CLINICS, STATUS_KEYS, STATUSES } from "@/lib/constants";
import { formatDateTime, formatPhone } from "@/lib/format";
import type { Referral } from "@/lib/types";

export const metadata = { title: "Referrals" };
const PER_PAGE = 40;

export default async function AdminReferrals({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const raw = await searchParams;
  const f = readFilters(raw);
  const page = Math.max(1, Math.floor(Number(raw.page)) || 1);
  const [list, all, ...counts] = await Promise.all([
    findReferrals(f).order("created_at", { ascending: false }).range((page - 1) * PER_PAGE, page * PER_PAGE - 1),
    findReferrals({ ...f, status: "" }, "id", true),
    ...STATUS_KEYS.map((status) => findReferrals({ ...f, status }, "id", true)),
  ]);
  // Asking for a page past the end is reported as an error; show it as an empty page.
  if (list.error && list.error.code !== "PGRST103") throw new Error(list.error.message);
  const rows = (list.data ?? []) as unknown as Referral[];
  const total = list.count ?? 0;
  const tabs = [{ key: "", label: "All", count: all.count ?? 0 }, ...STATUS_KEYS.map((k, i) => ({ key: k as string, label: STATUSES[k].label, count: counts[i].count ?? 0 }))];
  const filtered = f.q || f.clinic || f.from || f.to || f.status;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">Referrals</h1>
        <a href={`/admin/export${toQuery(f)}`} className="btn btn-quiet"><Download className="size-5" /> Export to Excel</a>
      </div>

      <Form action="/admin" className="mt-5 grid grid-cols-2 gap-2.5 lg:grid-cols-[minmax(0,1fr)_13rem_10.5rem_10.5rem_auto]" key={toQuery(f)}>
        {f.status && <input type="hidden" name="status" value={f.status} />}
        <input type="checkbox" id="more-filters" defaultChecked={Boolean(f.clinic || f.from || f.to)} className="peer sr-only lg:hidden" />
        <div className="relative col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={f.q} aria-label="Search by patient, phone, doctor, service or number" placeholder="Patient, phone, doctor or number" className="field pl-11" />
        </div>
        <select name="clinic" defaultValue={f.clinic} aria-label="Hospital" className="field col-span-2 hidden peer-checked:block lg:col-span-1 lg:block">
          <option value="">All hospitals</option>
          {CLINIC_KEYS.map((k) => <option key={k} value={k}>{CLINICS[k].name}</option>)}
        </select>
        <input type="date" name="from" defaultValue={f.from} aria-label="From date" className="field hidden peer-checked:block lg:block" />
        <input type="date" name="to" defaultValue={f.to} aria-label="To date" className="field hidden peer-checked:block lg:block" />
        <label htmlFor="more-filters" className="btn btn-quiet cursor-pointer peer-focus-visible:ring-3 peer-focus-visible:ring-action/30 lg:hidden">
          <SlidersHorizontal className="size-5" /> Filters
        </label>
        <button className="btn btn-primary lg:min-h-12">Search</button>
      </Form>

      <nav aria-label="Status" className="-mx-4 mt-5 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/admin${toQuery({ ...f, status: t.key })}`}
            aria-current={f.status === t.key ? "page" : undefined}
            className="flex min-h-11 items-center gap-1.5 border-b-3 border-transparent px-3 whitespace-nowrap text-muted transition-colors hover:text-ink aria-[current]:border-action aria-[current]:font-semibold aria-[current]:text-ink"
          >
            {t.label} <span className="text-sm tabular-nums">{t.count}</span>
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <div className="panel mt-5 p-6">
          <p className="text-lg font-semibold">{filtered ? "No referrals match" : "No referrals yet"}</p>
          {filtered ? (
            <Link href="/admin" className="btn btn-quiet mt-4">Clear search and filters</Link>
          ) : (
            <>
              <p className="mt-1 text-muted">Share the invitation link so doctors can sign up and start referring.</p>
              <Link href="/admin/settings" className="btn btn-primary mt-4">Get the invitation link</Link>
            </>
          )}
        </div>
      ) : (
        <>
          <ul className="panel mt-5 divide-y divide-line overflow-hidden lg:hidden">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/referrals/${r.id}`} className="block px-4 py-3.5">
                  <span className="flex items-start justify-between gap-3">
                    <span className={r.seen_at ? "font-medium" : "font-bold"}>
                      {!r.seen_at && <Unread />}
                      {r.patient_name}
                    </span>
                    <StatusTag status={r.status} />
                  </span>
                  <span className="mt-0.5 block">{r.service_name}</span>
                  <span className="mt-0.5 block text-sm text-muted">
                    <ClinicName clinic={r.clinic} /> · {r.doctor_name} · {formatDateTime(r.created_at)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="panel mt-5 hidden overflow-x-auto lg:block">
            <table className="w-full text-left">
              <thead className="text-sm text-muted">
                <tr className="border-b border-line">
                  {["No.", "Patient", "Service", "Referred by", "Received", "Status"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.id} className="relative align-top transition-colors hover:bg-ground">
                    <td className="px-4 py-3 font-stamp text-lg font-semibold tabular-nums">{r.number}</td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/referrals/${r.id}`} className={`after:absolute after:inset-0 ${r.seen_at ? "font-medium" : "font-bold"}`}>
                        {!r.seen_at && <Unread />}
                        {r.patient_name}
                      </Link>
                      <span className="block text-sm text-muted">{formatPhone(r.patient_phone)}</span>
                    </td>
                    <td className="px-4 py-3">
                      {r.service_name}
                      <span className="block text-sm text-muted"><ClinicName clinic={r.clinic} /></span>
                    </td>
                    <td className="px-4 py-3">
                      {r.doctor_name}
                      <span className="block text-sm text-muted">{r.doctor_workplace}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(r.created_at)}</td>
                    <td className="px-4 py-3"><StatusTag status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {(page > 1 || total > page * PER_PAGE) && (
        <div className="mt-5 flex items-center gap-2.5">
          {page > 1 && <Link href={`/admin${toQuery({ ...f, page: page - 1 })}`} className="btn btn-quiet">Newer</Link>}
          {total > page * PER_PAGE && <Link href={`/admin${toQuery({ ...f, page: page + 1 })}`} className="btn btn-quiet">Older</Link>}
          {total > 0 && <span className="text-muted">Page {page} of {Math.ceil(total / PER_PAGE)}</span>}
        </div>
      )}
    </>
  );
}

function Unread() {
  return <span className="mr-2 inline-block size-2.5 rounded-full bg-action align-middle"><span className="sr-only">Unread</span></span>;
}

function ClinicName({ clinic }: { clinic: Referral["clinic"] }) {
  return <span className="font-semibold" style={{ color: CLINICS[clinic].color }}>{CLINICS[clinic].short}</span>;
}
