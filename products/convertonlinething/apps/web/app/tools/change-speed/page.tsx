import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ChangeAudioSpeedWorkbench } from "@/components/converter/ChangeAudioSpeedWorkbench";

export const metadata = {
  title: "Change speed",
  description:
    "Speed up or slow down audio files from 0.25× to 4× using FFmpeg's atempo filter while preserving pitch.",
};

export default function ChangeAudioSpeedPage() {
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
            Change speed
          </h1>
          <StatusBadge status="available" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Slow down or speed up audio tracks (0.25× to 4×) with pitch preservation enabled by
          default.
        </p>
      </div>

      <ChangeAudioSpeedWorkbench />
    </div>
  );
}
