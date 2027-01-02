import { StatusBadge } from "@/components/shared/StatusBadge";
import { AudioFormatConverterWorkbench } from "@/components/converter/AudioFormatConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "OPUS Converter",
  description:
    "Convert WAV, MP3, FLAC, M4A, AIFF, OGG, and more to Ogg Opus (.opus) using libopus, or convert Opus files to other verified formats.",
  alternates: { canonical: buildCanonicalUrl("/tools/opus-converter") },
  robots: { index: false, follow: true },
};

export default function OpusConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="OPUS Converter" path="/tools/opus-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            OPUS Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Convert supported audio to modern low-bitrate Ogg Opus (`.opus`) strictly using `libopus`
          (48 kHz internal rate), or convert Opus audio into MP3, WAV, FLAC, M4A, AIFF, and more.
        </p>
      </div>

      <AudioFormatConverterWorkbench focusFormat="opus" />
    </div>
  );
}
