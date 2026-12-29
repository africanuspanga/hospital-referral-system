import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Zilla_Slab } from "next/font/google";
import { isDemo } from "@/lib/demo-mode";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin", "latin-ext"] });
const zilla = Zilla_Slab({ variable: "--font-zilla", subsets: ["latin"], weight: ["600"] });

export const metadata: Metadata = {
  title: { default: "Referral System", template: "%s | Referral System" },
  description: "Refer patients to International Eye Hospital, Hope IVF International and International Medical Center.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${zilla.variable} antialiased`}>
      <body className="min-h-dvh">
        {isDemo() && (
          <p className="bg-notice px-4 py-2 text-center text-sm font-medium print:hidden">Test version with made-up data. Please don’t enter real patient details.</p>
        )}
        {children}
      </body>
    </html>
  );
}
