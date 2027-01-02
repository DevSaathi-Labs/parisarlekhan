import Link from "next/link";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { AudioFormatConverterWorkbench } from "@/components/converter/AudioFormatConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "M4R Converter",
  description:
    "Convert MP3, WAV, FLAC, M4A, and other audio to AAC-based M4R ringtone format, or convert M4R files to MP3, WAV, FLAC, and more.",
  alternates: { canonical: buildCanonicalUrl("/tools/m4r-converter") },
  robots: { index: false, follow: true },
};

export default function M4rConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="M4R Converter" path="/tools/m4r-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            M4R Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Convert supported audio to AAC-encoded M4R ringtone files (MPEG-4 container), or convert
          M4R files to MP3, WAV, FLAC, and M4A. Need to trim or fade first? Use{" "}
          <Link href="/tools/cut-audio" className="text-[#FA500F] hover:underline">
            Cut audio
          </Link>{" "}
          or{" "}
          <Link href="/tools/add-transition" className="text-[#FA500F] hover:underline">
            Add transition
          </Link>
          .
        </p>
      </div>

      <AudioFormatConverterWorkbench focusFormat="m4r" />
    </div>
  );
}
