import { getSlip } from "@/lib/referrals";
import { renderSlip } from "@/lib/slip-pdf";

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const r = await getSlip((await params).token);
  if (!r) return new Response("This link has expired or is wrong.", { status: 404 });
  const pdf = await renderSlip(r);
  const how = new URL(request.url).searchParams.has("download") ? "attachment" : "inline";
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${how}; filename="referral-${r.number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
