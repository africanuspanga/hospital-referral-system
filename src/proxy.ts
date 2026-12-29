import { createServerClient } from "@supabase/ssr";
import { isDemo } from "@/lib/demo-mode";
import { type NextRequest, NextResponse } from "next/server";

/** Keeps the login cookie fresh. Pages and actions do the actual access checks. */
export async function proxy(request: NextRequest) {
  if (isDemo()) return NextResponse.next();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.SUPABASE_URL ?? "", process.env.SUPABASE_ANON_KEY ?? "", {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: ["/((?!_next/|slip/|icon|apple-icon|manifest|favicon).*)"],
};
