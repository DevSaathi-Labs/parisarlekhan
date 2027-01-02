import { StatusBadge } from "@/components/shared/StatusBadge";
import { AudioFormatConverterWorkbench } from "@/components/converter/AudioFormatConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "WMA Converter",
  description:
    "Convert MP3, WAV, FLAC, M4A, AIFF, OGG, and more to Windows Media Audio (WMA v2 inside ASF container), or convert WMA files to other verified formats.",
  alternates: { canonical: buildCanonicalUrl("/tools/wma-converter") },
  robots: { index: false, follow: true },
};

export default function WmaConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="WMA Converter" path="/tools/wma-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            WMA Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Convert supported audio to Windows Media Audio (`wmav2` default inside ASF container), or
          convert existing WMA files (v1, v2, Pro, or Lossless when FFmpeg supports decoding) to
          other verified formats. DRM-protected WMA files cannot be converted, and browsers do not
          play WMA natively.
        </p>
      </div>

      <AudioFormatConverterWorkbench focusFormat="wma" />
    </div>
  );
}
