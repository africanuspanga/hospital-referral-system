import { notFound } from "next/navigation";
import { Slip } from "@/components/slip";
import { SlipActions } from "@/components/slip-actions";
import { getSlip } from "@/lib/referrals";

// No patient or hospital name here: chat apps show this title in link previews.
export const metadata = { title: "Your referral", description: "Show this at reception." };

export default async function SlipPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = await getSlip(token);
  if (!r) notFound();
  return (
    <main className="mx-auto max-w-2xl px-4 py-6 sm:py-10 print:p-0">
      <div className="mb-5 print:hidden">
        <h1 className="text-2xl font-bold">Your referral</h1>
        <p className="mt-1 text-muted">Show this at reception when you arrive. Keep the link private.</p>
      </div>
      <Slip r={r} />
      <div className="mt-6">
        <SlipActions pdfUrl={`/slip/${token}/pdf`} fileName={`referral-${r.number}.pdf`} />
      </div>
    </main>
  );
}
