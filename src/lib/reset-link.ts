import "server-only";
import { db } from "./supabase";

/** One-time link to set a password. The token is only spent when the form is submitted, so chat previews can't use it up. */
export async function resetLink(email: string, base: string) {
  const { data, error } = await db().auth.admin.generateLink({ type: "recovery", email });
  if (error) {
    console.error("Reset link failed:", error.message);
    return null;
  }
  return `${base}/reset?token=${data.properties.hashed_token}`;
}
