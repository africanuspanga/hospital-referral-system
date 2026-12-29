import { STATUSES } from "@/lib/constants";
import type { Status } from "@/lib/types";

const look: Record<Status, string> = {
  new: "bg-action-soft text-action-dark",
  contacted: "bg-notice text-[#6b5200]",
  arrived: "bg-good-soft text-good",
  completed: "bg-good text-white",
  no_show: "bg-[#e9ebf2] text-[#4b5475]",
};

export function StatusTag({ status }: { status: Status }) {
  return <span className={`inline-block rounded-md px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${look[status]}`}>{STATUSES[status].label}</span>;
}
