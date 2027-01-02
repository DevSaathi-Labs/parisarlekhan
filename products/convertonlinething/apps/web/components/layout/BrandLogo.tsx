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
      className="inline-flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] rounded-lg"
    >
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-primary)] text-white shadow-sm transition-transform duration-150 group-hover:scale-[1.03]">
        <svg
          width="22"
          height="22"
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
        <span className="text-[17px] font-bold tracking-tight text-[var(--text-primary)] lowercase">
          {BRAND.name}
        </span>
      )}
    </Link>
  );
}
