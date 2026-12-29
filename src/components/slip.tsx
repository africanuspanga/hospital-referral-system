import { CLINICS, SOURCES } from "@/lib/constants";
import { formatDate, formatPhone } from "@/lib/format";
import type { Referral } from "@/lib/types";
import { Mark } from "./logo";

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-line py-2.5 last:border-b-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-medium break-words">{children}</dd>
    </div>
  );
}

export function Slip({ r, animate }: { r: Referral; animate?: boolean }) {
  const c = CLINICS[r.clinic];
  return (
    <article className={`slip mr-2 mb-2 print:m-0 ${animate ? "slip-in" : ""}`} aria-label={`Referral ${r.number}`}>
      <div className="slip-sheet">
        <div className="slip-tear" aria-hidden="true" />
        <header className="flex items-start justify-between gap-4 px-5 pt-3 pb-4 sm:px-7">
          <div className="flex items-center gap-3">
            <Mark className="size-10 shrink-0" />
            <div>
              <h2 className="text-lg leading-tight font-bold">Referral form</h2>
              <p className="text-sm text-muted">{formatDate(r.referral_date)}</p>
            </div>
          </div>
          <p className="font-stamp text-3xl leading-none font-semibold tabular-nums">{r.number}</p>
        </header>

        <div className="border-y border-line bg-ground px-5 py-4 sm:px-7">
          <p className="text-sm text-muted">Referred for</p>
          <p className="text-xl leading-snug font-bold">{r.service_name}</p>
          <p className="text-muted">{r.service_department}</p>
          <div className="mt-3 border-l-4 pl-3" style={{ borderColor: c.color }}>
            <p className="font-semibold">{c.name}</p>
            <p className="text-sm">{c.address}</p>
            <p className="text-sm">{c.phone}</p>
          </div>
        </div>

        <div className="grid gap-x-8 px-5 py-2 sm:grid-cols-2 sm:px-7 print:grid-cols-2">
          <dl>
            <Line label="Patient">{r.patient_name}</Line>
            <Line label="Patient phone">{formatPhone(r.patient_phone)}</Line>
            <Line label="Gender">{r.patient_gender === "male" ? "Male" : "Female"}</Line>
            {r.patient_address && <Line label="Address">{r.patient_address}</Line>}
          </dl>
          <dl className="border-t border-line sm:border-t-0 print:border-t-0">
            <Line label="Referred by">{r.doctor_name}</Line>
            <Line label="Referrer phone">{formatPhone(r.doctor_phone)}</Line>
            <Line label="Referral from">
              {SOURCES[r.doctor_source_type]}
              {r.doctor_workplace && `, ${r.doctor_workplace}`}
            </Line>
            {r.doctor_specialty && <Line label="Specialty">{r.doctor_specialty}</Line>}
          </dl>
        </div>

        <div className="border-t border-line px-5 py-4 sm:px-7">
          <p className="text-sm text-muted">Area of concern</p>
          <p className="mt-1 break-words whitespace-pre-wrap">{r.concern}</p>
        </div>
      </div>
    </article>
  );
}
