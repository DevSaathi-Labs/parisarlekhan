import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { CompressImageWorkbench } from "@/components/converter/CompressImageWorkbench";

export const metadata = {
  title: "Compress image",
  description:
    "Optimize standalone image file sizes with format-aware JPEG, WebP, PNG, TIFF and GIF controls plus truthful size reporting.",
};

export default function CompressImagePage() {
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
            Compress image
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Format-aware optimization for JPEG, WebP, PNG, TIFF and GIF with real input/output byte comparisons and explicit metadata/resize choices.
        </p>
      </div>

      <CompressImageWorkbench />
    </div>
  );
}
