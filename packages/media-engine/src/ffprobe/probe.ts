import { runBinary } from "../ffmpeg/runner";

export interface ProbeStream {
  index?: number;
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  sample_rate?: string;
  channels?: number;
  bit_rate?: string;
  tags?: Record<string, string>;
  disposition?: {
    attached_pic?: number;
  };
}

export interface ProbeOutput {
  format?: {
    format_name?: string;
    duration?: string;
    bit_rate?: string;
    size?: string;
    tags?: Record<string, string>;
  };
  streams?: ProbeStream[];
}

export async function probeMedia(
  filePath: string,
  options: { ffprobePath?: string; timeoutMs?: number } = {},
): Promise<ProbeOutput> {
  const ffprobePath = options.ffprobePath ?? process.env.FFPROBE_PATH ?? "ffprobe";
  const result = await runBinary(
    ffprobePath,
    [
      "-v",
      "error",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      filePath,
    ],
    { timeoutMs: options.timeoutMs ?? 20_000 },
  );

  let parsed: ProbeOutput;
  try {
    parsed = JSON.parse(result.stdout) as ProbeOutput;
  } catch {
    throw new Error("Could not parse media inspection output.");
  }

  // Detect obvious encryption/DRM markers without misclassifying corrupt files.
  const tags = parsed.format?.tags ?? {};
  const hasEncryptionTag = Object.keys(tags).some((k) =>
    ["encryption", "encr", "drm", "widevine", "playready", "fairplay"].includes(k.toLowerCase()),
  );
  if (hasEncryptionTag) {
    throw new Error("Encrypted or DRM-protected media files are not supported.");
  }

  return parsed;
}
