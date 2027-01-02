"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Film, ImageIcon, Music, Search, X } from "lucide-react";
import {
  CATEGORY_META,
  searchTools,
  type ToolCategory,
} from "@convertonlinething/tool-catalog";
import { ToolCard } from "@/components/shared/ToolCard";

const CATEGORY_TAB_STYLE: Record<ToolCategory, { icon: typeof Music; active: string }> = {
  audio: {
    icon: Music,
    active: "bg-[#FA500F]/20 text-[#FA500F] dark:text-[#FF7A45] border border-[#FA500F]/50",
  },
  video: {
    icon: Film,
    active: "bg-[#0042FF]/15 text-[#0042FF] dark:text-[#6C96FF] border border-[#0042FF]/50",
  },
  image: {
    icon: ImageIcon,
    active: "bg-[#DE7356]/20 text-[#C55A3E] dark:text-[#DE7356] border border-[#DE7356]/50",
  },
};

function ToolsCatalogueContent() {
  const router = useRouter();
  const params = useSearchParams();
  const paramCategory = params.get("category") as ToolCategory | null;
  const resolvedParam: ToolCategory | "all" =
    paramCategory && paramCategory in CATEGORY_META ? paramCategory : "all";

  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<ToolCategory | "all">(resolvedParam);

  // Keep selected tab synced with URL query param changes (e.g. Back links, homepage cards).
  useEffect(() => {
    setSelectedCategory(resolvedParam);
  }, [resolvedParam]);

  const handleSelectCategory = (next: ToolCategory | "all") => {
    setSelectedCategory(next);
    const url = next === "all" ? "/tools" : `/tools?category=${next}`;
    router.replace(url, { scroll: false });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT";
      if (e.key === "/" && !isTyping) {
        e.preventDefault();
        setSearchOpen(true);
        requestAnimationFrame(() => inputRef.current?.focus());
      } else if (e.key === "Escape" && searchOpen) {
        setQuery("");
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen]);

  const filtered = useMemo(
    () => searchTools(query, selectedCategory === "all" ? undefined : selectedCategory),
    [query, selectedCategory],
  );

  const categoryKeys = Object.keys(CATEGORY_META) as ToolCategory[];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-14">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
          {selectedCategory === "all" ? "All tools" : `${CATEGORY_META[selectedCategory].label} tools`}
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-[var(--text-secondary)]">
          {selectedCategory === "all"
            ? "Audio, video and standalone image workflows in one clean workspace."
            : CATEGORY_META[selectedCategory].description}
        </p>
      </div>

      <div className="mt-7 sm:mt-8 flex items-center justify-center gap-2">
        {!searchOpen ? (
          <>
            <div
              role="tablist"
              aria-label="Filter tools by category"
              className="flex min-w-0 max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[var(--border-color)]/80 bg-[var(--bg-surface)]/85 p-1 backdrop-blur-sm"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategory === "all"}
                onClick={() => handleSelectCategory("all")}
                className={`shrink-0 whitespace-nowrap cursor-pointer rounded-full px-3.5 sm:px-4 py-1.5 text-xs font-medium transition-all ${
                  selectedCategory === "all"
                    ? "bg-[var(--brand-terracotta)]/18 text-[var(--brand-terracotta)] border border-[var(--brand-terracotta)]/45"
                    : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                All
              </button>
              {categoryKeys.map((key) => {
                const active = selectedCategory === key;
                const style = CATEGORY_TAB_STYLE[key];
                const Icon = style.icon;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectCategory(key)}
                    className={`shrink-0 whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 rounded-full px-3.5 sm:px-4 py-1.5 text-xs font-medium transition-all ${
                      active
                        ? style.active
                        : "border border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {CATEGORY_META[key].label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-label="Search tools"
              title="Search tools (/)"
              onClick={() => {
                setSearchOpen(true);
                requestAnimationFrame(() => inputRef.current?.focus());
              }}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-color)]/80 bg-[var(--bg-surface)]/85 text-[var(--text-secondary)] backdrop-blur-sm transition-colors hover:border-[var(--brand-terracotta)]/60 hover:text-[var(--text-primary)]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </>
        ) : (
          <div className="relative flex w-full max-w-sm items-center">
            <Search
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onBlur={() => {
                if (!query.trim()) setSearchOpen(false);
              }}
              placeholder="Filter tools..."
              aria-label="Filter tools"
              className="h-10 w-full rounded-full border border-[var(--brand-terracotta)]/50 bg-[var(--bg-surface)] pl-10 pr-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--brand-terracotta)]"
            />
            <button
              type="button"
              aria-label="Clear search"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setQuery("");
                setSearchOpen(false);
              }}
              className="absolute right-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((tool) => (
          <ToolCard key={tool.id} tool={tool} />
        ))}
      </div>

      {filtered.length === 0 && (
        <div
          role="status"
          className="mt-6 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)]/80 p-8 text-center text-sm text-[var(--text-secondary)]"
        >
          No matching media tools found for &ldquo;{query}&rdquo;.
          <span className="block mt-1 text-xs">
            convertonlinething focuses on Audio, Video and standalone Image tools. PDF and document
            workflows are handled separately by ParisarLekhan.
          </span>
        </div>
      )}
    </div>
  );
}

export default function ToolsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 text-center text-sm text-[var(--text-secondary)]">
          Loading tool catalogue...
        </div>
      }
    >
      <ToolsCatalogueContent />
    </Suspense>
  );
}
