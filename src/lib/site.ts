import "server-only";
import { headers } from "next/headers";

/** Address used in links people receive. Fixed in production so a forged Host header can't change it. */
export async function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL)
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `http://${(await headers()).get("host") ?? "localhost:3000"}`;
}
