import { StatusBadge } from "@/components/shared/StatusBadge";
import { RepairM4aWorkbench } from "@/components/converter/RepairM4aWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Repair M4A",
  description:
    "Attempt to repair damaged M4A audio files via lossless FFmpeg container remuxing with optional decode-and-reencode recovery.",
  alternates: { canonical: buildCanonicalUrl("/tools/repair-m4a") },
};

export default function RepairM4aPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Repair M4A" path="/tools/repair-m4a" />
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
