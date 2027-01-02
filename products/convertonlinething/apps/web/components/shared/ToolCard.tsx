import Link from "next/link";
import { Film, ImageIcon, Music } from "lucide-react";
import type { ToolCategory, ToolDefinition } from "@convertonlinething/tool-catalog";
import { StatusBadge } from "./StatusBadge";

const CATEGORY_ACCENT: Record<
  ToolCategory,
  {
    icon: typeof Music;
    iconClass: string;
    hoverBorder: string;
  }
> = {
  audio: {
    icon: Music,
    iconClass:
      "bg-[#FA500F]/12 text-[#B83505] border border-[#FA500F]/22 dark:bg-[#FA500F]/15 dark:text-[#FF9A73] dark:border-[#FA500F]/28",
    hoverBorder: "hover:border-[#FA500F]/55",
  },
  video: {
    icon: Film,
    iconClass:
      "bg-[#0042FF]/10 text-[#0042FF] border border-[#0042FF]/20 dark:bg-[#0042FF]/16 dark:text-[#6B92FF] dark:border-[#6B92FF]/28",
    hoverBorder: "hover:border-[#0042FF]/50 dark:hover:border-[#6B92FF]/55",
  },
  image: {
    icon: ImageIcon,
    iconClass:
      "bg-[#DE7356]/15 text-[#A94931] border border-[#DE7356]/25 dark:bg-[#DE7356]/16 dark:text-[#DE7356] dark:border-[#DE7356]/30",
    hoverBorder: "hover:border-[#DE7356]/60",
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
      className={`group flex h-full flex-col justify-between rounded-2xl border p-5 backdrop-blur-md transition-[border-color,background-color,transform] duration-200 ${
        isClickable
          ? `border-[#DE7356]/22 bg-white/90 dark:bg-white/[0.03] ${accent.hoverBorder} hover:-translate-y-0.5 hover:bg-white dark:hover:bg-white/[0.05] active:translate-y-0`
          : "border-[var(--border-color)]/70 bg-[var(--bg-surface)]/60 opacity-85"
      }`}
    >
      <div className="flex flex-col gap-3.5">
        <div className="flex items-start justify-between gap-3">
          <span
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accent.iconClass}`}
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>

          {!isClickable && <StatusBadge status={tool.status} />}
        </div>

        <div className="space-y-1.5 text-left">
          <h3 className="text-[15.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] leading-snug">
            {tool.name}
          </h3>
          <p className="text-[13.5px] text-[var(--text-secondary)] leading-[1.5] line-clamp-2">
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
        className="block h-full rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FA500F]"
      >
        {cardBody}
      </Link>
    );
  }

  return cardBody;
}
