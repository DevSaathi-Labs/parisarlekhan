import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ChangeGifSpeedWorkbench } from "@/components/converter/ChangeGifSpeedWorkbench";

export const metadata = {
  title: "Change GIF speed",
  description:
    "Speed up or slow down animated GIFs from 0.25× to 3× while preserving frame order, transparency, and loop count.",
};

export default function ChangeGifSpeedPage() {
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
            Change GIF speed
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Adjust playback speed (0.25× to 3×) of animated GIFs by rewriting per-frame GIF89a
          centisecond delays without dropping frames.
        </p>
      </div>

      <ChangeGifSpeedWorkbench />
    </div>
  );
}
