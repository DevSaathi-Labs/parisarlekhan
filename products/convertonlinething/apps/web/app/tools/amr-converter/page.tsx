import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { AudioFormatConverterWorkbench } from "@/components/converter/AudioFormatConverterWorkbench";

export const metadata = {
  title: "AMR Converter",
  description:
    "Convert supported audio to speech-grade AMR-NB (.amr, 8 kHz mono) when libopencore_amrnb is installed, or convert AMR files to MP3, WAV, FLAC, and more.",
};

export default function AmrConverterPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <Link
          href="/tools?category=audio"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[#FA500F] mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Audio tools
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            AMR Converter
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          AMR-NB (`.amr`) is a speech-oriented 8 kHz mono format requiring `libopencore_amrnb` in
          FFmpeg. Stereo inputs are downmixed to mono for AMR output, and full-fidelity music
          detail will be reduced. Browsers generally cannot play AMR natively.
        </p>
      </div>

      <AudioFormatConverterWorkbench focusFormat="amr" />
    </div>
  );
}
