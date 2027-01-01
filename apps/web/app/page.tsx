import Link from "next/link";
import {
  Film,
  ImageIcon,
  Music,
} from "lucide-react";
import { CATEGORY_META, type ToolCategory } from "@convertonlinething/tool-catalog";

const CATEGORIES: Array<{
  key: ToolCategory;
  icon: typeof Music;
  iconClass: string;
  hoverClass: string;
  topBar: string;
  glow: string;
  summary: string;
}> = [
  {
    key: "audio",
    icon: Music,
    iconClass: "bg-[#FA500F]/15 text-[#FA500F] dark:text-[#FF7A45]",
    hoverClass: "hover:border-[#FA500F]/60",
    topBar: "from-[#FA500F] via-[#DE7356] to-[#0042FF]",
    glow: "from-[#FA500F]/10 via-transparent to-transparent",
    summary: "Convert, trim, mix, denoise, speed, volume & transitions.",
  },
  {
    key: "video",
    icon: Film,
    iconClass: "bg-[#0042FF]/15 text-[#0042FF] dark:text-[#6C96FF]",
    hoverClass: "hover:border-[#0042FF]/60",
    topBar: "from-[#0042FF] via-[#6C96FF] to-[#FA500F]",
    glow: "from-[#0042FF]/15 via-transparent to-transparent",
    summary: "Convert containers, trim, merge, resize, rotate, compress & sync.",
  },
  {
    key: "image",
    icon: ImageIcon,
    iconClass: "bg-[#DE7356]/15 text-[#C55A3E] dark:text-[#DE7356]",
    hoverClass: "hover:border-[#DE7356]/60",
    topBar: "from-[#DE7356] via-[#FA500F] to-[#0042FF]",
    glow: "from-[#DE7356]/15 via-transparent to-transparent",
    summary: "Convert, resize, crop, blur, brighten, watermark & GIF tools.",
  },
];

export default function HomePage() {
  return (
    <div className="relative flex min-h-[calc(100dvh-3.5rem)] w-full flex-col justify-center overflow-x-clip px-4 sm:px-6 lg:px-10 py-10 sm:py-14 lg:py-16">
      {/* Subtle deep-blue & warm-amber ambient horizon arc matching DevSaathi Labs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_75%_50%_at_50%_18%,rgba(0,66,255,0.14),rgba(250,80,15,0.06)_50%,transparent_75%)] dark:bg-[radial-gradient(ellipse_75%_50%_at_50%_18%,rgba(0,66,255,0.22),rgba(250,80,15,0.08)_50%,transparent_75%)]"
      />

      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-12 sm:gap-16">
        {/* Hero */}
        <section className="w-full text-center">
          <h1 className="text-[clamp(2.5rem,6.6vw,5.25rem)] font-medium tracking-[-0.035em] text-[var(--text-primary)] leading-[1.06]">
            your media.
            <br />
            transformed.
          </h1>
        </section>

        {/* Full-width Category Launchpad */}
        <section className="w-full">
          <div className="grid gap-4 sm:gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const meta = CATEGORY_META[cat.key];
              return (
                <Link
                  key={cat.key}
                  href={`/tools?category=${cat.key}`}
                  className={`group relative overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)]/85 p-5 sm:p-7 backdrop-blur-md transition-all duration-300 ease-out hover:-translate-y-1 hover:bg-[var(--bg-surface)] hover:shadow-[0_18px_40px_-14px_rgba(0,0,0,0.45)] active:translate-y-0 active:scale-[0.985] ${cat.hoverClass}`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${cat.topBar} opacity-0 transition-opacity duration-300 group-hover:opacity-100`}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${cat.glow} opacity-0 transition-opacity duration-300 group-hover:opacity-100`}
                  />

                  <div className="relative z-10 flex flex-col gap-5">
                    <span
                      className={`inline-flex h-12 w-12 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 ${cat.iconClass}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-lg sm:text-xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                        {meta.label}
                      </h2>
                      <p className="mt-2 text-sm font-normal text-[var(--text-secondary)] leading-[1.55]">
                        {cat.summary}
                      </p>
                    </div>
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
