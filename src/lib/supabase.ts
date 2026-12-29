import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { demoFetch } from "./demo";
import { isDemo } from "./demo-mode";

const url = process.env.SUPABASE_URL ?? "";
const anon = process.env.SUPABASE_ANON_KEY ?? "";

/** Login sessions only. Data is never read with the user's token. */
export async function authClient() {
  const store = await cookies();
  return createServerClient(url, anon, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called while rendering a page: the proxy refreshes the cookie instead.
        }
      },
    },
  });
}

/**
 * Full access to the "referrals" schema. The database does no per-user checks
 * for this client, so call requireDoctor() or requireStaff() first and filter
 * by doctor_id wherever a doctor is asking.
 */
export function db() {
  if (isDemo())
    return createClient("https://demo.invalid", "demo", {
      db: { schema: "referrals" },
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: demoFetch },
    });
  return createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", {
    db: { schema: "referrals" },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
