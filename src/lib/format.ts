import { isDemo } from "./demo-mode";

const TZ = "Africa/Dar_es_Salaam";

/** "0712 345 678", "712345678" or "+255 712 345 678" → "+255712345678". Null when it can't be a phone number. */
export function normalizePhone(input: string): string | null {
  let s = input.trim().replace(/[\s().-]/g, "");
  if (s.startsWith("00")) s = "+" + s.slice(2);
  if (!/^\+?\d+$/.test(s)) return null;
  if (!s.startsWith("+")) {
    if (/^0\d{9}$/.test(s)) s = "+255" + s.slice(1);
    else if (/^[67]\d{8}$/.test(s)) s = "+255" + s;
    else if (/^255\d{9}$/.test(s)) s = "+" + s;
    else return null;
  }
  if (s.startsWith("+2550")) s = "+255" + s.slice(5);
  if (s.startsWith("+255") && s.length !== 13) return null;
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}

export function formatPhone(p: string) {
  const m = /^\+255(\d{3})(\d{3})(\d{3})$/.exec(p);
  return m ? `+255 ${m[1]} ${m[2]} ${m[3]}` : p;
}

/** Today in Dar es Salaam as YYYY-MM-DD. */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());

export const formatDate = (d: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: d.length === 10 ? "UTC" : TZ }).format(new Date(d));

export const formatDateTime = (d: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(d));

/** In the test version the number is left out, so the tester picks who receives the message. */
export const waLink = (phone: string, text: string) => `https://wa.me/${isDemo() ? "" : phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

export const telLink = (phone: string) => (isDemo() ? "#sample-number" : `tel:${phone}`);
