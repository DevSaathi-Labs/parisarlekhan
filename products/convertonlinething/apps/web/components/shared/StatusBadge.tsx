import type { ToolStatus } from "@convertonlinething/tool-catalog";

const STATUS_STYLES: Record<ToolStatus, { label: string; className: string }> = {
  available: {
    label: "Available",
    className:
      "bg-[var(--bg-subtle)] text-[var(--brand-primary)] border border-[var(--brand-primary)]/25",
  },
  "under-development": {
    label: "Coming soon",
    className:
      "bg-[var(--bg-page)] text-[var(--text-secondary)] border border-[var(--border-color)]",
  },
  "coming-soon": {
    label: "Coming soon",
    className:
      "bg-[var(--bg-page)] text-[var(--text-secondary)] border border-[var(--border-color)]",
  },
};

export function StatusBadge({ status }: { status: ToolStatus }) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style.className}`}
    >
      {style.label}
    </span>
  );
}
