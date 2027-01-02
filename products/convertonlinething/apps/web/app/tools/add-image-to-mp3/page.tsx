import { Suspense } from "react";
import { AddImageToMp3Workbench } from "@/components/converter/AddImageToMp3Workbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Add Image to MP3",
  description:
    "Give your music a visual identity. Add cover artwork to an MP3 or turn your audio and image into a shareable MP4 video.",
  alternates: { canonical: buildCanonicalUrl("/tools/add-image-to-mp3") },
};

export default function AddImageToMp3Page() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Add Image to MP3" path="/tools/add-image-to-mp3" />
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
          Add Image to MP3
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-[15px] leading-relaxed text-[var(--text-secondary)]">
          Embed cover artwork into an MP3 or turn your audio and image into a shareable MP4 video.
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
