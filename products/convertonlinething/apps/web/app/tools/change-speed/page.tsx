import { StatusBadge } from "@/components/shared/StatusBadge";
import { ChangeAudioSpeedWorkbench } from "@/components/converter/ChangeAudioSpeedWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Change speed",
  description:
    "Speed up or slow down audio files from 0.25× to 4× using FFmpeg's atempo filter while preserving pitch.",
  alternates: { canonical: buildCanonicalUrl("/tools/change-speed") },
};

export default function ChangeAudioSpeedPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Change speed" path="/tools/change-speed" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Change speed
          </h1>
          <StatusBadge status="available" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Slow down or speed up audio tracks (0.25× to 4×) with pitch preservation enabled by
          default.
        </p>
      </div>

      <ChangeAudioSpeedWorkbench />
    </div>
  );
}
