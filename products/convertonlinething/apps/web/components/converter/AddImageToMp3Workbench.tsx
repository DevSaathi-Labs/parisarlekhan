"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Film, Music, ShieldAlert, X } from "lucide-react";
import {
  FIXED_DURATION_SECONDS,
  formatDuration,
  VIDEO_PRESETS,
  type AddImageToMp3Options,
  type ConversionMode,
  type EffectSettings,
  type ImagePosition,
  type Mp3MetadataInput,
  type VideoPresetId,
} from "@convertonlinething/shared";
import { useConversionJob } from "@/hooks/useConversionJob";
import { deleteJob, inspectMediaFile } from "@/lib/api-client";
import {
  validateAudioSelection,
  validateImageSelection,
  validatePairSize,
} from "@/lib/file-validation";
import { MediaUploadCard } from "@/components/upload/MediaUploadCard";
import { MetadataEditor } from "@/components/converter/MetadataEditor";
import { EffectPicker } from "@/components/effects/EffectPicker";
import { LivePreview } from "@/components/preview/LivePreview";
import { ResultPanel } from "@/components/preview/ResultPanel";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { Button } from "@/components/shared/Button";

const PROGRESS_STEPS = [
  { id: "validating", label: "Validate" },
  { id: "uploading", label: "Upload" },
  { id: "preparing", label: "Prepare" },
  { id: "processing", label: "Process" },
  { id: "finalizing", label: "Finalize" },
  { id: "completed", label: "Done" },
] as const;

const INITIAL_EFFECT: EffectSettings = {
  type: "none",
  zoomDirection: "in",
  zoomOrigin: "center",
  zoomLevel: 1.2,
  panDirection: "left",
  rotateAngle: 45,
  blurDirection: "blur-to-clear",
  pixelateDirection: "pixelate-to-clear",
  fadeDirection: "in",
  durationSeconds: 3,
};

export function AddImageToMp3Workbench() {
  const searchParams = useSearchParams();
  const initialModeParam = searchParams.get("mode");
  const initialMode: ConversionMode =
    initialModeParam === "music-video" ? "music-video" : "embed-cover";

  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const [audioError, setAudioError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [audioDuration, setAudioDuration] = useState<number | null>(null);
  const [imageSummary, setImageSummary] = useState<string | undefined>(undefined);

  const [mode, setMode] = useState<ConversionMode>(initialMode);
  const [metadata, setMetadata] = useState<Mp3MetadataInput>({});
  const [preset, setPreset] = useState<VideoPresetId>("16:9");
  const [imagePosition, setImagePosition] = useState<ImagePosition>("center");
  const [durationMode, setDurationMode] = useState<"full" | "fixed">("full");
  const [fixedDuration, setFixedDuration] = useState<number>(10);
  const [backgroundColor, setBackgroundColor] = useState("#000000");
  const [effect, setEffect] = useState<EffectSettings>(INITIAL_EFFECT);

  const jobState = useConversionJob();

  // Revoke object URLs on change/unmount.
  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  const pairSizeError = useMemo(() => {
    const res = validatePairSize(audioFile, imageFile);
    return res.valid ? null : res.error ?? null;
  }, [audioFile, imageFile]);

  const handleSelectAudio = (file: File) => {
    const check = validateAudioSelection(file);
    if (!check.valid) {
      setAudioError(check.error ?? "Invalid MP3 file.");
      return;
    }
    setAudioError(null);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const url = URL.createObjectURL(file);
    setAudioFile(file);
    setAudioUrl(url);
    setAudioDuration(null);

    // Best-effort browser duration read before server inspection.
    const audioEl = new Audio(url);
    audioEl.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
        setAudioDuration(audioEl.duration);
      }
    });

    // Server inspection to prepopulate ID3 tags when available.
    void inspectMediaFile(file, "audio")
      .then((res) => {
        if (res.kind === "audio") {
          setAudioDuration(res.audio.durationSeconds);
          setMetadata((prev) => ({
            title: prev.title || res.audio.metadata.title || "",
            artist: prev.artist || res.audio.metadata.artist || "",
            album: prev.album || res.audio.metadata.album || "",
            year: prev.year || res.audio.metadata.year || "",
            genre: prev.genre || res.audio.metadata.genre || "",
            track: prev.track || res.audio.metadata.track || "",
          }));
        }
      })
      .catch(() => {
        // Non-blocking: authoritative validation also runs on /v1/jobs.
      });
  };

  const handleSelectImage = (file: File) => {
    const check = validateImageSelection(file);
    if (!check.valid) {
      setImageError(check.error ?? "Invalid image file.");
      return;
    }
    setImageError(null);
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageFile(file);
    setImageUrl(URL.createObjectURL(file));
    setImageSummary(
      check.isRawCandidate
        ? "RAW candidate — decoder support verified on upload"
        : undefined,
    );

    void inspectMediaFile(file, "image")
      .then((res) => {
        if (res.kind === "image") {
          setImageSummary(`${res.image.format} · ${res.image.width} × ${res.image.height}`);
        }
      })
      .catch(() => {
        // Non-blocking: authoritative validation runs on /v1/jobs.
      });
  };

  const handleConvert = async () => {
    if (!audioFile || !imageFile || pairSizeError) return;

    const options: AddImageToMp3Options =
      mode === "embed-cover"
        ? {
            mode: "embed-cover",
            metadata,
            backgroundColor,
          }
        : {
            mode: "music-video",
            metadata,
            video: {
              preset,
              imagePosition,
              durationMode,
              fixedDurationSeconds: durationMode === "fixed" ? fixedDuration : undefined,
              backgroundColor,
              effect,
            },
          };

    await jobState.start(audioFile, imageFile, options);
  };

  const handleConvertAnother = () => {
    jobState.reset();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setAudioFile(null);
    setImageFile(null);
    setAudioUrl(null);
    setImageUrl(null);
    setAudioDuration(null);
    setImageSummary(undefined);
    setMetadata({});
  };

  const handleDeleteNow = async () => {
    if (jobState.job?.id) {
      await deleteJob(jobState.job.id, jobState.job.downloadToken).catch(() => {});
    }
    handleConvertAnother();
  };

  const canConvert =
    Boolean(audioFile) &&
    Boolean(imageFile) &&
    !audioError &&
    !imageError &&
    !pairSizeError &&
    !jobState.isWorking;

  if (jobState.stage === "completed" && jobState.job?.output) {
    return (
      <ResultPanel
        job={jobState.job}
        coverPreviewUrl={imageUrl}
        onConvertAnother={handleConvertAnother}
        onDeleteNow={handleDeleteNow}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Two mandatory upload cards */}
      <div className="grid gap-5 md:grid-cols-2">
        <MediaUploadCard
          kind="audio"
          title="MP3 Audio File"
          accept=".mp3,audio/mpeg"
          helperText=".mp3 · Combined max 200 MiB"
          file={audioFile}
          previewUrl={audioUrl}
          error={audioError}
          disabled={jobState.isWorking}
          metaSummary={
            audioDuration ? `Duration: ${formatDuration(audioDuration)}` : undefined
          }
          onSelect={handleSelectAudio}
          onRemove={() => {
            if (audioUrl) URL.revokeObjectURL(audioUrl);
            setAudioFile(null);
            setAudioUrl(null);
            setAudioDuration(null);
            setAudioError(null);
          }}
        />

        <MediaUploadCard
          kind="image"
          title="Cover Image File"
          accept=".jpg,.jpeg,.png,.gif,.bmp,.webp,.tif,.tiff,.heic,.psd,.cr2,.cr3,.nef,.arw,.dng,.orf,.rw2,.raf,.pef,.srw,image/*"
          helperText="JPG, PNG, GIF, BMP, WebP, TIFF, HEIC, PSD, RAW"
          file={imageFile}
          previewUrl={imageUrl}
          error={imageError}
          disabled={jobState.isWorking}
          metaSummary={imageSummary}
          onSelect={handleSelectImage}
          onRemove={() => {
            if (imageUrl) URL.revokeObjectURL(imageUrl);
            setImageFile(null);
            setImageUrl(null);
            setImageSummary(undefined);
            setImageError(null);
          }}
        />
      </div>

      {pairSizeError && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-4 py-3 text-sm text-[var(--status-error-text)]"
        >
          {pairSizeError}
        </div>
      )}

      {/* Main options + Live Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          {/* Output mode selector */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Output mode</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={jobState.isWorking}
                onClick={() => setMode("embed-cover")}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                  mode === "embed-cover"
                    ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)]"
                    : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[var(--brand-primary)]/50"
                }`}
              >
                <Music className="h-5 w-5 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    Add cover art to MP3
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                    ID3v2.3 APIC artwork &amp; audio stream copy
                  </div>
                </div>
              </button>

              <button
                type="button"
                disabled={jobState.isWorking}
                onClick={() => setMode("music-video")}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                  mode === "music-video"
                    ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)]"
                    : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[var(--brand-primary)]/50"
                }`}
              >
                <Film className="h-5 w-5 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    Create MP4 music video
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                    H.264/AAC video with effects &amp; presets
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Mode-specific video settings */}
          {mode === "music-video" && (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Video size &amp; duration
              </h2>

              <div className="grid gap-2.5 sm:grid-cols-3">
                {(Object.keys(VIDEO_PRESETS) as VideoPresetId[]).map((id) => {
                  const p = VIDEO_PRESETS[id];
                  const active = preset === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={jobState.isWorking}
                      onClick={() => setPreset(id)}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        active
                          ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)]"
                          : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[var(--brand-primary)]/50"
                      }`}
                    >
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        {p.label}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {p.width} × {p.height}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {p.useCase}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">Image position</span>
                  <select
                    disabled={jobState.isWorking}
                    value={imagePosition}
                    onChange={(e) => setImagePosition(e.target.value as ImagePosition)}
                    className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  >
                    <option value="center">Center</option>
                    <option value="top">Top</option>
                    <option value="bottom">Bottom</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">Duration mode</span>
                  <select
                    disabled={jobState.isWorking}
                    value={durationMode}
                    onChange={(e) => setDurationMode(e.target.value as "full" | "fixed")}
                    className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  >
                    <option value="full">
                      Full audio{audioDuration ? ` (${formatDuration(audioDuration)})` : ""}
                    </option>
                    <option value="fixed">Trim to fixed duration</option>
                  </select>
                </label>

                {durationMode === "fixed" && (
                  <label className="space-y-1 text-xs">
                    <span className="font-medium text-[var(--text-secondary)]">Seconds</span>
                    <select
                      disabled={jobState.isWorking}
                      value={fixedDuration}
                      onChange={(e) => setFixedDuration(Number(e.target.value))}
                      className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    >
                      {FIXED_DURATION_SECONDS.map((sec) => {
                        const tooLong = audioDuration !== null && sec > Math.floor(audioDuration);
                        return (
                          <option key={sec} value={sec} disabled={tooLong}>
                            {sec} second{sec === 1 ? "" : "s"}
                            {tooLong ? " (longer than audio)" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                )}
              </div>

              <div className="border-t border-[var(--border-color)] pt-5">
                <CollapsibleSection
                  title="Visual effects & transitions"
                  description="Zoom, pan, rotate, blur, pixelate, fade and background color"
                  badge={effect.type !== "none" ? effect.type : undefined}
                >
                  <EffectPicker
                    value={effect}
                    backgroundColor={backgroundColor}
                    onChange={setEffect}
                    onBackgroundColorChange={setBackgroundColor}
                    disabled={jobState.isWorking}
                  />
                </CollapsibleSection>
              </div>
            </div>
          )}

          {/* Metadata editor (progressive disclosure) */}
          <CollapsibleSection
            title="MP3 tag editor"
            description="Optional ID3v2.3 / ID3v1 metadata applied to the output file"
            defaultOpen={mode === "embed-cover"}
          >
            <MetadataEditor
              value={metadata}
              onChange={setMetadata}
              disabled={jobState.isWorking}
            />
          </CollapsibleSection>
        </div>

        {/* Live preview + Action bar */}
        <div className="lg:col-span-5 space-y-5">
          <LivePreview
            mode={mode}
            imageUrl={imageUrl}
            audioUrl={audioUrl}
            preset={preset}
            imagePosition={imagePosition}
            backgroundColor={backgroundColor}
            effect={effect}
          />

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4">
            {jobState.isWorking && (
              <div className="space-y-3">
                <ol
                  aria-label="Conversion stages"
                  className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-[10px]"
                >
                  {PROGRESS_STEPS.map((s, idx) => {
                    const currentIdx = PROGRESS_STEPS.findIndex((p) => p.id === jobState.stage);
                    const done = currentIdx > idx;
                    const active = currentIdx === idx;
                    return (
                      <li
                        key={s.id}
                        className={`rounded-md border px-1.5 py-1 text-center font-medium truncate ${
                          active
                            ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)] text-[var(--brand-primary)]"
                            : done
                              ? "border-[var(--brand-primary)]/40 text-[var(--text-primary)]"
                              : "border-[var(--border-color)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {s.label}
                      </li>
                    );
                  })}
                </ol>
                <ProgressBar
                  percent={jobState.percent}
                  label={jobState.message || "Processing..."}
                />
                <Button
                  variant="danger"
                  size="sm"
                  onClick={jobState.cancel}
                  className="w-full"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Cancel conversion
                </Button>
              </div>
            )}

            {jobState.error && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3.5 py-2.5 text-xs text-[var(--status-error-text)]"
              >
                {jobState.error}
              </div>
            )}

            {!jobState.isWorking && (
              <Button
                size="lg"
                disabled={!canConvert}
                onClick={handleConvert}
                className="w-full"
              >
                {mode === "embed-cover" ? "Convert & Embed Cover Art" : "Convert to MP4 Video"}
              </Button>
            )}

            <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)] leading-relaxed">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--brand-terracotta)]" aria-hidden="true" />
              <span>
                Files are uploaded to the processing service for native FFmpeg/ImageMagick conversion. Inputs are deleted immediately after processing and outputs expire after 60 minutes.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
