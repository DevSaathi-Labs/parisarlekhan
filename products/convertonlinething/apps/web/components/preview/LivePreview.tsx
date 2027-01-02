"use client";

import type {
  ConversionMode,
  EffectSettings,
  ImagePosition,
  VideoPresetId,
} from "@convertonlinething/shared";
import { sanitizeMediaUrl } from "@/lib/safe-url";

interface LivePreviewProps {
  mode: ConversionMode;
  imageUrl: string | null;
  audioUrl: string | null;
  preset: VideoPresetId;
  imagePosition?: ImagePosition;
  backgroundColor: string;
  effect: EffectSettings;
}

const POSITION_CLASSES: Record<ImagePosition, string> = {
  center: "items-center justify-center",
  top: "items-start justify-center",
  bottom: "items-end justify-center",
  left: "items-center justify-start",
  right: "items-center justify-end",
};

const ASPECT_CLASSES: Record<VideoPresetId, string> = {
  "16:9": "aspect-video",
  "9:16": "aspect-[9/16] max-h-[340px] mx-auto",
  "1:1": "aspect-square max-h-[300px] mx-auto",
};

export function LivePreview({
  mode,
  imageUrl,
  audioUrl,
  preset,
  imagePosition = "center",
  backgroundColor,
  effect,
}: LivePreviewProps) {
  let transform = "none";
  let transformOrigin = "center center";

  if (mode === "music-video") {
    if (effect.type === "zoom") {
      transform = `scale(${effect.zoomDirection === "in" ? effect.zoomLevel : 1.05})`;
      transformOrigin =
        effect.zoomOrigin === "left"
          ? "left center"
          : effect.zoomOrigin === "right"
            ? "right center"
            : "center center";
    } else if (effect.type === "rotate") {
      transform = `rotate(${effect.rotateAngle}deg)`;
    } else if (effect.type === "pan") {
      const shift =
        effect.panDirection === "left"
          ? "translateX(-4%) scale(1.12)"
          : effect.panDirection === "right"
            ? "translateX(4%) scale(1.12)"
            : effect.panDirection === "up"
              ? "translateY(-4%) scale(1.12)"
              : "translateY(4%) scale(1.12)";
      transform = shift;
    }
  }

  const filter =
    mode === "music-video" && effect.type === "blur" ? "blur(3px)" : "none";

  const isAdvancedEffect =
    mode === "music-video" && (effect.type === "pixelate" || effect.type === "blur");

  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Live preview</h2>
        <span className="rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
          {mode === "embed-cover" ? "Cover art (1:1)" : `${preset} · ${effect.type}`}
        </span>
      </div>

      <div
        className={`relative w-full overflow-hidden rounded-xl border border-[var(--border-color)] flex ${
          mode === "embed-cover"
            ? "aspect-square max-h-[280px] mx-auto items-center justify-center"
            : `${ASPECT_CLASSES[preset]} ${POSITION_CLASSES[imagePosition]}`
        }`}
        style={{ backgroundColor }}
      >
        {sanitizeMediaUrl(imageUrl) ? (
          <img
            src={sanitizeMediaUrl(imageUrl)}
            alt="Live layout preview"
            className="max-h-full max-w-full object-contain transition-transform duration-300"
            style={{ transform, transformOrigin, filter }}
          />
        ) : (
          <span className="text-xs text-white/70 px-4 text-center">
            Upload an image to preview layout and aspect ratio
          </span>
        )}
      </div>

      {sanitizeMediaUrl(audioUrl) && (
        <audio controls src={sanitizeMediaUrl(audioUrl)} className="w-full h-9" preload="metadata" />
      )}

      <p className="text-[11px] text-[var(--text-secondary)]">
        {isAdvancedEffect
          ? "Preview is approximate. Full animated blur and pixelation transitions are rendered accurately by native FFmpeg."
          : "Live preview runs in your browser; final output is rendered authoritatively by native FFmpeg and ImageMagick."}
      </p>
    </div>
  );
}
