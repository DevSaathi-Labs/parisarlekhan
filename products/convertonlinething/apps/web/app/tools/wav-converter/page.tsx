import { StatusBadge } from "@/components/shared/StatusBadge";
import { AudioFormatConverterWorkbench } from "@/components/converter/AudioFormatConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "WAV Converter",
  description:
    "Convert supported audio formats to uncompressed RIFF/WAVE (PCM) or convert WAV files to MP3, FLAC, M4A, AIFF, OGG, and more.",
  alternates: { canonical: buildCanonicalUrl("/tools/wav-converter") },
  robots: { index: false, follow: true },
};

export default function WavConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="WAV Converter" path="/tools/wav-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            WAV Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Convert audio to uncompressed PCM WAV (default pcm_s16le) or convert WAV into other
          verified audio formats. Converting from lossy sources does not restore discarded detail.
        </p>
      </div>

      <AudioFormatConverterWorkbench focusFormat="wav" />
    </div>
  );
}
