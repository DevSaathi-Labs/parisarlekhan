import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { VideoFormatConverterWorkbench } from "@/components/converter/VideoFormatConverterWorkbench";

export const metadata = {
  title: "MP4 Converter",
  description: "Convert supported videos to H.264/AAC MP4 or convert MP4 to other verified video containers.",
};

export default function Mp4ConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <Link href="/tools?category=video" className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[#0042FF] mb-3">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Video tools
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">MP4 Converter</h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">Convert video files to and from H.264/AAC MP4 with `+faststart` streaming optimization.</p>
      </div>
      <VideoFormatConverterWorkbench focusFormat="mp4" />
    </div>
  );
}
