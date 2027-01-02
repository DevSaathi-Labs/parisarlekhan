import type { EffectSettings } from "@convertonlinething/shared";

function toFfmpegHexColor(hex: string): string {
  return `0x${hex.replace("#", "")}`;
}

export interface VideoFilterOptions {
  width: number;
  height: number;
  fps: number;
  durationSeconds: number;
  backgroundColor: string;
  imagePosition?: "center" | "top" | "bottom" | "left" | "right";
  effect: EffectSettings;
}

function getPadCoords(position: VideoFilterOptions["imagePosition"]): string {
  switch (position) {
    case "top":
      return "(ow-iw)/2:0";
    case "bottom":
      return "(ow-iw)/2:oh-ih";
    case "left":
      return "0:(oh-ih)/2";
    case "right":
      return "ow-iw:(oh-ih)/2";
    case "center":
    default:
      return "(ow-iw)/2:(oh-ih)/2";
  }
}

/**
 * Builds an FFmpeg video filter chain for a single normalized image.
 * Always preserves aspect ratio and fills exposed canvas area with backgroundColor.
 *
 * Note: FFmpeg `xfade` is intentionally reserved for future multi-image/multi-segment
 * workflows; single-image transitions use genuine FFmpeg `fade` filters.
 */
export function buildVideoFilterChain(opts: VideoFilterOptions): string {
  const {
    width,
    height,
    fps,
    durationSeconds,
    backgroundColor,
    imagePosition = "center",
    effect,
  } = opts;
  const bg = toFfmpegHexColor(backgroundColor);
  const totalFrames = Math.max(1, Math.round(durationSeconds * fps));
  const effDur = Math.min(durationSeconds, Math.max(0.5, effect.durationSeconds));

  const fitAndPad = `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:${getPadCoords(imagePosition)}:color=${bg},setsar=1`;

  switch (effect.type) {
    case "none":
      return `${fitAndPad},format=yuv420p`;

    case "zoom": {
      const zMax = Math.min(2.0, Math.max(1.05, effect.zoomLevel));
      const zExpr =
        effect.zoomDirection === "in"
          ? `min(1+(${(zMax - 1).toFixed(3)})*on/${totalFrames},${zMax.toFixed(3)})`
          : `max(${zMax.toFixed(3)}-(${(zMax - 1).toFixed(3)})*on/${totalFrames},1.0)`;

      const xExpr =
        effect.zoomOrigin === "left"
          ? "0"
          : effect.zoomOrigin === "right"
            ? "iw-iw/zoom"
            : "(iw-iw/zoom)/2";

      return `${fitAndPad},zoompan=z='${zExpr}':x='${xExpr}':y='(ih-ih/zoom)/2':d=1:s=${width}x${height}:fps=${fps},format=yuv420p`;
    }

    case "pan": {
      const zPan = 1.15;
      const progress = `on/${totalFrames}`;
      let xExpr = "(iw-iw/zoom)/2";
      let yExpr = "(ih-ih/zoom)/2";
      if (effect.panDirection === "left") xExpr = `(iw-iw/zoom)*(1-${progress})`;
      if (effect.panDirection === "right") xExpr = `(iw-iw/zoom)*(${progress})`;
      if (effect.panDirection === "up") yExpr = `(ih-ih/zoom)*(1-${progress})`;
      if (effect.panDirection === "down") yExpr = `(ih-ih/zoom)*(${progress})`;

      return `${fitAndPad},zoompan=z=${zPan}:x='${xExpr}':y='${yExpr}':d=1:s=${width}x${height}:fps=${fps},format=yuv420p`;
    }

    case "rotate": {
      const radians = ((effect.rotateAngle * Math.PI) / 180).toFixed(6);
      // Scale inside first, rotate with expanded canvas background fill, then refit cleanly.
      return `${fitAndPad},rotate=${radians}:ow=rotw(${radians}):oh=roth(${radians}):c=${bg},${fitAndPad},format=yuv420p`;
    }

    case "blur": {
      // Genuine animated transition using blend between blurred and sharp streams.
      const blurDur = effDur.toFixed(2);
      const blurAmount = 16;
      const expr =
        effect.blurDirection === "blur-to-clear"
          ? `min(1\\,T/${blurDur})`
          : `max(0\\,1-T/${blurDur})`;
      return `${fitAndPad},split[sharp][toblur];[toblur]gblur=sigma=${blurAmount}[blurred];[blurred][sharp]blend=all_expr='A*(1-${expr})+B*(${expr})',format=yuv420p`;
    }

    case "pixelate": {
      // Genuine animated transition between pixelated and sharp streams.
      const pixDur = effDur.toFixed(2);
      const expr =
        effect.pixelateDirection === "pixelate-to-clear"
          ? `min(1\\,T/${pixDur})`
          : `max(0\\,1-T/${pixDur})`;
      const downW = Math.max(16, Math.round(width / 24));
      const downH = Math.max(16, Math.round(height / 24));
      return `${fitAndPad},split[sharp][topix];[topix]scale=${downW}:${downH}:flags=neighbor,scale=${width}:${height}:flags=neighbor[pixelated];[pixelated][sharp]blend=all_expr='A*(1-${expr})+B*(${expr})',format=yuv420p`;
    }

    case "fade": {
      const fadeDur = effDur.toFixed(2);
      const fadeIn = `fade=t=in:st=0:d=${fadeDur}:color=${bg}`;
      const fadeOutStart = Math.max(0, durationSeconds - effDur).toFixed(2);
      const fadeOut = `fade=t=out:st=${fadeOutStart}:d=${fadeDur}:color=${bg}`;
      if (effect.fadeDirection === "both") {
        return `${fitAndPad},${fadeIn},${fadeOut},format=yuv420p`;
      }
      if (effect.fadeDirection === "out") {
        return `${fitAndPad},${fadeOut},format=yuv420p`;
      }
      return `${fitAndPad},${fadeIn},format=yuv420p`;
    }
  }
}
