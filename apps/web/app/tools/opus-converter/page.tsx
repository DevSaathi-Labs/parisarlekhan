import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { AudioFormatConverterWorkbench } from "@/components/converter/AudioFormatConverterWorkbench";

export const metadata = {
  title: "OPUS Converter",
  description:
    "Convert WAV, MP3, FLAC, M4A, AIFF, OGG, and more to Ogg Opus (.opus) using libopus, or convert Opus files to other verified formats.",
};

export default function OpusConverterPage() {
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
            OPUS Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Convert supported audio to modern low-bitrate Ogg Opus (`.opus`) strictly using `libopus`
          (48 kHz internal rate), or convert Opus audio into MP3, WAV, FLAC, M4A, AIFF, and more.
        </p>
      </div>

      <AudioFormatConverterWorkbench focusFormat="opus" />
    </div>
  );
}
