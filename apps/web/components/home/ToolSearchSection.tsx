"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { searchTools, type ToolCategory } from "@convertonlinething/tool-catalog";
import { StatusBadge } from "@/components/shared/StatusBadge";

const CATEGORY_TABS: Array<{ id: ToolCategory | "all"; label: string }> = [
  { id: "all", label: "All" },
  { id: "audio", label: "Audio" },
  { id: "video", label: "Video" },
  { id: "image", label: "Images" },
];

export function ToolSearchSection() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ToolCategory | "all">("all");
  const [searchOpen, setSearchOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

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

  const results = useMemo(() => {
    const found = searchTools(query, category === "all" ? undefined : category);
    return found.slice(0, 8);
  }, [query, category]);

  return (
    <section id="search-tools" className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)]/85 p-6 sm:p-8 backdrop-blur-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              Explore tools
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Audio, video and standalone image workflows.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-[var(--brand-terracotta)]/50 bg-[var(--brand-terracotta)]/15 text-[var(--brand-terracotta)]"
                      : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}

            {!searchOpen ? (
              <button
                type="button"
                aria-label="Open tool search"
                onClick={() => {
                  setSearchOpen(true);
                  requestAnimationFrame(() => inputRef.current?.focus());
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:border-[var(--brand-terracotta)]/60 hover:text-[var(--text-primary)] transition-colors"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <div className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--text-secondary)]"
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
                  placeholder="Search tools..."
                  aria-label="Search tools"
                  className="w-48 sm:w-60 rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] pl-9 pr-8 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--brand-terracotta)]"
                />
                <button
                  type="button"
                  aria-label="Clear search"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setQuery("");
                    setSearchOpen(false);
                  }}
                  className="absolute right-2.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {results.map((tool) => {
            const isAvailable = tool.status === "available";
            const inner = (
              <div
                className={`flex h-full flex-col justify-between rounded-2xl border p-4 transition-[border-color] ${
                  isAvailable
                    ? "border-[var(--brand-terracotta)]/45 bg-[var(--bg-page)] hover:border-[var(--brand-terracotta)]"
                    : "border-[var(--border-color)] bg-[var(--bg-page)]/80 hover:border-[var(--brand-terracotta)]/35"
                }`}
              >
                  <div className="space-y-1.5 text-center">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{tool.name}</p>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      {tool.description}
                    </p>
                  </div>
                  <div className="mt-3 flex justify-center">
                    {isAvailable ? (
                      <span className="inline-flex items-center justify-center rounded-full border border-[var(--btn-orange-border)] bg-[var(--btn-orange-bg)] px-3.5 py-1 text-xs font-semibold text-[var(--btn-orange-text)]">
                        Open tool
                      </span>
                    ) : (
                      <StatusBadge status={tool.status} />
                    )}
                  </div>
              </div>
            );

            return isAvailable ? (
              <Link key={tool.id} href={tool.route} className="block h-full">
                {inner}
              </Link>
            ) : (
              <div key={tool.id} className="h-full">
                {inner}
              </div>
            );
          })}
        </div>

        {results.length === 0 && (
          <p className="mt-5 text-sm text-[var(--text-secondary)]">
            No matching media tools found for &ldquo;{query}&rdquo;. Try searching for MP3, MP4,
            audio, video, or image.
          </p>
        )}

        <div className="mt-6 flex justify-center">
          <Link
            href="/tools"
            className="inline-flex items-center justify-center rounded-full border border-[var(--btn-orange-border)] bg-[var(--btn-orange-bg)] px-5 py-2 text-xs font-semibold text-[var(--btn-orange-text)] hover:bg-[var(--btn-orange-hover)] transition-all active:scale-[0.98]"
          >
            Browse full tool catalogue
          </Link>
        </div>
      </div>
    </section>
  );
}
