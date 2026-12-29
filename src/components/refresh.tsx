"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Checks for new referrals every minute while the tab is open and visible. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const check = () => document.visibilityState === "visible" && router.refresh();
    const t = setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router]);
  return null;
}
