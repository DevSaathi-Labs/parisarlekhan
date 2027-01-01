import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ImageConverterWorkbench } from "@/components/converter/ImageConverterWorkbench";

export const metadata = {
  title: "GIF Converter",
  description:
    "Convert supported still images to GIF and convert GIF files to JPG, PNG, WebP, TIFF or BMP with explicit frame selection and transparency handling.",
};

export default function GifConverterPage() {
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
            GIF Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Convert still images to GIF (256-colour indexed palette with 1-bit transparency) or export
          a selected frame from a GIF to PNG, JPG, WebP, TIFF or BMP. For video export or speed
          adjustments, use GIF to video or Change GIF speed.
        </p>
      </div>

      <ImageConverterWorkbench primaryFormat="gif" />
    </div>
  );
}
