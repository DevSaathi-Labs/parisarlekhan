import { StatusBadge } from "@/components/shared/StatusBadge";
import { AddTransitionWorkbench } from "@/components/converter/AddTransitionWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Add transition",
  description:
    "Apply smooth fade-in, fade-out, or consecutive crossfade transitions between audio clips using FFmpeg afade and acrossfade.",
  alternates: { canonical: buildCanonicalUrl("/tools/add-transition") },
};

export default function AddTransitionPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Add transition" path="/tools/add-transition" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Add transition
          </h1>
          <StatusBadge status="available" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Add fade-in, fade-out, or seamless crossfade transitions between consecutive audio clips
          with selectable fade curves and duration validation.
        </p>
      </div>

      <AddTransitionWorkbench />
    </div>
  );
}
