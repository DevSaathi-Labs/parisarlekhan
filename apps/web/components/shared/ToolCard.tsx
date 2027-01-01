import Link from "next/link";
import { Film, ImageIcon, Music } from "lucide-react";
import type { ToolCategory, ToolDefinition } from "@convertonlinething/tool-catalog";
import { StatusBadge } from "./StatusBadge";

const CATEGORY_ACCENT: Record<
  ToolCategory,
  {
    icon: typeof Music;
    iconBg: string;
    iconText: string;
    hoverBorder: string;
    hoverGlow: string;
    topBar: string;
  }
> = {
  audio: {
    icon: Music,
    iconBg: "bg-[#FA500F]/15 dark:bg-[#FA500F]/15",
    iconText: "text-[#FA500F] dark:text-[#DE7356]",
    hoverBorder: "hover:border-[#FA500F]/50 dark:hover:border-[#DE7356]/60",
    hoverGlow: "from-[#FA500F]/10 via-transparent to-[#0042FF]/10",
    topBar: "from-[#FA500F] via-[#DE7356] to-[#0042FF]",
  },
  video: {
    icon: Film,
    iconBg: "bg-[#0042FF]/10 dark:bg-[#0042FF]/20",
    iconText: "text-[#0042FF] dark:text-[#5B8CFF]",
    hoverBorder: "hover:border-[#0042FF]/50 dark:hover:border-[#0042FF]/70",
    hoverGlow: "from-[#0042FF]/10 via-transparent to-[#FA500F]/10",
    topBar: "from-[#0042FF] via-[#5B8CFF] to-[#FA500F]",
  },
  image: {
    icon: ImageIcon,
    iconBg: "bg-[#DE7356]/15 dark:bg-[#DE7356]/20",
    iconText: "text-[#DE7356]",
    hoverBorder: "hover:border-[#DE7356]/60 dark:hover:border-[#DE7356]/70",
    hoverGlow: "from-[#DE7356]/10 via-transparent to-[#0042FF]/10",
    topBar: "from-[#DE7356] via-[#FA500F] to-[#0042FF]",
  },
};

export function ToolCard({ tool }: { tool: ToolDefinition }) {
  const isAvailable = tool.status === "available";
  const hasDedicatedPage = tool.route.startsWith("/tools/") && !tool.route.includes("#");
  const isClickable = isAvailable || hasDedicatedPage;
  const accent = CATEGORY_ACCENT[tool.category];
  const Icon = accent.icon;

  const cardBody = (
    <article
      id={tool.id}
      className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border p-5 backdrop-blur-md transition-all duration-300 ease-out ${
        isClickable
          ? `border-[var(--border-color)] bg-[var(--bg-surface)]/85 ${accent.hoverBorder} hover:-translate-y-1 hover:bg-[var(--bg-surface)] hover:shadow-[0_14px_34px_-12px_rgba(0,0,0,0.45)] active:translate-y-0 active:scale-[0.985]`
          : "border-[var(--border-color)]/80 bg-[var(--bg-surface)]/65 opacity-90"
      }`}
    >
      {/* Subtle animated gradient accent line on hover */}
      {isClickable && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${accent.topBar} opacity-0 transition-opacity duration-300 group-hover:opacity-100`}
        />
      )}

      {/* Ambient corner glow on hover */}
      {isClickable && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${accent.hoverGlow} opacity-0 transition-opacity duration-300 group-hover:opacity-100`}
        />
      )}

      <div className="relative z-10 flex flex-col gap-3.5">
        <div className="flex items-start justify-between gap-3">
          <span
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accent.iconBg} ${accent.iconText} transition-transform duration-300 ease-out group-hover:scale-110`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>

          {!isClickable && <StatusBadge status={tool.status} />}
        </div>

        <div className="space-y-1.5 text-left">
          <h3 className="text-base font-semibold tracking-tight text-[var(--text-primary)] leading-snug transition-colors duration-200">
            {tool.name}
          </h3>
          <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed line-clamp-2">
            {tool.description}
          </p>
        </div>
      </div>
    </article>
  );

  if (isClickable) {
    return (
      <Link
        href={tool.route}
        aria-label={`Open ${tool.name}`}
        className="block h-full rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0042FF] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-page)]"
      >
        {cardBody}
      </Link>
    );
  }

  return cardBody;
}
