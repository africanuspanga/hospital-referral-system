"use client";

import { ChevronDown, ChevronRight, Search, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { PickerService } from "@/lib/types";

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "");

/** One list of every service at all three hospitals. The doctor picks a service; the hospital follows from it. */
export function ServicePicker({ services }: { services: PickerService[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState<PickerService | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const index = useMemo(
    () => services.map((s) => ({ s, name: fold(s.name), text: fold(`${s.name} ${s.category} ${s.department} ${s.detail}`) })),
    [services],
  );
  const departments = useMemo(() => {
    const map = new Map<string, PickerService[]>();
    for (const s of services) map.set(s.department, [...(map.get(s.department) ?? []), s]);
    return [...map];
  }, [services]);

  const words = fold(query).split(/\s+/).filter(Boolean);
  const results = words.length
    ? index
        .filter((i) => words.every((w) => i.text.includes(w)))
        .sort((a, b) => Number(words.every((w) => b.name.includes(w))) - Number(words.every((w) => a.name.includes(w))))
        .map((i) => i.s)
    : null;

  function choose(s: PickerService) {
    setPicked(s);
    dialog.current?.close();
  }

  const option = (s: PickerService, showDepartment: boolean) => (
    <li key={s.id}>
      <button
        type="button"
        onClick={() => choose(s)}
        aria-pressed={picked?.id === s.id}
        className="block w-full rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-ground aria-pressed:bg-action-soft"
      >
        <span className="block font-medium">{s.name}</span>
        <span className="block text-sm text-muted">{[showDepartment && s.department, s.category].filter(Boolean).join(" / ")}</span>
      </button>
    </li>
  );

  return (
    <div>
      <input type="hidden" name="service_id" value={picked?.id ?? ""} />
      <span className="mb-1.5 block text-[0.95rem] font-semibold" id="service-label">Service needed</span>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-labelledby="service-label service-value"
        aria-haspopup="dialog"
        className="field flex items-center justify-between gap-3 text-left"
      >
        <span id="service-value">
          {picked ? (
            <>
              <span className="block font-semibold">{picked.name}</span>
              <span className="block text-sm text-muted">{picked.department}</span>
            </>
          ) : (
            <span className="text-muted">Search or choose a service</span>
          )}
        </span>
        <ChevronDown className="size-5 shrink-0 text-muted" />
      </button>

      <dialog
        ref={dialog}
        aria-label="Choose a service"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-0 h-dvh max-h-none w-full max-w-none bg-white text-ink sm:m-auto sm:h-[min(42rem,88dvh)] sm:max-w-xl sm:rounded-xl"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-2 border-b border-line p-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" />
              <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                aria-label="Search services"
                placeholder="Try cataract, IVF, braces or ECG"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (results?.length === 1) choose(results[0]);
                  }
                }}
                className="field pl-11"
              />
            </div>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-ground hover:text-ink">
              <X className="size-5.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain p-2">
            <p className="sr-only" aria-live="polite">{results ? `${results.length} services found` : ""}</p>
            {results ? (
              results.length ? (
                <ul>{results.map((s) => option(s, true))}</ul>
              ) : (
                <p className="p-3 text-muted">Nothing matches “{query}”. Try a shorter word, or clear the search and open a department.</p>
              )
            ) : (
              <ul>
                {departments.map(([name, list]) => (
                  <li key={name}>
                    <button
                      type="button"
                      aria-expanded={open === name}
                      onClick={() => setOpen(open === name ? null : name)}
                      className="flex min-h-13 w-full items-center gap-3 rounded-lg px-3 text-left hover:bg-ground"
                    >
                      <ChevronRight className={`size-5 shrink-0 text-muted transition-transform ${open === name ? "rotate-90" : ""}`} />
                      <span className="flex-1 font-semibold">{name}</span>
                      <span className="text-sm text-muted">{list.length}</span>
                    </button>
                    {open === name && <ul className="mb-2 ml-5 border-l border-line pl-3">{list.map((s) => option(s, false))}</ul>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}
