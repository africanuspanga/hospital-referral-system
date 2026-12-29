// Creates the first marketing team login and prints a one-time link to set its password.
//   node --env-file=.env.local scripts/create-staff.mjs "Full Name" email@example.com +255712345678 https://site-address
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const [name, emailArg, phone, site = "http://localhost:3000"] = process.argv.slice(2);
if (!name || !emailArg?.includes("@") || !/^\+\d{8,15}$/.test(phone ?? "")) {
  console.error('Usage: node --env-file=.env.local scripts/create-staff.mjs "Full Name" email +255712345678 [site address]');
  process.exit(1);
}
const email = emailArg.toLowerCase();
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { db: { schema: "referrals" }, auth: { persistSession: false } });

const { data, error } = await db.auth.admin.createUser({ email, password: randomBytes(24).toString("base64url"), email_confirm: true, app_metadata: { app: "rufaa" } });
if (error) throw new Error(`Login not created: ${error.message}`);
const { error: profileError } = await db.from("profiles").insert({ id: data.user.id, role: "staff", full_name: name, email, phone });
if (profileError) {
  await db.auth.admin.deleteUser(data.user.id);
  throw new Error(`Profile not saved: ${profileError.message}`);
}
const { data: link, error: linkError } = await db.auth.admin.generateLink({ type: "recovery", email });
if (linkError) throw new Error(linkError.message);
console.log(`Created. Set the password within one hour:\n${site.replace(/\/$/, "")}/reset?token=${link.properties.hashed_token}`);
