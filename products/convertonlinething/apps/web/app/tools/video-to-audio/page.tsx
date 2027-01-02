import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { VideoToAudioWorkbench } from "@/components/converter/VideoToAudioWorkbench";

export const metadata = {
  title: "Video to Audio",
  description:
    "Extract clean MP3, WAV, M4A, FLAC or OGG/Opus audio tracks from MP4, MOV, MKV, WebM and other videos.",
};

export default function VideoToAudioPage() {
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
            Video to Audio
          </h1>
          <StatusBadge status="available" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Extract the audio track from supported video files into MP3, WAV, M4A/AAC, FLAC or OGG/Opus with optional trimming and audio settings.
        </p>
      </div>

      <VideoToAudioWorkbench />
    </div>
  );
}
