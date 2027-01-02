import { StatusBadge } from "@/components/shared/StatusBadge";
import { VideoFormatConverterWorkbench } from "@/components/converter/VideoFormatConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "MP4 Converter",
  description: "Convert supported videos to H.264/AAC MP4 or convert MP4 to other verified video containers.",
  alternates: { canonical: buildCanonicalUrl("/tools/mp4-converter") },
  robots: { index: false, follow: true },
};

export default function Mp4ConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="MP4 Converter" path="/tools/mp4-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">MP4 Converter</h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">Convert video files to and from H.264/AAC MP4 with `+faststart` streaming optimization.</p>
      </div>
      <VideoFormatConverterWorkbench focusFormat="mp4" />
    </div>
  );
}
