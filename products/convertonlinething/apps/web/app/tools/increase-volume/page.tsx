import { StatusBadge } from "@/components/shared/StatusBadge";
import { IncreaseVolumeWorkbench } from "@/components/converter/IncreaseVolumeWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Increase volume",
  description:
    "Boost audio gain in dB, peak normalize to -1 dBFS, or loudness normalize (EBU R128 LUFS) with clipping prevention.",
  alternates: { canonical: buildCanonicalUrl("/tools/increase-volume") },
};

export default function IncreaseVolumePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Increase volume" path="/tools/increase-volume" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Increase volume
          </h1>
          <StatusBadge status="available" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Make quiet audio louder safely using dB gain with limiting, peak normalization, or EBU
          R128 loudness normalization.
        </p>
      </div>

      <IncreaseVolumeWorkbench />
    </div>
  );
}
