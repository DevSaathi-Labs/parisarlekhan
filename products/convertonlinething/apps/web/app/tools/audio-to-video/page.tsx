import { StatusBadge } from "@/components/shared/StatusBadge";
import { AudioToVideoWorkbench } from "@/components/converter/AudioToVideoWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "Audio to video",
  description:
    "Generate audio-reactive waveform, frequency-bar, or scrolling spectrum MP4 videos from any audio track.",
  alternates: { canonical: buildCanonicalUrl("/tools/audio-to-video") },
};

export default function AudioToVideoPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="Audio to video" path="/tools/audio-to-video" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Audio to video
          </h1>
          <StatusBadge status="available" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          Turn an audio clip into an H.264/AAC MP4 with genuine FFmpeg waveform, frequency-bar, or
          scrolling spectrum visualizations.
        </p>
      </div>

      <AudioToVideoWorkbench />
    </div>
  );
}
