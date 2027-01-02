import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AddImageToMp3Workbench } from "@/components/converter/AddImageToMp3Workbench";

export const metadata = {
  title: "Add Image to MP3",
  description:
    "Give your music a visual identity. Add cover artwork to an MP3 or turn your audio and image into a shareable MP4 video.",
};

export default function AddImageToMp3Page() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--brand-primary)] mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to home
        </Link>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Add Image to MP3
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Give your music a visual identity. Add cover artwork to an MP3 or turn your audio and image into a shareable MP4 video.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-secondary)]">
            Loading converter...
          </div>
        }
      >
        <AddImageToMp3Workbench />
      </Suspense>
    </div>
  );
}
