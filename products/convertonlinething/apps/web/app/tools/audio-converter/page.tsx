import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { MediaConverterWorkbench } from "@/components/converter/MediaConverterWorkbench";

export const metadata = {
  title: "Audio Converter",
  description:
    "Convert audio files between MP3, WAV, FLAC, M4A, M4R, ALAC, AIFF, OGG, Opus, AMR and WMA (capability-gated by installed FFmpeg).",
};

export default function AudioConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <Link
          href="/tools"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--brand-primary)] mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to all tools
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Audio Converter
          </h1>
          <StatusBadge status="available" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Convert between verified audio formats with optional bitrate, sample rate and channel settings.
        </p>
      </div>

      <MediaConverterWorkbench kind="audio" />
    </div>
  );
}
