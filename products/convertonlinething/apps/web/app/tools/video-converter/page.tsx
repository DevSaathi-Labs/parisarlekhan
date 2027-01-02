import { MediaConverterWorkbench } from "@/components/converter/MediaConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Video Converter",
  description:
    "Convert videos between MP4, MKV, MOV, WebM, AVI, FLV, 3GP and WMV.",
  alternates: { canonical: buildCanonicalUrl("/tools/video-converter") },
  robots: { index: false, follow: true },
};

export default function VideoConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div>
        <ToolBreadcrumbs current="Video Converter" path="/tools/video-converter" />
        <h1 className="text-2xl sm:text-4xl font-bold tracking-[-0.03em] text-[var(--text-primary)]">
          Video Converter
        </h1>
        <p className="mt-2 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Convert between MP4, MKV, MOV, WebM, AVI, FLV, 3GP and WMV cleanly.
        </p>
      </div>

      <MediaConverterWorkbench kind="video" />
    </div>
  );
}
