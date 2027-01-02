"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "convertonlinething-theme";
const THEME_EVENT = "convertonlinething-theme-change";
type ResolvedTheme = "light" | "dark";

function applyTheme(next: ResolvedTheme) {
  const root = document.documentElement;
  root.classList.toggle("dark", next === "dark");
  root.style.colorScheme = next;
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<ResolvedTheme>("dark");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    let initial: ResolvedTheme = document.documentElement.classList.contains("dark")
      ? "dark"
      : "light";
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === "light" || stored === "dark") {
        initial = stored;
        applyTheme(initial);
      } else if (stored === "system") {
        initial = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
        applyTheme(initial);
      }
    } catch {
      // Ignore storage errors (private browsing, etc.)
    }
    setTheme(initial);

    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      const value = event.newValue;
      const next: ResolvedTheme =
        value === "light" || value === "dark"
          ? value
          : window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light";
      applyTheme(next);
      setTheme(next);
    };
    const onThemeChange = (event: Event) => {
      const detail = (event as CustomEvent<ResolvedTheme>).detail;
      if (detail === "light" || detail === "dark") {
        setTheme(detail);
      } else {
        setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
      }
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(THEME_EVENT, onThemeChange);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(THEME_EVENT, onThemeChange);
    };
  }, []);

  const toggle = () => {
    const currentlyDark = document.documentElement.classList.contains("dark");
    const next: ResolvedTheme = currentlyDark ? "light" : "dark";
    applyTheme(next);
    setTheme(next);
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: next }));
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors (private browsing, etc.)
    }
  };

  const isDark = mounted ? theme === "dark" : true;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[#FA500F]/50 hover:bg-[var(--bg-subtle)] transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0042FF]"
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-[#DE7356]" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 text-[#0042FF]" aria-hidden="true" />
      )}
    </button>
  );
}
