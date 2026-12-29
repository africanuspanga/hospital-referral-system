import "server-only";
import { Resend } from "resend";

export const emailReady = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function sendEmail(to: string[], subject: string, lines: string[], button: { label: string; url: string }) {
  if (!emailReady() || to.length === 0) return;
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.EMAIL_FROM!,
    to,
    subject,
    text: [...lines, "", `${button.label}: ${button.url}`].join("\n"),
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1b2550">${lines
      .map((l) => `<p style="margin:0 0 8px">${esc(l)}</p>`)
      .join("")}<p style="margin:20px 0"><a href="${esc(button.url)}" style="background:#243066;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">${esc(button.label)}</a></p></div>`,
  });
  if (error) console.error("Email not sent:", error.message);
}
