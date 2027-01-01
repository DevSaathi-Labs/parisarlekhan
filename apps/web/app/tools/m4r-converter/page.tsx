import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { AudioFormatConverterWorkbench } from "@/components/converter/AudioFormatConverterWorkbench";

export const metadata = {
  title: "M4R Converter",
  description:
    "Convert MP3, WAV, FLAC, M4A, and other audio to AAC-based M4R ringtone format, or convert M4R files to MP3, WAV, FLAC, and more.",
};

export default function M4rConverterPage() {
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
