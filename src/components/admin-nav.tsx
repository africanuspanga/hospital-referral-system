"use client";

import { ClipboardList, List, Settings, Stethoscope } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin", label: "Referrals", icon: ClipboardList },
  { href: "/admin/doctors", label: "Doctors", icon: Stethoscope },
  { href: "/admin/services", label: "Services", icon: List },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminNav({ unread }: { unread: number }) {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:static lg:mt-8 lg:block lg:space-y-1 lg:border-0"
    >
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/admin" ? path === "/admin" || path.startsWith("/admin/referrals") : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className="relative flex min-h-15 flex-col items-center justify-center gap-1 text-sm font-medium text-muted transition-colors hover:text-ink aria-[current]:text-action lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:px-3 lg:text-base lg:hover:bg-ground lg:aria-[current]:bg-action-soft lg:aria-[current]:font-semibold"
          >
            <Icon className="size-5.5" strokeWidth={1.75} />
            {label}
            {href === "/admin" && unread > 0 && (
              <span className="absolute top-1.5 left-1/2 ml-1.5 min-w-5 rounded-full bg-brand px-1.5 text-center text-xs leading-5 font-bold text-white lg:static lg:ml-auto">
                {unread > 99 ? "99+" : unread}
                <span className="sr-only"> unread</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
