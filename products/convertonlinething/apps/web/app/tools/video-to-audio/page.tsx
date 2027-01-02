import { StatusBadge } from "@/components/shared/StatusBadge";
import { VideoToAudioWorkbench } from "@/components/converter/VideoToAudioWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Video to Audio",
  description:
    "Extract clean MP3, WAV, M4A, FLAC or OGG/Opus audio tracks from MP4, MOV, MKV, WebM and other videos.",
  alternates: { canonical: buildCanonicalUrl("/tools/video-to-audio") },
};

export default function VideoToAudioPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Video to Audio" path="/tools/video-to-audio" />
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
