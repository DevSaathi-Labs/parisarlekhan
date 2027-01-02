import { StatusBadge } from "@/components/shared/StatusBadge";
import { AudioFormatConverterWorkbench } from "@/components/converter/AudioFormatConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "FLAC Converter",
  description:
    "Convert WAV, AIFF, ALAC, MP3, M4A, OGG, and more to lossless native FLAC, or convert FLAC into other verified audio formats.",
  alternates: { canonical: buildCanonicalUrl("/tools/flac-converter") },
  robots: { index: false, follow: true },
};

export default function FlacConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="FLAC Converter" path="/tools/flac-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            FLAC Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Convert audio to lossless native FLAC (preserving Vorbis comments and sample accuracy), or
          convert FLAC into MP3, WAV, M4A, AIFF, OGG, OPUS, and more. Converting from lossy sources
          cannot restore discarded detail.
        </p>
      </div>

      <AudioFormatConverterWorkbench focusFormat="flac" />
    </div>
  );
}
