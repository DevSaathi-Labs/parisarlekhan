import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { RepairM4aWorkbench } from "@/components/converter/RepairM4aWorkbench";

export const metadata = {
  title: "Repair M4A",
  description:
    "Attempt to repair damaged M4A audio files via lossless FFmpeg container remuxing with optional decode-and-reencode recovery.",
};

export default function RepairM4aPage() {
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
            Repair M4A
          </h1>
          <StatusBadge status="available" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Rebuild damaged M4A containers losslessly first, with optional fallback decoding to
          recover as much valid audio as possible.
        </p>
      </div>

      <RepairM4aWorkbench />
    </div>
  );
}
