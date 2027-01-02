import Link from "next/link";
import { BRAND } from "@convertonlinething/shared";

interface BrandLogoProps {
  compact?: boolean;
}

/**
 * Original SVG mark communicating transformation & media movement:
 * an overlapping rounded square (image/frame) shifting into a moving wave/play arrow
 * rendered in the approved DevSaathi Labs cobalt & momentum orange palette.
 */
export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <Link
      href="/"
      aria-label={BRAND.logoLabel}
      className="inline-flex items-center gap-2.5 group shrink-0 whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand-primary)] rounded-md transition-opacity hover:opacity-90"
    >
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--brand-primary)] text-white">
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="3"
            y="5"
            width="10"
            height="14"
            rx="2.5"
            fill="currentColor"
            fillOpacity="0.35"
          />
          <path
            d="M11 7.2L19.5 12L11 16.8V7.2Z"
            fill="currentColor"
          />
          <circle cx="19.5" cy="5.5" r="2.2" fill="#FA500F" />
        </svg>
      </span>
      {!compact && (
        <span className="text-[1.06rem] font-bold tracking-[-0.02em] text-[var(--text-primary)] lowercase">
          {BRAND.name}
        </span>
      )}
    </Link>
  );
}
