import "server-only";
import { randomUUID } from "node:crypto";
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { headers } from "next/headers";
import seed from "./demo-seed.json";
import type { Profile } from "./types";

// Stand-in for the database in the test version. It answers the same REST
// requests supabase-js sends, from one JSON file, so the rest of the app is unchanged.

type Row = Record<string, unknown>;
type State = Record<string, Row[]>;
const FILE = "demo/state.json";
const local = globalThis as unknown as { demoState?: State };
const onVercel = () => Boolean(process.env.VERCEL);

async function load(): Promise<{ state: State; etag?: string }> {
  if (!onVercel()) return { state: structuredClone(local.demoState ?? (seed as State)) };
  const file = await get(FILE, { access: "private", useCache: false });
  if (!file || file.statusCode !== 200) return { state: structuredClone(seed as State) };
  // Compressed reads return a weak tag (W/"…"), which the store refuses when saving.
  return { state: (await new Response(file.stream).json()) as State, etag: file.blob.etag.replace(/^W\//, "") };
}

async function save(state: State, etag?: string) {
  if (!onVercel()) {
    local.demoState = state;
    return;
  }
  await put(FILE, JSON.stringify(state), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    // With no file yet, this fails if someone else has just created it.
    ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
  });
}

/** One address opens as marketing, the other as a doctor. */
export async function demoProfile(): Promise<Profile> {
  const role = ((await headers()).get("host") ?? "").includes("marketing") ? "staff" : "doctor";
  const { state } = await load();
  return state.profiles.find((p) => p.role === role) as unknown as Profile;
}

function matches(row: Row, column: string, filter: string) {
  const dot = filter.indexOf(".");
  const op = filter.slice(0, dot);
  const want = filter.slice(dot + 1);
  const have = row[column];
  if (op === "eq") return String(have) === want;
  if (op === "is") return String(have ?? null) === want;
  if (op === "gte") return Date.parse(String(have)) >= Date.parse(want);
  if (op === "lte") return Date.parse(String(have)) <= Date.parse(want);
  if (op === "ilike") return String(have).toLowerCase().includes(want.slice(1, -1).replace(/\\(.)/g, "$1").toLowerCase());
  throw new Error(`Test version does not support the filter ${filter}`);
}

function rowsOf(state: State, table: string): Row[] {
  if (table === "referrals")
    return state.referrals.map((r) => ({
      ...r,
      search: [r.number, r.patient_name, r.patient_phone, r.doctor_name, r.service_name].join(" ").toLowerCase(),
    }));
  if (table === "doctor_stats")
    return state.profiles
      .filter((p) => p.role === "doctor")
      .map((p) => {
        const mine = state.referrals.filter((r) => r.doctor_id === p.id);
        return {
          ...p,
          referral_count: mine.length,
          arrived_count: mine.filter((r) => r.status === "arrived" || r.status === "completed").length,
          last_referral_at: mine.map((r) => String(r.created_at)).sort().at(-1) ?? null,
        };
      });
  return state[table] ?? [];
}

const RESERVED = new Set(["select", "order", "limit", "offset", "columns"]);
const conflict = (message: string) => Response.json({ code: "23505", message, details: null, hint: null }, { status: 409 });

export async function demoFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await answer(input, init);
    } catch (e) {
      // Someone else saved first: read the new state and apply this change again.
      const clash = e instanceof BlobPreconditionFailedError || (e instanceof Error && /already exists/i.test(e.message));
      if (!clash || attempt >= 5) throw e;
      await new Promise((r) => setTimeout(r, 80 * (attempt + 1)));
    }
  }
}

async function answer(input: RequestInfo | URL, init?: RequestInit) {
  const url = new URL(input instanceof Request ? input.url : input);
  const method = init?.method ?? "GET";
  const head = new Headers(init?.headers);
  const table = url.pathname.split("/").pop()!;
  const { state, etag } = await load();
  const filters = [...url.searchParams].filter(([k]) => !RESERVED.has(k));
  const fits = (r: Row) => filters.every(([k, v]) => matches(r, k, v));
  let rows: Row[];

  if (method === "POST") {
    const now = new Date().toISOString();
    const row: Row = { id: randomUUID(), created_at: now, ...(JSON.parse(String(init?.body)) as Row) };
    if (table === "services") {
      if (state.services.some((s) => s.name === row.name && s.clinic === row.clinic && s.department === row.department)) return conflict("exists");
      Object.assign(row, { category: "", detail: "", is_active: true });
    }
    if (table === "referrals") {
      Object.assign(row, { number: Math.max(...state.referrals.map((r) => Number(r.number))) + 1, status: "new", staff_notes: "", seen_at: null });
      state.status_events.push({ id: state.status_events.length + 1, referral_id: row.id, status: "new", created_at: now });
    }
    state[table].push(row);
    await save(state, etag);
    rows = [row];
  } else if (method === "PATCH") {
    const change = JSON.parse(String(init?.body)) as Row;
    rows = rowsOf(state, table).filter(fits);
    if (table === "profiles" && change.phone && state.profiles.some((p) => p.phone === change.phone && !rows.some((r) => r.id === p.id))) return conflict("exists");
    if (rows.length) {
      const ids = new Set(rows.map((r) => r.id));
      for (const r of state[table]) {
        if (!ids.has(r.id)) continue;
        if (table === "referrals" && change.status && change.status !== r.status)
          state.status_events.push({ id: state.status_events.length + 1, referral_id: r.id, status: change.status, created_at: new Date().toISOString() });
        Object.assign(r, change);
      }
      await save(state, etag);
    }
  } else if (method === "GET" || method === "HEAD") {
    rows = rowsOf(state, table).filter(fits);
    const order = (url.searchParams.get("order") ?? "").split(",").filter(Boolean).map((o) => o.split("."));
    // Services are already stored in display order.
    if (order.length && table !== "services")
      rows.sort((a, b) => {
        for (const [key, direction] of order) {
          const [x, y] = [a[key], b[key]] as (string | number)[];
          if (x !== y) return (x > y ? 1 : -1) * (direction === "desc" ? -1 : 1);
        }
        return 0;
      });
  } else throw new Error(`Test version does not support ${method}`);

  const total = rows.length;
  const from = Number(url.searchParams.get("offset") ?? 0);
  const limit = url.searchParams.get("limit");
  rows = rows.slice(from, limit ? from + Number(limit) : undefined);
  const columns = (url.searchParams.get("select") ?? "*").split(",");
  if (!columns.includes("*")) rows = rows.map((r) => Object.fromEntries(columns.map((c) => [c, r[c]])));
  const range = { "Content-Range": `${rows.length ? `${from}-${from + rows.length - 1}` : "*"}/${total}`, "Content-Type": "application/json" };
  if (method === "HEAD") return new Response(null, { headers: range });
  if (method !== "GET" && !head.get("Prefer")?.includes("return=representation")) return new Response(null, { status: 204 });
  if (head.get("Accept")?.includes("vnd.pgrst.object")) {
    if (rows.length !== 1) return Response.json({ code: "PGRST116", message: "Not one row", details: `The result contains ${rows.length} rows`, hint: null }, { status: 406 });
    return Response.json(rows[0]);
  }
  return new Response(JSON.stringify(rows), { headers: range });
}
