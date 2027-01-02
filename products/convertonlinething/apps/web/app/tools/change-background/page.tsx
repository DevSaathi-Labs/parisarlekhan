import { StatusBadge } from "@/components/shared/StatusBadge";
import { ChangeBackgroundWorkbench } from "@/components/converter/ChangeBackgroundWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Change background",
  description:
    "Replace photo backgrounds with a solid color, transparency, or a custom background image.",
  alternates: { canonical: buildCanonicalUrl("/tools/change-background") },
  robots: { index: false, follow: true },
};

export default function ChangeBackgroundPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Change background" path="/tools/change-background" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Change background
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Isolate the subject using local foreground segmentation and composite it onto a solid
          colour, transparent canvas (PNG/WebP), or uploaded background image. No photos are sent to
          third-party APIs.
        </p>
      </div>

      <ChangeBackgroundWorkbench />
    </div>
  );
}
