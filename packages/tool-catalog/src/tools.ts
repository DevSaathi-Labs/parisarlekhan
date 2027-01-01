export type ToolCategory = "audio" | "video" | "image";

export type ToolStatus = "available" | "coming-soon" | "under-development";

export interface ToolDefinition {
  id: string;
  name: string;
  category: ToolCategory;
  group: "converter" | "tool";
  description: string;
  inputFormats: string[];
  outputFormats: string[];
  supportedOperations?: string[];
  supportedOptions: string[];
  status: ToolStatus;
  route: string;
  keywords: string[];
}

export const CATEGORY_META: Record<
  ToolCategory,
  { label: string; description: string; anchor: string }
> = {
  audio: {
    label: "Audio",
    description: "Cover art embedding, music videos, audio extraction and format conversion.",
    anchor: "audio",
  },
  video: {
    label: "Video",
    description: "Format converters and editing workflows for MP4, MKV, MOV, WebM and more.",
    anchor: "video",
  },
  image: {
    label: "Images",
    description: "Convert, resize, rotate, compress and transform standalone image files.",
    anchor: "image",
  },
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function makeConverter(
  category: ToolCategory,
  format: string,
  allFormats: string[],
): ToolDefinition {
  const lower = format.toLowerCase();
  const id = `${category}-convert-${slugify(format)}`;
  return {
    id,
    name: `${format} Converter`,
    category,
    group: "converter",
    description: `Convert ${category} files to and from ${format} format.`,
    inputFormats: allFormats.filter((f) => f !== format),
    outputFormats: [format],
    supportedOptions: ["Format conversion"],
    status: "coming-soon",
    route: `/tools#${id}`,
    keywords: [lower, `${lower} converter`, `convert ${lower}`, category],
  };
}

function makePlannedTool(
  category: ToolCategory,
  name: string,
  description: string,
  inputFormats: string[],
  outputFormats: string[],
  extraKeywords: string[] = [],
  route?: string,
): ToolDefinition {
  const id = `${category}-${slugify(name)}`;
  return {
    id,
    name,
    category,
    group: "tool",
    description,
    inputFormats,
    outputFormats,
    supportedOptions: [],
    status: "coming-soon",
    route: route ?? `/tools#${id}`,
    keywords: [name.toLowerCase(), category, ...extraKeywords],
  };
}

// Standalone media formats only — PDF and document formats belong exclusively to ParisarLekhan.
const VIDEO_FORMATS = ["MP4", "3GP", "AVI", "FLV", "MKV", "MOV", "WEBM", "WMV"];
const AUDIO_FORMATS = ["MP3", "AIFF", "ALAC", "AMR", "FLAC", "M4A", "M4R", "OGG", "OPUS", "WAV", "WMA"];
const IMAGE_FORMATS = ["JPG", "BMP", "GIF", "PNG", "TIFF", "WEBP"];

export const TOOLS: ToolDefinition[] = [
  // Primary active workflow
  {
    id: "add-image-to-mp3",
    name: "Add Image to MP3",
    category: "audio",
    group: "tool",
    description:
      "Turn your music and favourite image into an MP3 with album artwork or a shareable MP4 music video.",
    inputFormats: ["MP3", "JPG", "PNG", "GIF", "BMP", "WEBP", "TIFF", "HEIC", "PSD"],
    outputFormats: ["MP3", "MP4"],
    status: "available",
    route: "/tools/add-image-to-mp3",
    keywords: [
      "mp3",
      "cover art",
      "album art",
      "add image to mp3",
      "music video",
      "audio to video",
      "id3",
      "apic",
      "mp4",
    ],
    supportedOptions: [
      "Embed cover art (ID3v2.3 APIC + ID3v1)",
      "MP3 metadata editor",
      "MP4 music video (16:9, 9:16, 1:1)",
      "Duration presets",
      "Image positioning",
      "Zoom, pan, rotate, blur, pixelate & fade effects",
      "Background color fill",
    ],
  },

  // Audio tools (distinct from PDF operations)
  {
    id: "audio-converter",
    name: "Audio Converter",
    category: "audio",
    group: "converter",
    description:
      "Convert between capability-verified audio formats including MP3, WAV, FLAC, M4A, M4R, ALAC, AIFF, OGG, Opus, AMR and WMA.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: AUDIO_FORMATS,
    status: "available",
    route: "/tools/audio-converter",
    keywords: ["audio converter", "convert audio", "mp3", "wav", "flac", "m4a", "opus", "ogg"],
    supportedOptions: ["Capability-gated encoders/muxers", "Bitrate", "Sample rate", "Channels"],
  },
  {
    id: "video-converter",
    name: "Video Converter",
    category: "video",
    group: "converter",
    description:
      "Convert between capability-verified video containers including MP4, MKV, MOV, WebM, AVI, FLV, 3GP and WMV.",
    inputFormats: VIDEO_FORMATS,
    outputFormats: VIDEO_FORMATS,
    status: "under-development",
    route: "/tools/video-converter",
    keywords: ["video converter", "convert video", "mp4", "mkv", "mov", "webm", "avi", "flv", "3gp", "wmv"],
    supportedOptions: ["Capability-gated encoders/muxers", "Quality presets", "Resolution (no upscale)"],
  },
  {
    id: "audio-extract-audio-from-video",
    name: "Video to Audio",
    category: "audio",
    group: "tool",
    description:
      "Extract clean MP3, WAV, M4A, FLAC or OGG/Opus audio tracks from MP4, MOV, MKV, WebM and other videos.",
    inputFormats: VIDEO_FORMATS,
    outputFormats: ["MP3", "WAV", "M4A", "FLAC", "OGG"],
    supportedOperations: ["extract-audio", "trim", "audio-stream-select"],
    status: "available",
    route: "/tools/video-to-audio",
    keywords: [
      "video to audio",
      "video to mp3",
      "extract audio",
      "mp4 to mp3",
      "extract audio from video",
      "audio",
      "video",
    ],
    supportedOptions: [
      "MP3, WAV, M4A/AAC, FLAC, OGG/Opus (capability-gated)",
      "Bitrate & sample rate controls",
      "Mono / stereo / preserve channels",
      "Start & end trimming",
      "Multi-audio track selection",
    ],
  },
  {
    id: "audio-add-transition",
    name: "Add transition",
    category: "audio",
    group: "tool",
    description:
      "Add fade-in, fade-out, or smooth crossfade transitions between consecutive audio clips with selectable curves.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: ["MP3", "WAV", "M4A", "FLAC", "OGG"],
    supportedOperations: ["add-transition", "afade", "acrossfade"],
    status: "available",
    route: "/tools/add-transition",
    keywords: ["add transition", "fade in", "fade out", "crossfade", "audio transition", "audio"],
    supportedOptions: [
      "Fade in, fade out, fade both, or multi-clip crossfade (up to 10 clips)",
      "Selectable fade curves (linear, sine, log, exp)",
      "Duration validation against actual clip lengths",
    ],
  },
  {
    id: "audio-audio-to-video",
    name: "Audio to video",
    category: "audio",
    group: "tool",
    description:
      "Generate genuine audio-reactive waveform, frequency-bar, or spectrum MP4 videos from any audio clip.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: ["MP4"],
    supportedOperations: ["audio-visualizer"],
    status: "available",
    route: "/tools/audio-to-video",
    keywords: ["audio to video", "visualizer", "waveform video", "spectrum video", "mp3 to mp4"],
    supportedOptions: [
      "Waveform, frequency bars, or scrolling spectrum",
      "16:9, 9:16, 1:1 canvas (720p or 1080p)",
      "Custom background & wave colors",
    ],
  },
  {
    id: "audio-change-speed",
    name: "Change speed",
    category: "audio",
    group: "tool",
    description:
      "Speed up or slow down audio tracks (0.25×–4×) using FFmpeg atempo while preserving pitch by default.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: ["MP3", "WAV", "M4A", "FLAC", "OGG"],
    supportedOperations: ["change-audio-speed"],
    status: "available",
    route: "/tools/change-speed",
    keywords: ["change speed", "audio speed", "tempo", "speed up audio", "slow down audio"],
    supportedOptions: [
      "Presets: 0.5× to 2× plus custom 0.25×–4×",
      "Pitch preservation (atempo chain) or optional pitch shift",
      "Estimated output duration preview",
    ],
  },
  {
    id: "audio-compress-audio",
    name: "Compress audio",
    category: "audio",
    group: "tool",
    description:
      "Reduce MP3, M4A, Opus, or OGG file sizes with preset or custom bitrate targets and truthful size reporting.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: ["MP3", "M4A", "OPUS", "OGG"],
    supportedOperations: ["compress-audio"],
    status: "available",
    route: "/tools/compress-audio",
    keywords: ["compress audio", "compress mp3", "shrink audio", "reduce audio size", "audio"],
    supportedOptions: [
      "Presets: Smaller file, Balanced, High quality, Custom (32–320 kbps)",
      "MP3, M4A, Opus, or OGG output",
      "Optional sample rate & channel controls (preserves source by default)",
    ],
  },
  {
    id: "audio-cut-audio",
    name: "Cut audio",
    category: "audio",
    group: "tool",
    description:
      "Trim audio recordings to exact timestamps using sample-accurate FFmpeg trimming or fast stream copy.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: ["MP3", "WAV", "M4A", "FLAC", "OGG"],
    supportedOperations: ["cut-audio"],
    status: "available",
    route: "/tools/cut-audio",
    keywords: ["cut audio", "trim audio", "split audio", "audio cutter", "audio"],
    supportedOptions: [
      "Precise cut (atrim filter) or fast copy mode",
      "Start/end timestamp inputs synced with audio player",
      "MP3, WAV, M4A, FLAC, or OGG output",
    ],
  },
  {
    id: "audio-increase-volume",
    name: "Increase volume",
    category: "audio",
    group: "tool",
    description:
      "Boost audio safely with dB gain presets, peak normalization (-1 dBFS), or EBU R128 loudness normalization (LUFS).",
    inputFormats: AUDIO_FORMATS,
    outputFormats: ["MP3", "WAV", "M4A", "FLAC", "OGG"],
    supportedOperations: ["increase-volume", "peak-normalize", "loudness-normalize"],
    status: "available",
    route: "/tools/increase-volume",
    keywords: ["increase volume", "boost volume", "normalize audio", "loudnorm", "gain", "audio"],
    supportedOptions: [
      "Custom dB gain (-12 to +24 dB) with safety limiter",
      "Peak normalization (-1 dBFS ceiling)",
      "EBU R128 loudness normalization (-24 to -9 LUFS)",
    ],
  },
  {
    id: "audio-merge-audio",
    name: "Merge audio",
    category: "audio",
    group: "tool",
    description:
      "Join 2 to 20 audio tracks sequentially with reordering, gapless or silence-gap joining, and format normalization.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: ["MP3", "WAV", "M4A", "FLAC", "OGG"],
    supportedOperations: ["merge-audio"],
    status: "available",
    route: "/tools/merge-audio",
    keywords: ["merge audio", "join audio", "combine audio", "mp3 joiner", "concat audio"],
    supportedOptions: [
      "Up to 20 tracks with up/down reordering",
      "Gapless or configurable silence gap (0–10s)",
      "Optional loudness normalization (-14 LUFS)",
    ],
  },
  {
    id: "audio-mix-audio",
    name: "Mix audio",
    category: "audio",
    group: "tool",
    description:
      "Layer 2 to 10 audio tracks simultaneously with independent volume, mute, solo, stereo pan, and start delay.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: ["MP3", "WAV", "M4A", "FLAC", "OGG"],
    supportedOperations: ["mix-audio"],
    status: "available",
    route: "/tools/mix-audio",
    keywords: ["mix audio", "audio mixer", "layer audio", "overlay audio", "multi-track"],
    supportedOptions: [
      "Up to 10 simultaneous tracks",
      "Per-track volume (0–200%), mute, solo, pan & start delay",
      "Longest or shortest duration mode with clipping protection",
    ],
  },
  {
    id: "audio-remove-audio-from-video",
    name: "Remove audio from video",
    category: "audio",
    group: "tool",
    description:
      "Strip all audio tracks from a video to produce a silent MP4, MOV, MKV, or WebM using lossless video stream copy.",
    inputFormats: VIDEO_FORMATS,
    outputFormats: ["MP4", "MOV", "MKV", "WEBM"],
    supportedOperations: ["remove-audio-from-video"],
    status: "available",
    route: "/tools/remove-audio-from-video",
    keywords: ["remove audio", "mute video", "strip audio", "silent video", "remove audio from video"],
    supportedOptions: [
      "Lossless video stream copy (-c:v copy -an)",
      "MP4, MOV, MKV, or WebM container output",
      "FFprobe verification confirming zero audio streams",
    ],
  },
  {
    id: "audio-remove-noise",
    name: "Remove noise",
    category: "audio",
    group: "tool",
    description:
      "Reduce steady background hiss and hum using FFmpeg FFT denoising (afftdn) with light, balanced, strong, and custom presets.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: ["WAV", "FLAC", "MP3", "M4A", "OGG"],
    supportedOperations: ["remove-noise"],
    status: "available",
    route: "/tools/remove-noise",
    keywords: ["remove noise", "denoise audio", "background noise", "hiss", "afftdn"],
    supportedOptions: [
      "Presets: Light, Balanced, Strong, Custom",
      "Custom reduction (1–40 dB) & noise floor (-80 to -10 dB)",
      "Side-by-side original vs denoised audio preview",
    ],
  },
  {
    id: "audio-remove-silence",
    name: "Remove silence",
    category: "audio",
    group: "tool",
    description:
      "Automatically trim leading/trailing silence or strip prolonged silent pauses using FFmpeg silenceremove.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: ["MP3", "WAV", "M4A", "FLAC", "OGG"],
    supportedOperations: ["remove-silence"],
    status: "available",
    route: "/tools/remove-silence",
    keywords: ["remove silence", "trim silence", "strip silence", "dead air", "silenceremove", "audio"],
    supportedOptions: [
      "Trim edges only or remove all prolonged pauses",
      "Threshold (-60 to -10 dB) and minimum silence duration (0.1–10s)",
      "MP3, WAV, M4A, FLAC, or OGG output",
    ],
  },
  {
    id: "audio-repair-m4a",
    name: "Repair M4A",
    category: "audio",
    group: "tool",
    description:
      "Attempt recovery on damaged M4A files via lossless container remuxing with optional fallback audio decoding.",
    inputFormats: ["M4A"],
    outputFormats: ["M4A"],
    supportedOperations: ["repair-m4a-remux", "repair-m4a-reencode"],
    status: "available",
    route: "/tools/repair-m4a",
    keywords: ["repair m4a", "fix m4a", "corrupted m4a", "recover m4a", "m4a"],
    supportedOptions: [
      "Strategy A: Lossless container remux (+faststart)",
      "Strategy B: Optional decode & re-encode recovery",
      "Full FFprobe + null-decode verification",
    ],
  },

  // Audio converters
  {
    id: "audio-convert-mp3",
    name: "MP3 Converter",
    category: "audio",
    group: "converter",
    description:
      "Convert WAV, FLAC, AIFF, ALAC, M4A, OGG, OPUS, AMR and WMA to MP3, or convert MP3 to other supported formats.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: AUDIO_FORMATS,
    supportedOperations: ["convert-audio"],
    status: "under-development",
    route: "/tools/mp3-converter",
    keywords: ["mp3", "mp3 converter", "convert mp3", "wav to mp3", "flac to mp3", "m4a to mp3", "audio"],
    supportedOptions: [
      "Convert to MP3 or from MP3",
      "Bitrates: 128, 160, 192, 224, 256, 320 kbps (libmp3lame)",
      "Sample rate & mono/stereo controls with ID3v2.3 metadata preservation",
    ],
  },
  {
    id: "audio-convert-wav",
    name: "WAV Converter",
    category: "audio",
    group: "converter",
    description:
      "Convert supported audio formats to uncompressed PCM WAV (RIFF/WAVE) or convert WAV to MP3, FLAC, M4A, AIFF and more.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: AUDIO_FORMATS,
    supportedOperations: ["convert-audio"],
    status: "under-development",
    route: "/tools/wav-converter",
    keywords: ["wav", "wav converter", "mp3 to wav", "flac to wav", "pcm", "audio"],
    supportedOptions: [
      "Convert to WAV or from WAV",
      "PCM codecs: pcm_s16le (default), pcm_s24le, pcm_f32le",
      "Sample rate & mono/stereo controls",
    ],
  },
  {
    id: "audio-convert-flac",
    name: "FLAC Converter",
    category: "audio",
    group: "converter",
    description:
      "Convert WAV, AIFF, ALAC, MP3, M4A and other audio to lossless native FLAC, or convert FLAC to other supported formats.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: AUDIO_FORMATS,
    supportedOperations: ["convert-audio"],
    status: "under-development",
    route: "/tools/flac-converter",
    keywords: ["flac", "flac converter", "wav to flac", "flac to mp3", "flac to wav", "lossless", "audio"],
    supportedOptions: [
      "Convert to FLAC or from FLAC",
      "Lossless native FLAC encoder (no lossy bitrate controls)",
      "Sample rate, channel layout & Vorbis comment preservation",
    ],
  },
  {
    id: "audio-convert-aiff",
    name: "AIFF Converter",
    category: "audio",
    group: "converter",
    description:
      "Convert supported audio to uncompressed big-endian PCM AIFF, or convert AIFF to WAV, FLAC, MP3, M4A and more.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: AUDIO_FORMATS,
    supportedOperations: ["convert-audio"],
    status: "under-development",
    route: "/tools/aiff-converter",
    keywords: ["aiff", "aif", "aiff converter", "wav to aiff", "aiff to mp3", "aiff to wav", "audio"],
    supportedOptions: [
      "Convert to AIFF or from AIFF",
      "Big-endian PCM (pcm_s16be default, pcm_s24be candidate)",
      "Sample rate & mono/stereo controls",
    ],
  },
  {
    id: "audio-convert-alac",
    name: "ALAC Converter",
    category: "audio",
    group: "converter",
    description:
      "Convert supported audio to Apple Lossless (ALAC codec inside .m4a container), or convert ALAC to WAV, FLAC, MP3 and more.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: AUDIO_FORMATS,
    supportedOperations: ["convert-audio"],
    status: "under-development",
    route: "/tools/alac-converter",
    keywords: ["alac", "apple lossless", "alac converter", "flac to alac", "wav to alac", "alac to mp3", "audio"],
    supportedOptions: [
      "Convert to ALAC (.m4a container) or from ALAC",
      "Codec-aware inspection (distinguishes ALAC vs AAC inside .m4a)",
      "Sample rate, channel layout & MP4 tag preservation",
    ],
  },
  {
    id: "audio-convert-m4a",
    name: "M4A Converter",
    category: "audio",
    group: "converter",
    description:
      "Convert supported audio to M4A (AAC-LC inside MP4 container), or convert M4A (AAC or ALAC) to MP3, WAV, FLAC and more.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: AUDIO_FORMATS,
    supportedOperations: ["convert-audio"],
    status: "under-development",
    route: "/tools/m4a-converter",
    keywords: ["m4a", "m4a converter", "mp3 to m4a", "m4a to mp3", "m4a to wav", "aac", "audio"],
    supportedOptions: [
      "Convert to M4A (AAC) or from M4A",
      "Codec-aware inspection (distinguishes AAC vs ALAC inside .m4a)",
      "Bitrate, sample rate, channel & MP4 metadata preservation",
    ],
  },
  {
    id: "audio-convert-m4r",
    name: "M4R Converter",
    category: "audio",
    group: "converter",
    description:
      "Convert supported audio to AAC-based M4R ringtone format, or convert M4R ringtones to MP3, WAV, FLAC and M4A.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: AUDIO_FORMATS,
    supportedOperations: ["convert-audio"],
    status: "under-development",
    route: "/tools/m4r-converter",
    keywords: ["m4r", "m4r converter", "ringtone", "mp3 to m4r", "m4r to mp3", "iphone ringtone", "audio"],
    supportedOptions: [
      "Convert to M4R (AAC in MP4 container) or from M4R",
      "Duration warning when source exceeds 40s",
      "Links to Cut audio & Add transition for custom trimming/fades",
    ],
  },
  {
    id: "audio-convert-ogg",
    name: "OGG Converter",
    category: "audio",
    group: "converter",
    description:
      "Convert supported audio to Ogg Vorbis (.ogg), or convert OGG containers (Vorbis, Opus, FLAC) to MP3, WAV, FLAC and more.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: AUDIO_FORMATS,
    supportedOperations: ["convert-audio"],
    status: "under-development",
    route: "/tools/ogg-converter",
    keywords: ["ogg", "vorbis", "ogg converter", "mp3 to ogg", "wav to ogg", "ogg to mp3", "audio"],
    supportedOptions: [
      "Convert to Ogg Vorbis (libvorbis) or from OGG",
      "Codec-aware inspection (distinguishes Vorbis vs Opus inside .ogg)",
      "Bitrate, sample rate, channel & Vorbis comment preservation",
    ],
  },
  {
    id: "audio-convert-opus",
    name: "OPUS Converter",
    category: "audio",
    group: "converter",
    description:
      "Convert supported audio to Ogg Opus (.opus) using libopus, or convert Opus files to MP3, WAV, FLAC, M4A and more.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: AUDIO_FORMATS,
    supportedOperations: ["convert-audio"],
    status: "under-development",
    route: "/tools/opus-converter",
    keywords: ["opus", "opus converter", "mp3 to opus", "wav to opus", "opus to mp3", "ogg opus", "audio"],
    supportedOptions: [
      "Convert to Ogg Opus (strictly libopus) or from Opus",
      "Bitrate & mono/stereo controls",
      "48 kHz Opus stream validation via FFprobe",
    ],
  },
  {
    id: "audio-convert-amr",
    name: "AMR Converter",
    category: "audio",
    group: "converter",
    description:
      "Convert speech audio to AMR-NB (.amr, 8 kHz mono) when libopencore_amrnb is installed, or convert AMR files to WAV, MP3, FLAC and more.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: AUDIO_FORMATS,
    supportedOperations: ["convert-audio"],
    status: "under-development",
    route: "/tools/amr-converter",
    keywords: ["amr", "amr-nb", "amr converter", "wav to amr", "amr to mp3", "amr to wav", "speech", "audio"],
    supportedOptions: [
      "Convert to AMR-NB (8 kHz mono, 12.2 kbps) when libopencore_amrnb is available",
      "Convert from AMR to other verified audio formats",
      "Explicit mono speech-quality disclosure & download-to-play handling",
    ],
  },
  {
    id: "audio-convert-wma",
    name: "WMA Converter",
    category: "audio",
    group: "converter",
    description:
      "Convert supported audio to Windows Media Audio (wmav2 in ASF container), or convert WMA files to MP3, WAV, FLAC and more.",
    inputFormats: AUDIO_FORMATS,
    outputFormats: AUDIO_FORMATS,
    supportedOperations: ["convert-audio"],
    status: "under-development",
    route: "/tools/wma-converter",
    keywords: ["wma", "windows media audio", "wma converter", "mp3 to wma", "wma to mp3", "wma to wav", "audio"],
    supportedOptions: [
      "Convert to WMA (wmav2/wmav1 in ASF container) or from WMA",
      "Distinct encoder vs decoder capability profiles",
      "Bitrate, sample rate, channel & basic ASF tag preservation",
    ],
  },

  // Video tools (all 19 wired to unified VideoEditWorkbench + FFmpeg video-edit engine)
  { ...makePlannedTool("video", "Add audio", "Mix or replace the audio track of a video.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/add-audio" },
  { ...makePlannedTool("video", "Add background", "Place a video onto a custom solid or image background.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/add-background" },
  { ...makePlannedTool("video", "Add image", "Overlay a logo or image onto a video.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/add-image" },
  { ...makePlannedTool("video", "Add text", "Burn titles, captions or labels onto a video.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/add-text" },
  { ...makePlannedTool("video", "Add transition", "Insert smooth transitions between video clips.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/add-transition" },
  { ...makePlannedTool("video", "Add watermark", "Protect videos with a text or image watermark.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/add-watermark" },
  { ...makePlannedTool("video", "Blur video", "Apply a blur filter across a video or region.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/blur-video" },
  { ...makePlannedTool("video", "Brighten video", "Adjust brightness and contrast in video clips.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/brighten-video" },
  { ...makePlannedTool("video", "Change speed", "Speed up or slow down video playback.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/change-speed" },
  { ...makePlannedTool("video", "Compress video", "Reduce video file size while keeping quality.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/compress-video" },
  { ...makePlannedTool("video", "Cut video", "Trim or split start and end points of a video clip.", VIDEO_FORMATS, ["MP4"], ["split video", "trim video"]), status: "under-development", route: "/tools/video/cut-video" },
  { ...makePlannedTool("video", "Merge video", "Combine multiple video clips into one file.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/merge-video" },
  { ...makePlannedTool("video", "Resize video", "Change resolution and aspect ratio cleanly.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/resize-video" },
  { ...makePlannedTool("video", "Rotate video", "Rotate or flip video orientation.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/rotate-video" },
  { ...makePlannedTool("video", "Stabilize video", "Reduce camera shake in handheld footage.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/stabilize-video" },
  { ...makePlannedTool("video", "Increase volume", "Boost quiet audio inside a video file.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/increase-volume" },
  { ...makePlannedTool("video", "Split screen", "Place two videos side-by-side or stacked.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/split-screen" },
  { ...makePlannedTool("video", "Synchronize audio/video", "Shift audio offset to fix out-of-sync playback.", VIDEO_FORMATS, ["MP4"]), status: "under-development", route: "/tools/video/sync-av" },
  { ...makePlannedTool("video", "Repair MP4", "Attempt container recovery on damaged MP4 files.", ["MP4"], ["MP4"]), status: "under-development", route: "/tools/video/repair-mp4" },

  // Video converters (all wired to VideoFormatConverterWorkbench + shared convertVideo() engine)
  ...VIDEO_FORMATS.map((fmt) => {
    const slug = fmt.toLowerCase();
    return {
      ...makeConverter("video", fmt, VIDEO_FORMATS),
      status: "under-development" as ToolStatus,
      route: `/tools/${slug}-converter`,
      supportedOperations: ["convert-video"],
      supportedOptions: [
        `Convert to ${fmt} or from ${fmt}`,
        "Quality presets (Smaller, Balanced, Higher)",
        "Optional resolution downscale (never upscales)",
      ],
    };
  }),

  // Standalone image tools (image files only — no PDF)
  {
    id: "image-blur-image",
    name: "Blur image",
    category: "image",
    group: "tool",
    description:
      "Soften standalone raster images with adjustable Gaussian blur while preserving dimensions, alpha and color profiles.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["PNG", "WEBP", "JPG", "TIFF", "BMP", "GIF"],
    supportedOperations: ["gaussian-blur"],
    status: "under-development",
    route: "/tools/blur-image",
    keywords: ["blur", "blur image", "gaussian blur", "soften image", "image"],
    supportedOptions: [
      "Adjustable Gaussian blur strength (low/medium/high)",
      "Before/after comparison preview",
      "Alpha preservation & matte color flattening",
      "Optional metadata stripping",
    ],
  },
  {
    id: "image-brighten-image",
    name: "Brighten image",
    category: "image",
    group: "tool",
    description:
      "Adjust brightness/exposure and optional contrast for standalone images while preserving dimensions, alpha and color profiles.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["PNG", "WEBP", "JPG", "TIFF", "BMP", "GIF"],
    supportedOperations: ["brightness-contrast"],
    status: "under-development",
    route: "/tools/brighten-image",
    keywords: ["brighten", "brighten image", "exposure", "brightness", "contrast", "image"],
    supportedOptions: [
      "Brightness adjustment (-50 to +50, 0 neutral)",
      "Optional contrast adjustment (-50 to +50, 0 neutral)",
      "Before/after comparison preview",
      "Alpha preservation & ICC color profile policy",
    ],
  },
  {
    id: "image-change-gif-speed",
    name: "Change GIF speed",
    category: "image",
    group: "tool",
    description:
      "Speed up or slow down animated GIFs (0.25×–3×) by adjusting per-frame delays while preserving frames, transparency, and loop count.",
    inputFormats: ["GIF"],
    outputFormats: ["GIF"],
    supportedOperations: ["change-gif-speed"],
    status: "under-development",
    route: "/tools/change-gif-speed",
    keywords: ["change gif speed", "gif speed", "speed up gif", "slow down gif", "animated gif"],
    supportedOptions: [
      "Presets: 0.25×, 0.5×, 0.75×, 1×, 1.25×, 1.5×, 2×, 3×",
      "Centisecond delay rounding with 2 cs (20 ms) minimum clamp",
      "Preserve original loop count, loop forever, or play once",
    ],
  },
  {
    id: "image-change-background",
    name: "Change background",
    category: "image",
    group: "tool",
    description:
      "Replace photo backgrounds using local foreground segmentation and compositing (solid color, transparent PNG/WebP, or background image).",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["PNG", "WEBP", "JPG"],
    supportedOperations: ["change-background"],
    status: "under-development",
    route: "/tools/change-background",
    keywords: [
      "change background",
      "replace background",
      "background",
      "cutout",
      "segmentation",
      "image",
    ],
    supportedOptions: [
      "Solid color, transparent (PNG/WebP), or uploaded background image",
      "Edge feathering (0–8 px)",
      "Subject scale & X/Y offset",
      "Local ONNX provider required (docs/IMAGE_SEGMENTATION.md)",
    ],
  },
  {
    id: "image-remove-background",
    name: "Remove background",
    category: "image",
    group: "tool",
    description:
      "Isolate subjects onto a real transparent PNG or WebP using the shared local segmentation provider.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["PNG", "WEBP"],
    supportedOperations: ["remove-background"],
    status: "under-development",
    route: "/tools/remove-background",
    keywords: ["remove background", "transparent background", "cutout", "bg remover", "image"],
    supportedOptions: [
      "Transparent PNG or WebP output only",
      "Edge feathering (0–8 px)",
      "Checker / white / dark preview backdrop toggles",
      "Shared local ONNX provider required (docs/IMAGE_SEGMENTATION.md)",
    ],
  },
  {
    id: "image-compress-image",
    name: "Compress image",
    category: "image",
    group: "tool",
    description:
      "Optimize standalone image file sizes with format-aware JPEG, WebP, PNG, TIFF and GIF controls plus truthful byte-size reporting.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["JPG", "WEBP", "PNG", "TIFF", "BMP", "GIF"],
    supportedOperations: ["compress-image"],
    status: "under-development",
    route: "/tools/compress-image",
    keywords: ["compress image", "optimize image", "shrink image", "reduce image size", "image"],
    supportedOptions: [
      "Format-aware JPEG/WebP/PNG/TIFF/GIF controls",
      "Optional max-dimension resize",
      "Optional privacy metadata strip (keeps ICC)",
      "Real input vs output size reporting",
    ],
  },
  {
    id: "image-cut-image",
    name: "Cut image",
    category: "image",
    group: "tool",
    description:
      "Crop standalone images to exact pixel dimensions or aspect ratios while preserving alpha and color profiles.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["PNG", "WEBP", "JPG", "TIFF", "BMP", "GIF"],
    supportedOperations: ["crop-image"],
    status: "under-development",
    route: "/tools/cut-image",
    keywords: ["cut image", "crop image", "crop", "cut", "aspect ratio", "image"],
    supportedOptions: [
      "Aspect presets: Free, 1:1, 4:3, 3:2, 16:9, 9:16, Original",
      "Draggable crop box & exact pixel X/Y/Width/Height inputs",
      "EXIF orientation aware",
      "Alpha preservation & ICC color profile policy",
    ],
  },
  {
    id: "image-extract-from-video",
    name: "Extract from video",
    category: "image",
    group: "tool",
    description:
      "Extract a single still frame at a precise timestamp or a bounded interval sequence as a ZIP archive (PNG, JPG, or WebP).",
    inputFormats: VIDEO_FORMATS,
    outputFormats: ["PNG", "JPG", "WEBP", "ZIP"],
    supportedOperations: ["extract-single-frame", "extract-interval-zip"],
    status: "under-development",
    route: "/tools/extract-from-video",
    keywords: ["extract from video", "video to image", "screenshot video", "frames", "video frame"],
    supportedOptions: [
      "Single frame with accurate two-stage FFmpeg seeking",
      "Interval extraction with bounded cap (up to 60 frames) as ZIP",
      "PNG, JPG, or WebP output with quality control",
      "Video preview scrubber synced to timestamp",
    ],
  },
  {
    id: "image-gif-to-video",
    name: "GIF to video",
    category: "image",
    group: "tool",
    description:
      "Convert animated GIFs into H.264 MP4 videos with transparency flattening, bounded loop repeat, and 16:9/9:16/1:1 framing.",
    inputFormats: ["GIF"],
    outputFormats: ["MP4"],
    supportedOperations: ["gif-to-video"],
    status: "under-development",
    route: "/tools/gif-to-video",
    keywords: ["gif to video", "gif to mp4", "convert gif to mp4", "animated gif", "video"],
    supportedOptions: [
      "16:9, 9:16, 1:1 canvas (720p or 1080p)",
      "Fit with background color or fill/crop",
      "Transparency flattened onto chosen background color",
      "Match GIF timing or constant 24/30/60 fps",
      "Bounded loop repeat count (1–10)",
    ],
  },
  {
    id: "image-image-to-video",
    name: "Image to video",
    category: "image",
    group: "tool",
    description:
      "Turn a standalone still image into an H.264 MP4 clip with 16:9/9:16/1:1 canvas presets, fit/fill modes, and FFmpeg zoom/pan motion.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["MP4"],
    supportedOperations: ["image-to-video"],
    status: "under-development",
    route: "/tools/image-to-video",
    keywords: ["image to video", "photo to video", "jpg to mp4", "png to mp4", "ken burns"],
    supportedOptions: [
      "16:9, 9:16, 1:1 canvas (720p or 1080p)",
      "Fit with background color or fill/crop",
      "Duration presets (3–30s) or custom (1–60s)",
      "Static, zoom-in/out, pan left/right/up/down",
      "24, 30, or 60 fps (no audio track)",
    ],
  },
  {
    id: "image-merge-images",
    name: "Merge images",
    category: "image",
    group: "tool",
    description:
      "Combine multiple standalone images into a horizontal strip, vertical strip, or balanced grid (not PDF merge).",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["PNG", "WEBP", "JPG", "TIFF", "BMP", "GIF"],
    supportedOperations: ["merge-images"],
    status: "under-development",
    route: "/tools/merge-images",
    keywords: ["merge images", "combine images", "collage", "stitch images", "grid", "image"],
    supportedOptions: [
      "Up to 20 images (add, remove, reorder)",
      "Horizontal strip, vertical strip, or grid (auto/1–6 columns)",
      "Spacing/gap, outer padding & background/transparent fill",
      "Proportional fit (no stretching) & pre-flight pixel limits",
    ],
  },
  {
    id: "image-resize-image",
    name: "Resize image",
    category: "image",
    group: "tool",
    description:
      "Scale standalone images by exact pixels or percentage with Lanczos resampling and aspect-ratio lock enabled by default.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["PNG", "WEBP", "JPG", "TIFF", "BMP", "GIF"],
    supportedOperations: ["resize-image"],
    status: "under-development",
    route: "/tools/resize-image",
    keywords: ["resize", "resize image", "scale image", "dimensions", "image"],
    supportedOptions: [
      "Pixel width/height with aspect lock (default on)",
      "Percentage scaling (10%–400%)",
      "Fit, cover/crop, or explicit stretch (distortion warning)",
      "Alpha preservation & ICC color profile policy",
    ],
  },
  {
    id: "image-rotate-image",
    name: "Rotate image",
    category: "image",
    group: "tool",
    description:
      "Rotate standalone photos by 90°, 180°, or custom angles, or flip horizontally/vertically with EXIF-safe orientation.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["PNG", "WEBP", "JPG", "TIFF", "BMP", "GIF"],
    supportedOperations: ["rotate-image", "flip-image"],
    status: "under-development",
    route: "/tools/rotate-image",
    keywords: ["rotate", "rotate image", "flip image", "mirror", "orientation", "image"],
    supportedOptions: [
      "Rotate left 90°, right 90°, 180° & custom angle (-360° to +360°)",
      "Horizontal & vertical flip",
      "Transparent or solid corner fill",
      "EXIF orientation reset (prevents double rotation)",
    ],
  },
  {
    id: "image-watermark-image",
    name: "Watermark image",
    category: "image",
    group: "tool",
    description:
      "Apply custom text or transparent logo watermarks onto standalone images with position presets, scale and opacity.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["PNG", "WEBP", "JPG", "TIFF", "BMP", "GIF"],
    supportedOperations: ["watermark-text", "watermark-logo"],
    status: "under-development",
    route: "/tools/watermark-image",
    keywords: ["watermark", "watermark image", "logo watermark", "text watermark", "image"],
    supportedOptions: [
      "Text watermark (allowlisted fonts, size, color, opacity)",
      "Logo watermark (scale, opacity, transparency preserved)",
      "7 position presets & safe margin",
      "Output format selector & alpha flattening policy",
    ],
  },

  // Standalone image converters (no PDF)
  ...IMAGE_FORMATS.filter(
    (fmt) =>
      fmt !== "JPG" &&
      fmt !== "BMP" &&
      fmt !== "PNG" &&
      fmt !== "TIFF" &&
      fmt !== "WEBP" &&
      fmt !== "GIF",
  ).map((fmt) => makeConverter("image", fmt, IMAGE_FORMATS)),
  {
    id: "image-convert-gif",
    name: "GIF Converter",
    category: "image",
    group: "converter",
    description:
      "Convert supported still images to GIF (256-color palette) or export selected GIF frames to PNG, JPG, WebP, TIFF or BMP.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["GIF", "PNG", "JPG", "WEBP", "TIFF", "BMP"],
    supportedOperations: ["convert-image"],
    status: "under-development",
    route: "/tools/gif-converter",
    keywords: ["gif", "gif converter", "gif to png", "gif to jpg", "png to gif", "convert gif"],
    supportedOptions: [
      "Frame selector for multi-frame GIF",
      "1-bit alpha / matte color flattening",
      "256-color indexed GIF output",
    ],
  },
  {
    id: "image-convert-webp",
    name: "WEBP Converter",
    category: "image",
    group: "converter",
    description:
      "Convert supported standalone images to and from WebP with quality control, alpha preservation and frame selection.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["WEBP", "PNG", "JPG", "TIFF", "BMP", "GIF"],
    supportedOperations: ["convert-image"],
    status: "under-development",
    route: "/tools/webp-converter",
    keywords: ["webp", "webp converter", "webp to png", "webp to jpg", "png to webp", "convert webp"],
    supportedOptions: ["WebP quality (10–100)", "Alpha preservation", "Frame selector"],
  },
  {
    id: "image-convert-tiff",
    name: "TIFF Converter",
    category: "image",
    group: "converter",
    description:
      "Convert supported standalone images to and from TIFF with lossless LZW compression, alpha preservation and page selection.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["TIFF", "PNG", "JPG", "WEBP", "BMP", "GIF"],
    supportedOperations: ["convert-image"],
    status: "under-development",
    route: "/tools/tiff-converter",
    keywords: ["tiff", "tif", "tiff converter", "tiff to png", "tiff to jpg", "convert tiff"],
    supportedOptions: ["Lossless LZW compression", "Alpha & ICC preservation", "Page selector"],
  },
  {
    id: "image-convert-png",
    name: "PNG Converter",
    category: "image",
    group: "converter",
    description:
      "Convert supported standalone images to lossless PNG (preserving transparency) or convert PNG to other formats.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["PNG", "JPG", "WEBP", "TIFF", "BMP", "GIF"],
    supportedOperations: ["convert-image"],
    status: "under-development",
    route: "/tools/png-converter",
    keywords: ["png", "png converter", "jpg to png", "png to jpg", "convert png", "transparent"],
    supportedOptions: ["Lossless PNG encoding", "Alpha preservation", "Frame/page selector"],
  },
  {
    id: "image-convert-bmp",
    name: "BMP Converter",
    category: "image",
    group: "converter",
    description:
      "Convert supported standalone images to and from uncompressed BMP with explicit matte-color alpha flattening.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["BMP", "PNG", "JPG", "WEBP", "TIFF", "GIF"],
    supportedOperations: ["convert-image"],
    status: "under-development",
    route: "/tools/bmp-converter",
    keywords: ["bmp", "bitmap", "bmp converter", "png to bmp", "bmp to jpg", "convert bmp"],
    supportedOptions: ["Uncompressed RGB output", "Matte color alpha flattening", "Frame/page selector"],
  },
  {
    id: "image-convert-jpg",
    name: "JPG Converter",
    category: "image",
    group: "converter",
    description:
      "Convert supported standalone image formats to and from JPG with quality control and explicit alpha flattening.",
    inputFormats: IMAGE_FORMATS,
    outputFormats: ["JPG", "PNG", "WEBP", "TIFF", "BMP", "GIF"],
    supportedOperations: ["convert-image"],
    status: "under-development",
    route: "/tools/jpg-converter",
    keywords: ["jpg", "jpeg", "jpg converter", "png to jpg", "jpg to png", "convert jpg"],
    supportedOptions: ["JPG quality (10–100)", "Matte color alpha flattening", "Frame/page selector"],
  },
];

export function getToolById(id: string): ToolDefinition | undefined {
  return TOOLS.find((tool) => tool.id === id);
}

export function getToolsByCategory(category: ToolCategory): ToolDefinition[] {
  return TOOLS.filter((tool) => tool.category === category);
}

export function searchTools(query: string, category?: ToolCategory): ToolDefinition[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized && !category) return TOOLS;

  return TOOLS.filter((tool) => {
    if (category && tool.category !== category) return false;
    if (!normalized) return true;
    const haystack = [
      tool.name,
      tool.description,
      tool.category,
      ...tool.keywords,
      ...tool.inputFormats,
      ...tool.outputFormats,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalized);
  });
}
