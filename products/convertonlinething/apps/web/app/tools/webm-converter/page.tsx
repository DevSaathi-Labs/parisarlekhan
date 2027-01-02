import { StatusBadge } from "@/components/shared/StatusBadge";
import { VideoFormatConverterWorkbench } from "@/components/converter/VideoFormatConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "WEBM Converter",
  description: "Convert supported videos to and from WebM (VP9/Opus) open web format.",
  alternates: { canonical: buildCanonicalUrl("/tools/webm-converter") },
  robots: { index: false, follow: true },
};

export default function WebmConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="WEBM Converter" path="/tools/webm-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">WEBM Converter</h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">Convert video files to and from VP9/Opus WebM for modern web playback.</p>
      </div>
      <VideoFormatConverterWorkbench focusFormat="webm" />
    </div>
  );
}
