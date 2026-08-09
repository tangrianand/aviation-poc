import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Badge({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-0.5 text-xs font-medium text-slate-200",
        className,
      )}
      {...props}
    />
  );
}
