import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { CompressAudioWorkbench } from "@/components/converter/CompressAudioWorkbench";

export const metadata = {
  title: "Compress audio",
  description:
    "Reduce audio file size with preset or custom bitrate controls across MP3, M4A, Opus, and OGG while preserving metadata.",
};

export default function CompressAudioPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <Link
          href="/tools?category=audio"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--brand-terracotta)] mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Audio tools
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Compress audio
          </h1>
          <StatusBadge status="available" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Shrink audio files using smaller, balanced, high-quality, or custom bitrate targets with
          honest before/after size reporting.
        </p>
      </div>

      <CompressAudioWorkbench />
    </div>
  );
}
