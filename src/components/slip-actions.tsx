"use client";

import { Download, MessageCircle, Printer, Share2 } from "lucide-react";
import { useState } from "react";

/** Print, download or send a slip. `sendUrl` opens WhatsApp to the patient; leave it out on the patient's own page. */
export function SlipActions({ pdfUrl, fileName, sendUrl }: { pdfUrl: string; fileName: string; sendUrl?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function share() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(pdfUrl);
      if (!res.ok) throw new Error();
      const file = new File([await res.blob()], fileName, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: fileName });
      else setError("This browser can’t share files. Download the PDF instead.");
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setError("The PDF could not be shared. Download it and send it from your files.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="print:hidden">
      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
        {sendUrl && (
          <a href={sendUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary col-span-2">
            <MessageCircle className="size-5" /> Send to patient on WhatsApp
          </a>
        )}
        <a href={`${pdfUrl}?download=1`} className="btn btn-quiet px-3 whitespace-nowrap">
          <Download className="size-5" /> Download PDF
        </a>
        <button type="button" onClick={() => window.print()} className="btn btn-quiet">
          <Printer className="size-5" /> Print
        </button>
        <button type="button" onClick={share} disabled={busy} className="btn btn-quiet col-span-2 sm:hidden">
          <Share2 className="size-5" /> {busy ? "Preparing PDF…" : "Share PDF another way"}
        </button>
      </div>
      {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
    </div>
  );
}
