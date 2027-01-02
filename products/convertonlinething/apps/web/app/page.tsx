import type { Metadata } from "next";
import Link from "next/link";
import { Film, ImageIcon, Music } from "lucide-react";
import { BRAND } from "@convertonlinething/shared";
import { CATEGORY_META, type ToolCategory } from "@convertonlinething/tool-catalog";
import { PRODUCT_URL, buildWebApplicationJsonLd, serializeJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  alternates: {
    canonical: PRODUCT_URL,
  },
};

const CATEGORIES: Array<{
  key: ToolCategory;
  icon: typeof Music;
  iconClass: string;
  hoverBorder: string;
  ctaLabel: string;
  summary: string;
}> = [
  {
    key: "audio",
    icon: Music,
    iconClass:
      "bg-[#FA500F]/12 text-[#B83505] border border-[#FA500F]/25 dark:bg-[#FA500F]/15 dark:text-[#FF9A73] dark:border-[#FA500F]/30",
    hoverBorder: "hover:border-[#FA500F]/55",
    ctaLabel: "Explore Audio",
    summary: "Convert, trim, mix, denoise, speed, volume & transitions.",
  },
  {
    key: "video",
    icon: Film,
    iconClass:
      "bg-[#0042FF]/10 text-[#0042FF] border border-[#0042FF]/22 dark:bg-[#0042FF]/16 dark:text-[#6B92FF] dark:border-[#6B92FF]/30",
    hoverBorder: "hover:border-[#0042FF]/50 dark:hover:border-[#6B92FF]/55",
    ctaLabel: "Explore Video",
    summary: "Convert containers, trim, merge, resize, rotate, compress & sync.",
  },
  {
    key: "image",
    icon: ImageIcon,
    iconClass:
      "bg-[#DE7356]/15 text-[#A94931] border border-[#DE7356]/28 dark:bg-[#DE7356]/16 dark:text-[#DE7356] dark:border-[#DE7356]/32",
    hoverBorder: "hover:border-[#DE7356]/60",
    ctaLabel: "Explore Images",
    summary: "Convert, resize, crop, blur, brighten, watermark & GIF tools.",
  },
];

export default function HomePage() {
  const jsonLd = buildWebApplicationJsonLd({
    name: BRAND.name,
    description: BRAND.metadata.description,
  });

  return (
    <div className="relative flex min-h-[calc(100dvh-60px)] w-full flex-col justify-center overflow-x-clip px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      {/* Subtle Cobalt Blue atmospheric glow matching DevSaathi Labs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_50%_at_50%_18%,rgba(0,66,255,0.12),transparent_70%)] dark:bg-[radial-gradient(ellipse_70%_50%_at_50%_18%,rgba(0,66,255,0.20),transparent_70%)]"
      />

      <div className="mx-auto flex w-full max-w-[1240px] flex-col items-center justify-center gap-10 sm:gap-14">
        {/* Hero */}
        <section className="mx-auto max-w-2xl text-center">
          <h1 className="text-[clamp(2.35rem,6.2vw,4.75rem)] font-medium tracking-[-0.04em] text-[var(--text-primary)] leading-[1.04]">
            your media.
            <br />
            transformed.
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-[clamp(0.95rem,1.25vw,1.1rem)] font-normal leading-[1.55] text-[var(--text-secondary)]">
            Convert, edit, and transform audio, video, and images in one clean workspace.
          </p>
          <div className="mt-7 flex items-center justify-center">
            <Link
              href="/tools"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[var(--btn-orange-border)] bg-[var(--btn-orange-bg)] px-6 text-sm font-semibold tracking-[-0.01em] text-[var(--btn-orange-text)] transition-colors hover:bg-[var(--btn-orange-hover)] active:translate-y-[1px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FA500F]"
            >
              Browse all tools
            </Link>
          </div>
        </section>

        {/* Responsive 3-column Category Launchpad (zero orphan cards on tablet) */}
        <section className="w-full" aria-label="Media tool categories">
          <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-3">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const meta = CATEGORY_META[cat.key];
              return (
                <Link
                  key={cat.key}
                  href={`/tools?category=${cat.key}`}
                  className={`group flex h-full flex-col rounded-2xl border border-[#DE7356]/25 bg-white/90 p-5 sm:p-6 backdrop-blur-md transition-[border-color,background-color,transform] duration-200 hover:-translate-y-0.5 hover:bg-white active:translate-y-0 dark:border-[#DE7356]/22 dark:bg-white/[0.03] dark:hover:bg-white/[0.05] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FA500F] ${cat.hoverBorder}`}
                >
                  <span
                    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${cat.iconClass}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>

                  <div className="mt-5 flex-1">
                    <h2 className="text-lg sm:text-xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                      {meta.label}
                    </h2>
                    <p className="mt-2 text-sm font-normal leading-[1.55] text-[var(--text-secondary)]">
                      {cat.summary}
                    </p>
                  </div>

                  <div className="mt-6 flex justify-center">
                    <span className="inline-flex min-h-[36px] items-center justify-center rounded-full border border-[var(--btn-orange-border)] bg-[var(--btn-orange-bg)] px-4 text-[13px] font-semibold text-[var(--btn-orange-text)] transition-colors group-hover:bg-[var(--btn-orange-hover)]">
                      {cat.ctaLabel}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
