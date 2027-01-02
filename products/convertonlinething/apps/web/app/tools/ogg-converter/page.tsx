import { StatusBadge } from "@/components/shared/StatusBadge";
import { AudioFormatConverterWorkbench } from "@/components/converter/AudioFormatConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "OGG Converter",
  description:
    "Convert WAV, MP3, FLAC, M4A, AIFF, OPUS, and more to Ogg Vorbis (.ogg), or convert OGG files (Vorbis, Opus, FLAC) to other verified formats.",
  alternates: { canonical: buildCanonicalUrl("/tools/ogg-converter") },
  robots: { index: false, follow: true },
};

export default function OggConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="OGG Converter" path="/tools/ogg-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            OGG Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Convert supported audio to Ogg Vorbis using `libvorbis`, or inspect and convert existing
          `.ogg` containers (Vorbis, Opus, or FLAC) to other verified audio formats.
        </p>
      </div>

      <AudioFormatConverterWorkbench focusFormat="ogg" />
    </div>
  );
}
