import Link from "next/link";
import { BRAND } from "@convertonlinething/shared";

interface BrandLogoProps {
  compact?: boolean;
}

/**
 * Renders the official DevSaathi Labs brand logo paired with the product name,
 * matching ParisarLekhan, Studo, and VidCompressor.
 */
export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <Link
      href="/"
      aria-label={BRAND.logoLabel}
      className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-md transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand-primary)]"
    >
      <picture className="shrink-0">
        <source type="image/webp" srcSet="/convertonlinething/logo.webp" />
        <img
          src="/convertonlinething/logo.png"
          alt="DevSaathi Labs logo"
          width={32}
          height={32}
          decoding="async"
          className="block h-8 w-8 rounded-md border border-black/10 object-cover dark:border-white/15"
        />
      </picture>
      {!compact && (
        <span className="text-[1.06rem] font-bold tracking-[-0.02em] text-[var(--text-primary)] lowercase">
          {BRAND.name}
        </span>
      )}
    </Link>
  );
}
