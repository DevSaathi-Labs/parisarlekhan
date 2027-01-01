"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

interface CollapsibleSectionProps {
  title: string;
  description?: string;
  badge?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

export function CollapsibleSection({
  title,
  description,
  badge,
  defaultOpen = false,
  children,
}: CollapsibleSectionProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)]/85 backdrop-blur-md overflow-hidden transition-colors hover:border-[#FA500F]/35">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="cursor-pointer flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h2>
            {badge && (
              <span className="rounded-full bg-[#FA500F]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#FA500F] dark:text-[#FF8552]">
                {badge}
              </span>
            )}
          </div>
          {description && (
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{description}</p>
          )}
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform duration-200 ${
            open ? "rotate-180 text-[#FA500F]" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && <div className="px-5 pb-5 pt-1">{children}</div>}
    </div>
  );
}
