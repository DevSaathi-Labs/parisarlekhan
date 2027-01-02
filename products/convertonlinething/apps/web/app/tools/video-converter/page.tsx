import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MediaConverterWorkbench } from "@/components/converter/MediaConverterWorkbench";

export const metadata = {
  title: "Video Converter",
  description:
    "Convert videos between MP4, MKV, MOV, WebM, AVI, FLV, 3GP and WMV.",
};

export default function VideoConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div>
        <Link
          href="/tools?category=video"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[#FA500F] transition-colors mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Video tools
        </Link>
        <h1 className="text-2xl sm:text-4xl font-bold tracking-[-0.03em] text-[var(--text-primary)]">
          Video Converter
        </h1>
        <p className="mt-2 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Convert between MP4, MKV, MOV, WebM, AVI, FLV, 3GP and WMV cleanly.
        </p>
      </div>

      <MediaConverterWorkbench kind="video" />
    </div>
  );
}
