import * as React from "react";
import { cn } from "@/lib/utils";
import { RtiStatus } from "@/types/rti";

const STATUS_STYLES: Record<RtiStatus, string> = {
  Submitted: "bg-slate-100 text-slate-700 border-slate-200",
  "Under AI Analysis": "bg-indigo-50 text-indigo-700 border-indigo-200",
  "Pending Assignment": "bg-amber-50 text-amber-800 border-amber-200",
  Assigned: "bg-blue-50 text-blue-700 border-blue-200",
  "Under Review": "bg-sky-50 text-sky-700 border-sky-200",
  "Draft Generated": "bg-teal-50 text-teal-700 border-teal-200",
  "Awaiting Approval": "bg-purple-50 text-purple-700 border-purple-200",
  "Additional Information Required":
    "bg-orange-50 text-orange-800 border-orange-200",
  Responded: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
  Closed: "bg-slate-200 text-slate-800 border-slate-300",
};

export function StatusBadge({
  status,
  className,
}: {
  status: RtiStatus | string;
  className?: string;
}) {
  const style =
    STATUS_STYLES[status as RtiStatus] ||
    "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        style,
        className
      )}
    >
      {status}
    </span>
  );
}
