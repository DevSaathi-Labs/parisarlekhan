import { StatusBadge } from "@/components/shared/StatusBadge";
import { VideoFormatConverterWorkbench } from "@/components/converter/VideoFormatConverterWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "AVI Converter",
  description: "Convert supported videos to and from AVI container.",
  alternates: { canonical: buildCanonicalUrl("/tools/avi-converter") },
  robots: { index: false, follow: true },
};

export default function AviConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="AVI Converter" path="/tools/avi-converter" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">AVI Converter</h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">Convert video files to and from MPEG-4/MP3 AVI container.</p>
      </div>
      <VideoFormatConverterWorkbench focusFormat="avi" />
    </div>
  );
}
