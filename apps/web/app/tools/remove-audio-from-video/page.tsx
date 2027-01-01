import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { RemoveAudioFromVideoWorkbench } from "@/components/converter/RemoveAudioFromVideoWorkbench";

export const metadata = {
  title: "Remove audio from video",
  description:
    "Strip all audio tracks from a video to produce a silent MP4, MOV, MKV, or WebM with lossless video stream copy.",
};

export default function RemoveAudioFromVideoPage() {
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
            Remove audio from video
          </h1>
          <StatusBadge status="available" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Produce a completely silent video using lossless video stream copy (`-c:v copy -an`) with
          no video quality loss.
        </p>
      </div>

      <RemoveAudioFromVideoWorkbench />
    </div>
  );
}
