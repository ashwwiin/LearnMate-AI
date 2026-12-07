import React from "react";
import { cn } from "@/lib/utils";

export function LearnMateLogo({
  className,
  size = 36,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <div
      style={{ width: size, height: size }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm ring-1 ring-inset ring-white/15",
        className
      )}
      aria-label="LearnMate AI Logo"
    >
      <svg
        width={Math.round(size * 0.56)}
        height={Math.round(size * 0.56)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2 6a2 2 0 0 1 2-2h5a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4a2 2 0 0 1-2-2V6Z" />
        <path d="M22 6a2 2 0 0 0-2-2h-5a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h6a2 2 0 0 0 2-2V6Z" />
        <path d="M16 9h2" />
        <path d="M16 13h2" />
      </svg>
    </div>
  );
}
