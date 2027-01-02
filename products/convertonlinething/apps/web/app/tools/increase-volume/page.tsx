import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { IncreaseVolumeWorkbench } from "@/components/converter/IncreaseVolumeWorkbench";

export const metadata = {
  title: "Increase volume",
  description:
    "Boost audio gain in dB, peak normalize to -1 dBFS, or loudness normalize (EBU R128 LUFS) with clipping prevention.",
};

export default function IncreaseVolumePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <Link
          href="/tools?category=audio"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--brand-terracotta)] mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Audio tools
        </Link>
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
