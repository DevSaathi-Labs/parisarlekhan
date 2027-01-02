import { StatusBadge } from "@/components/shared/StatusBadge";
import { RemoveNoiseWorkbench } from "@/components/converter/RemoveNoiseWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Remove noise",
  description:
    "Reduce background hiss and hum in audio recordings using FFmpeg FFT denoising (afftdn) with light, balanced, strong, and custom presets.",
  alternates: { canonical: buildCanonicalUrl("/tools/remove-noise") },
};

export default function RemoveNoisePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Remove noise" path="/tools/remove-noise" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Remove noise
          </h1>
          <StatusBadge status="available" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Reduce steady background hiss and hum using FFmpeg FFT denoising (DSP filtering, not AI
          speech separation) with side-by-side original and denoised playback.
        </p>
      </div>

      <RemoveNoiseWorkbench />
    </div>
  );
}
