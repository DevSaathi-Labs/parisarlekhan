"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { ThemeToggle } from "./ThemeToggle";

const COMPANY_HOME_URL = "https://www.devsaathilabs.com/";

const NAV_ITEMS = [
  { label: "Home", href: COMPANY_HOME_URL, external: true },
  { label: "Converter", href: "/", external: false },
  { label: "Tools", href: "/tools", external: false },
] as const;

export function Header() {
  const pathname = usePathname() || "/";
  const [isOpen, setIsOpen] = useState(false);

  // Close mobile drawer on route change
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const isActive = (href: string, external: boolean) => {
    if (external) return false;
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="sticky top-0 z-50 h-[60px] w-full bg-[var(--bg-surface)]/90 backdrop-blur-md">
      <div className="relative mx-auto flex h-full max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand Identity */}
        <div className="flex shrink-0 items-center">
          <BrandLogo />
        </div>

        {/* Desktop Pill Navigation + Controls */}
        <nav className="hidden items-center gap-4 md:flex" aria-label="Main Navigation">
          <ul className="flex items-center gap-1 rounded-full border border-[var(--border-color)]/80 bg-[var(--bg-page)]/70 p-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href, item.external);
              const classes = active
                ? "inline-flex items-center rounded-full bg-[#EEF3FF] px-3.5 py-1.5 text-sm font-semibold text-[#0042FF] transition-colors whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0042FF] dark:bg-[#0042FF]/[0.18] dark:text-[#6B92FF] dark:focus-visible:outline-[#6B92FF]"
                : "inline-flex items-center rounded-full px-3.5 py-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors whitespace-nowrap hover:bg-[#0042FF]/[0.08] hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0042FF] dark:hover:bg-[#0042FF]/[0.18] dark:focus-visible:outline-[#6B92FF]";

              return (
                <li key={item.label}>
                  {item.external ? (
                    <a href={item.href} className={classes}>
                      {item.label}
                    </a>
                  ) : (
                    <Link
                      href={item.href}
                      className={classes}
                      aria-current={active ? "page" : undefined}
                    >
                      {item.label}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-2">
            <Link
              href="/tools"
              aria-label="Search tools"
              title="Search tools"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:border-[#FA500F]/50 hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </Link>
            <ThemeToggle />
          </div>
        </nav>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <Link
            href="/tools"
            aria-label="Search tools"
            title="Search tools"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:border-[#FA500F]/50 hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </Link>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            aria-controls="convertonlinething-mobile-nav"
            aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:border-[#FA500F]/50 hover:bg-[var(--bg-subtle)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
          >
            {isOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        {isOpen && (
          <nav
            id="convertonlinething-mobile-nav"
            aria-label="Mobile Navigation"
            className="absolute inset-x-4 top-[calc(100%+0.5rem)] rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-2 shadow-lg md:hidden"
          >
            <ul className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const active = isActive(item.href, item.external);
                const mobileClasses = active
                  ? "flex min-h-[44px] items-center rounded-xl bg-[#EEF3FF] px-4 text-sm font-semibold text-[#0042FF] dark:bg-[#0042FF]/[0.18] dark:text-[#6B92FF]"
                  : "flex min-h-[44px] items-center rounded-xl px-4 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[#0042FF]/[0.08] hover:text-[var(--text-primary)] dark:hover:bg-[#0042FF]/[0.18]";

                return (
                  <li key={item.label}>
                    {item.external ? (
                      <a
                        href={item.href}
                        className={mobileClasses}
                        onClick={() => setIsOpen(false)}
                      >
                        {item.label}
                      </a>
                    ) : (
                      <Link
                        href={item.href}
                        className={mobileClasses}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setIsOpen(false)}
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>
    </header>
  );
}
