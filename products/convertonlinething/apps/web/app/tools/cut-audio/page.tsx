import { StatusBadge } from "@/components/shared/StatusBadge";
import { CutAudioWorkbench } from "@/components/converter/CutAudioWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Cut audio",
  description:
    "Trim audio files to exact timestamps using sample-accurate FFmpeg trimming or fast stream copy.",
  alternates: { canonical: buildCanonicalUrl("/tools/cut-audio") },
};

export default function CutAudioPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Cut audio" path="/tools/cut-audio" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Cut audio
          </h1>
          <StatusBadge status="available" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Trim sections from audio recordings with precise timestamp accuracy or fast packet-copy
          mode.
        </p>
      </div>

      <CutAudioWorkbench />
    </div>
  );
}
