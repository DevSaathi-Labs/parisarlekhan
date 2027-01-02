import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ChangeBackgroundWorkbench } from "@/components/converter/ChangeBackgroundWorkbench";

export const metadata = {
  title: "Change background",
  description:
    "Replace photo backgrounds using local foreground/background segmentation and ImageMagick compositing (solid color, transparent PNG/WebP, or uploaded background image).",
};

export default function ChangeBackgroundPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <Link
          href="/tools"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--brand-primary)] mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to all tools
        </Link>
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
