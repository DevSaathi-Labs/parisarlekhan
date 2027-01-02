import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ImageConverterWorkbench } from "@/components/converter/ImageConverterWorkbench";

export const metadata = {
  title: "TIFF Converter",
  description:
    "Convert supported standalone image formats to and from TIFF with lossless LZW compression, alpha preservation and page selection.",
};

export default function TiffConverterPage() {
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
            TIFF Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Convert standalone images to lossless LZW TIFF (preserving alpha and ICC profiles) or export a selected page from a multi-page TIFF to PNG, JPG, WebP, BMP or GIF.
        </p>
      </div>

      <ImageConverterWorkbench primaryFormat="tiff" />
    </div>
  );
}
