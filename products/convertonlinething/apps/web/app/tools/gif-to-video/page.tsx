import { StatusBadge } from "@/components/shared/StatusBadge";
import { GifToVideoWorkbench } from "@/components/converter/GifToVideoWorkbench";
import { ToolBreadcrumbs } from "@/components/shared/ToolBreadcrumbs";
import { buildCanonicalUrl } from "@/lib/seo";

export const metadata = {
  title: "GIF to video",
  description:
    "Convert animated GIFs into compatible H.264 MP4 videos with transparency flattening, aspect ratio framing, bounded loop count, and preserved timing.",
  alternates: { canonical: buildCanonicalUrl("/tools/gif-to-video") },
  robots: { index: false, follow: true },
};

export default function GifToVideoPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div>
        <ToolBreadcrumbs current="GIF to video" path="/tools/gif-to-video" />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            GIF to video
          </h1>
          <StatusBadge status="under-development" />
        </div>
        <p className="mt-1.5 max-w-2xl text-sm sm:text-base text-[var(--text-secondary)]">
          Turn animated GIFs into smooth, compatible H.264 MP4 videos with transparency flattened
          onto your chosen background colour, bounded loop repeats, and 16:9, 9:16 or 1:1 framing.
        </p>
      </div>

      <GifToVideoWorkbench />
    </div>
  );
}
