'use client';

import { useState, useEffect } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import styles from './theme-switcher.module.css';

export const THEME_STORAGE_KEY = 'devsaathi-theme';

export const THEME_OPTIONS = Object.freeze([
  { value: 'system', label: 'System', icon: 'monitor' },
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon-star' },
]);

export function resolveThemeFromPreference(preference, prefersLight = false) {
  if (preference === 'light') return 'light';
  if (preference === 'system') return prefersLight ? 'light' : 'dark';
  return 'dark';
}

function getSystemPrefersLight() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: light)').matches;
}

function readStoredPreference() {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light' || stored === 'system') {
      return stored;
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return 'dark';
}

function applyThemeToDocument(preference) {
  if (typeof document === 'undefined') return;
  const resolved = resolveThemeFromPreference(preference, getSystemPrefersLight());
  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.setAttribute('data-theme-mode', preference);
  document.documentElement.style.colorScheme = resolved;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', resolved === 'light' ? '#FFFFFF' : '#000000');
  }
}

/**
 * 3-state segmented theme switcher (System | Light | Dark) with sliding active ring,
 * adapted from shadcn/21st.dev theme-switcher-1 for DevSaathi Labs (Dark default).
 */
export function ThemeSwitcher() {
  const [theme, setThemeState] = useState('dark');

  useEffect(() => {
    const initial = readStoredPreference();
    setThemeState(initial);
    applyThemeToDocument(initial);

    const handleSync = () => {
      const latest = readStoredPreference();
      setThemeState(latest);
      applyThemeToDocument(latest);
    };

    const media =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: light)')
        : null;

    const handleMediaChange = () => {
      if (readStoredPreference() === 'system') {
        applyThemeToDocument('system');
      }
    };

    window.addEventListener('devsaathi-theme-change', handleSync);
    window.addEventListener('storage', handleSync);
    if (media) {
      if (typeof media.addEventListener === 'function') {
        media.addEventListener('change', handleMediaChange);
      } else if (typeof media.addListener === 'function') {
        media.addListener(handleMediaChange);
      }
    }

    return () => {
      window.removeEventListener('devsaathi-theme-change', handleSync);
      window.removeEventListener('storage', handleSync);
      if (media) {
        if (typeof media.removeEventListener === 'function') {
          media.removeEventListener('change', handleMediaChange);
        } else if (typeof media.removeListener === 'function') {
          media.removeListener(handleMediaChange);
        }
      }
    };
  }, []);

  const handleSelectTheme = (nextTheme) => {
    setThemeState(nextTheme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage write failures
    }
    applyThemeToDocument(nextTheme);
    window.dispatchEvent(new Event('devsaathi-theme-change'));
  };

  const activeIndex = Math.max(
    0,
    THEME_OPTIONS.findIndex((option) => option.value === theme),
  );

  return (
    <div
      className={styles.radiogroup}
      role="radiogroup"
      aria-label="Color theme preference"
    >
      <span
        className={styles.activeIndicator}
        style={{ transform: `translateX(calc(${activeIndex} * (100% + var(--ts-gap, 0px))))` }}
        aria-hidden="true"
      />
      {THEME_OPTIONS.map((option) => {
        const isActive = theme === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={`Switch to ${option.value} theme`}
            title={`${option.label} theme`}
            className={`${styles.optionBtn} ${isActive ? styles.optionActive : ''}`}
            onClick={() => handleSelectTheme(option.value)}
            suppressHydrationWarning
          >
            <Icon name={option.icon} size={15} />
          </button>
        );
      })}
    </div>
  );
}
