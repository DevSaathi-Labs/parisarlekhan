import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VIDEO_EDIT_OPERATIONS, type VideoEditOperation } from "@convertonlinething/shared";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { VideoEditWorkbench } from "@/components/converter/VideoEditWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

const VIDEO_TOOL_META: Record<VideoEditOperation, { title: string; description: string }> = {
  "add-audio": { title: "Add audio", description: "Mix or replace the audio track of a video." },
  "add-background": { title: "Add background", description: "Place a video onto a custom solid color canvas (16:9, 9:16, 1:1)." },
  "add-image": { title: "Add image", description: "Overlay a logo or image onto a video." },
  "add-text": { title: "Add text", description: "Burn titles, captions, or labels onto a video." },
  "add-transition": { title: "Add transition", description: "Insert a smooth fade transition between two video clips." },
  "add-watermark": { title: "Add watermark", description: "Protect videos with a semi-transparent text watermark." },
  "blur-video": { title: "Blur video", description: "Apply an adjustable blur filter across a video." },
  "brighten-video": { title: "Brighten video", description: "Adjust brightness and contrast in video clips." },
  "change-speed": { title: "Change speed", description: "Speed up or slow down video playback (0.25×–4×)." },
  "compress-video": { title: "Compress video", description: "Reduce video file size using H.264 CRF compression." },
  "cut-video": { title: "Cut video", description: "Trim start and end points of a video clip." },
  "merge-video": { title: "Merge video", description: "Combine multiple video clips sequentially into one MP4." },
  "resize-video": { title: "Resize video", description: "Change video resolution cleanly with even dimensions." },
  "rotate-video": { title: "Rotate video", description: "Rotate 90°/180° or flip video orientation horizontally/vertically." },
  "stabilize-video": { title: "Stabilize video", description: "Reduce camera shake in handheld footage using FFmpeg deshake." },
  "increase-volume": { title: "Increase volume", description: "Boost or loudness-normalize audio inside a video without re-encoding video." },
  "split-screen": { title: "Split screen", description: "Place two videos side-by-side or stacked vertically." },
  "sync-av": { title: "Synchronize audio/video", description: "Shift audio offset to fix out-of-sync playback losslessly." },
  "repair-mp4": { title: "Repair MP4", description: "Attempt container recovery on damaged MP4 files." },
};

const LIVE_VIDEO_OPS = new Set<VideoEditOperation>([
  "add-audio",
  "add-background",
  "add-image",
  "add-text",
  "add-transition",
  "add-watermark",
  "blur-video",
  "brighten-video",
  "change-speed",
  "compress-video",
  "cut-video",
  "merge-video",
  "resize-video",
  "rotate-video",
  "stabilize-video",
  "increase-volume",
  "split-screen",
  "sync-av",
  "repair-mp4",
]);

export function generateStaticParams() {
  return VIDEO_EDIT_OPERATIONS.map((operation) => ({ operation }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ operation: string }>;
}): Promise<Metadata> {
  const { operation } = await params;
  if (!(operation in VIDEO_TOOL_META)) return {};
  const op = operation as VideoEditOperation;
  const meta = VIDEO_TOOL_META[op];
  return {
    title: meta.title,
    description: meta.description,
    alternates: {
      canonical: buildCanonicalUrl(`/tools/video/${operation}`),
    },
    ...(LIVE_VIDEO_OPS.has(op) ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function VideoEditToolPage({
  params,
}: {
  params: Promise<{ operation: string }>;
}) {
  const { operation } = await params;
  if (!(operation in VIDEO_TOOL_META)) notFound();
  const op = operation as VideoEditOperation;
  const meta = VIDEO_TOOL_META[op];

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current={meta.title} path={`/tools/video/${op}`} />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            {meta.title}
          </h1>
          {!LIVE_VIDEO_OPS.has(op) && <StatusBadge status="under-development" />}
        </div>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
          {meta.description}
        </p>
      </div>

      <VideoEditWorkbench operation={op} />
    </div>
  );
}
