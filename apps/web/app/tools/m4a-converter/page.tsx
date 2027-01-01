import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { AudioFormatConverterWorkbench } from "@/components/converter/AudioFormatConverterWorkbench";

export const metadata = {
  title: "M4A Converter",
  description:
    "Convert MP3, WAV, FLAC, AIFF, OGG, OPUS, and more to M4A (AAC-LC), or convert M4A files (AAC or ALAC) to other verified audio formats.",
};

export default function M4aConverterPage() {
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
