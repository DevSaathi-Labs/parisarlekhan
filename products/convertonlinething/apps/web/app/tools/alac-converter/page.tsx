import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { AudioFormatConverterWorkbench } from "@/components/converter/AudioFormatConverterWorkbench";

export const metadata = {
  title: "ALAC — Apple Lossless Converter",
  description:
    "Convert WAV, FLAC, AIFF, MP3, M4A, and more to Apple Lossless (ALAC inside .m4a), or convert ALAC files to other verified audio formats.",
};

export default function AlacConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <Link
          href="/tools?category=audio"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[#FA500F] mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Audio tools
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            ALAC — Apple Lossless
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          ALAC is a lossless audio codec stored inside an MP4/M4A container (`.m4a`). Convert
          supported audio to genuine ALAC, or inspect and convert existing ALAC files to other
          verified formats.
        </p>
      </div>

      <AudioFormatConverterWorkbench focusFormat="alac" />
    </div>
  );
}
