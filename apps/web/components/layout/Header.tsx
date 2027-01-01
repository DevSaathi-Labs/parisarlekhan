"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { BRAND } from "@convertonlinething/shared";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  return (
    <header className="sticky top-0 z-40 w-full bg-[var(--bg-page)]/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="text-sm font-semibold tracking-tight text-[var(--text-primary)] hover:text-[var(--brand-terracotta)] transition-colors"
        >
          {BRAND.name}
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/tools"
            aria-label="Search tools"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--brand-terracotta)]/60 transition-colors"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </Link>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
