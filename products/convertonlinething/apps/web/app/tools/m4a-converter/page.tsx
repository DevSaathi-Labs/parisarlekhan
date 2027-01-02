import { StatusBadge } from "@/components/shared/StatusBadge";
import { AudioFormatConverterWorkbench } from "@/components/converter/AudioFormatConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "M4A Converter",
  description:
    "Convert MP3, WAV, FLAC, AIFF, OGG, OPUS, and more to M4A (AAC-LC), or convert M4A files (AAC or ALAC) to other verified audio formats.",
  alternates: { canonical: buildCanonicalUrl("/tools/m4a-converter") },
  robots: { index: false, follow: true },
};

export default function M4aConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="M4A Converter" path="/tools/m4a-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            M4A Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Convert supported audio to M4A (AAC-LC inside MP4 container with `+faststart`), or
          convert existing M4A files (inspecting actual AAC vs ALAC codec via FFprobe) to other
          verified formats.
        </p>
      </div>

      <AudioFormatConverterWorkbench focusFormat="m4a" />
    </div>
  );
}
