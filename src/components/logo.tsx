/** A medical cross whose right arm carries on as an arrow: care handed onward. */
export function Mark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="9" fill="#243066" />
      <path d="M14.500 8h7v8.500h-7zM14.500 23.500h7V32h-7zM6 16.500h15.500v7H6z" fill="#fff" />
      <path d="M21.500 16.500H26V11l9.500 9-9.500 9v-5.500h-4.500z" fill="#e8474c" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Mark />
      <span className="font-stamp text-[1.4rem] leading-none font-semibold whitespace-nowrap text-ink">Referral System</span>
    </span>
  );
}
