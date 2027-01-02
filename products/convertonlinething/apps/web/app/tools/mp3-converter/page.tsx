import { StatusBadge } from "@/components/shared/StatusBadge";
import { AudioFormatConverterWorkbench } from "@/components/converter/AudioFormatConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "MP3 Converter",
  description:
    "Convert WAV, FLAC, AIFF, ALAC, M4A, OGG, OPUS, AMR, and WMA audio to MP3, or convert MP3 to other verified formats.",
  alternates: { canonical: buildCanonicalUrl("/tools/mp3-converter") },
  robots: { index: false, follow: true },
};

export default function Mp3ConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="MP3 Converter" path="/tools/mp3-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            MP3 Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Convert supported audio files to MP3 using libmp3lame (128–320 kbps), or convert MP3 to
          other verified audio formats via the shared conversion engine.
        </p>
      </div>

      <AudioFormatConverterWorkbench focusFormat="mp3" />
    </div>
  );
}
