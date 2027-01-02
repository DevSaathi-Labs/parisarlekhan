import { StatusBadge } from "@/components/shared/StatusBadge";
import { RemoveSilenceWorkbench } from "@/components/converter/RemoveSilenceWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Remove silence",
  description:
    "Automatically trim leading/trailing silence or strip prolonged silent pauses from audio files using FFmpeg silenceremove.",
  alternates: { canonical: buildCanonicalUrl("/tools/remove-silence") },
};

export default function RemoveSilencePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Remove silence" path="/tools/remove-silence" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Remove silence
          </h1>
          <StatusBadge status="available" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Clean up recordings by trimming silent edges or removing prolonged pauses below a
          configurable dB threshold.
        </p>
      </div>

      <RemoveSilenceWorkbench />
    </div>
  );
}
