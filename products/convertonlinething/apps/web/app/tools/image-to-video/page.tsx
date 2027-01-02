import { StatusBadge } from "@/components/shared/StatusBadge";
import { ImageToVideoWorkbench } from "@/components/converter/ImageToVideoWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Image to video",
  description:
    "Turn a standalone image into a short H.264 MP4 video clip with aspect ratio presets, fit/fill modes, background color, and FFmpeg zoom/pan motion presets.",
  alternates: { canonical: buildCanonicalUrl("/tools/image-to-video") },
  robots: { index: false, follow: true },
};

export default function ImageToVideoPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Image to video" path="/tools/image-to-video" />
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
