import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ImageToVideoWorkbench } from "@/components/converter/ImageToVideoWorkbench";

export const metadata = {
  title: "Image to video",
  description:
    "Turn a standalone image into a short H.264 MP4 video clip with aspect ratio presets, fit/fill modes, background color, and FFmpeg zoom/pan motion presets.",
};

export default function ImageToVideoPage() {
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
            Image to video
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Turn a still image into a compatible H.264 MP4 clip with 16:9, 9:16 or 1:1 framing,
          fit/fill scaling, custom duration, and real FFmpeg zoom/pan motion presets.
        </p>
      </div>

      <ImageToVideoWorkbench />
    </div>
  );
}
