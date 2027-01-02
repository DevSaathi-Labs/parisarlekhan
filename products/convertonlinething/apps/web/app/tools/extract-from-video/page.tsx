import { StatusBadge } from "@/components/shared/StatusBadge";
import { ExtractFromVideoWorkbench } from "@/components/converter/ExtractFromVideoWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Extract from video",
  description:
    "Extract a still frame at any timestamp or save a sequence of frames as PNG, JPG, or WebP.",
  alternates: { canonical: buildCanonicalUrl("/tools/extract-from-video") },
  robots: { index: false, follow: true },
};

export default function ExtractFromVideoPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Extract from video" path="/tools/extract-from-video" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Extract from video
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Capture still images from supported video files — either one frame at a precise timestamp
          or a bounded interval sequence packaged in a ZIP archive. Not for PDF/document extraction.
        </p>
      </div>

      <ExtractFromVideoWorkbench />
    </div>
  );
}
