"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  ImageIcon,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  formatBytes,
  formatDuration,
  getImageToVideoDimensions,
  IMAGE_TO_VIDEO_ASPECT_RATIOS,
  IMAGE_TO_VIDEO_FIT_MODES,
  IMAGE_TO_VIDEO_FPS,
  IMAGE_TO_VIDEO_MOTIONS,
  IMAGE_TO_VIDEO_RESOLUTIONS,
  type ImageInspectionResult,
  type ImageToVideoAspectRatio,
  type ImageToVideoFitMode,
  type ImageToVideoMotion,
  type ImageToVideoResolution,
  type JobPublicRecord,
  type JobStage,
} from "@convertonlinething/shared";
import {
  deleteJob,
  getJobDownloadUrl,
  getJobEventsUrl,
  getJobStatus,
  inspectMediaFile,
  submitImageToVideoJob,
} from "@/lib/api-client";
import { validateImageSelection } from "@/lib/file-validation";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

const DURATION_PRESETS = [3, 5, 10, 15, 30];

export function ImageToVideoWorkbench() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [dragging, setDragging] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<ImageInspectionResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [durationSeconds, setDurationSeconds] = useState(5);
  const [aspectRatio, setAspectRatio] = useState<ImageToVideoAspectRatio>("16:9");
  const [resolution, setResolution] = useState<ImageToVideoResolution>("1080p");
  const [fitMode, setFitMode] = useState<ImageToVideoFitMode>("fit");
  const [backgroundColor, setBackgroundColor] = useState("#000000");
  const [motion, setMotion] = useState<ImageToVideoMotion>("static");
  const [fps, setFps] = useState<24 | 30 | 60>(30);
  const [outputFilename, setOutputFilename] = useState("");

  const [isWorking, setIsWorking] = useState(false);
  const [stage, setStage] = useState<JobStage>("file-selection");
  const [percent, setPercent] = useState(0);
  const [message, setMessage] = useState("");
  const [job, setJob] = useState<JobPublicRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
      abortRef.current?.abort();
    };
  }, []);

  const closeStreams = () => {
    eventSourceRef.current?.close();
    eventSourceRef.current = null;
  };

  const handleSelectImage = (file: File) => {
    const check = validateImageSelection(file);
    if (!check.valid) {
      setFileError(check.error ?? "Invalid image file.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFileError(null);
    setError(null);
    setInspection(null);
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setOutputFilename(file.name.replace(/\.[^.]+$/, ""));

    void inspectMediaFile(file, "image")
      .then((res) => {
        if (res.kind === "image") setInspection(res.image);
      })
      .catch((err) => {
        setFileError(err instanceof Error ? err.message : "Could not inspect image.");
      });
  };

  const targetDims = getImageToVideoDimensions(aspectRatio, resolution);

  const handleRender = async () => {
    if (!imageFile || isWorking) return;

    closeStreams();
    terminalRef.current = false;
    setError(null);
    setJob(null);
    setIsWorking(true);
    setStage("uploading");
    setPercent(0);
    setMessage("Uploading image...");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const created = await submitImageToVideoJob(
        imageFile,
        {
          durationSeconds,
          aspectRatio,
          resolution,
          fitMode,
          backgroundColor,
          motion,
          fps,
          outputFilename: outputFilename.trim() || undefined,
        },
        (uploadPct) => {
          setPercent(uploadPct);
          setMessage(
            uploadPct < 100
              ? `Uploading image... ${uploadPct}%`
              : "Upload complete. Rendering MP4 with FFmpeg...",
          );
        },
        controller.signal,
      );

      downloadTokenRef.current = created.downloadToken;
      setJob(created);
      setStage("preparing");
      setPercent(created.progress.percent);
      setMessage(created.progress.message);

      const es = new EventSource(getJobEventsUrl(created.id));
      eventSourceRef.current = es;

      es.onmessage = async (event) => {
        if (terminalRef.current) return;
        try {
          const payload = JSON.parse(event.data) as {
            progress: { percent: number; stage: JobStage; message: string };
            done?: boolean;
          };
          setStage(payload.progress.stage);
          setPercent((prev) =>
            payload.done ? payload.progress.percent : Math.max(prev, payload.progress.percent),
          );
          setMessage(payload.progress.message);

          if (payload.done) {
            terminalRef.current = true;
            closeStreams();
            const finalJob = await getJobStatus(created.id);
            setJob({ ...finalJob, downloadToken: downloadTokenRef.current });
            setIsWorking(false);
            if (finalJob.status === "failed") {
              setError(finalJob.error ?? "Video rendering failed.");
              setStage("failed");
            } else if (finalJob.status === "completed") {
              setStage("completed");
            }
          }
        } catch {
          // Keep listening.
        }
      };

      es.onerror = async () => {
        closeStreams();
        if (terminalRef.current) return;
        try {
          const latest = await getJobStatus(created.id);
          setJob({ ...latest, downloadToken: downloadTokenRef.current });
          setStage(latest.progress.stage);
          setPercent(latest.progress.percent);
          setMessage(latest.progress.message);
          if (latest.status === "completed" || latest.status === "failed") {
            terminalRef.current = true;
            setIsWorking(false);
            if (latest.status === "failed") setError(latest.error ?? "Video rendering failed.");
          }
        } catch (err) {
          terminalRef.current = true;
          setIsWorking(false);
          setStage("failed");
          setError(err instanceof Error ? err.message : "Lost connection to processor.");
        }
      };
    } catch (err) {
      setIsWorking(false);
      setStage("failed");
      setError(err instanceof Error ? err.message : "Upload failed.");
    }
  };

  const handleResetAll = () => {
    terminalRef.current = true;
    closeStreams();
    abortRef.current?.abort();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(null);
    setPreviewUrl(null);
    setInspection(null);
    setFileError(null);
    setError(null);
    setJob(null);
    setIsWorking(false);
    setStage("file-selection");
    setPercent(0);
    setMessage("");
    setOutputFilename("");
  };

  const handleCancel = async () => {
    terminalRef.current = true;
    closeStreams();
    abortRef.current?.abort();
    if (job?.id) {
      await deleteJob(job.id, job.downloadToken ?? downloadTokenRef.current).catch(() => {});
    }
    setIsWorking(false);
    setStage("cancelled");
    setPercent(0);
    setMessage("Cancelled and temporary files removed.");
  };

  if (stage === "completed" && job?.output) {
    const out = job.output;
    const downloadUrl = getJobDownloadUrl(job.id, job.downloadToken ?? downloadTokenRef.current);

    return (
      <section className="rounded-card border border-[var(--brand-primary)]/40 bg-[var(--bg-surface)] p-6 space-y-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">MP4 video ready</h2>
              <p className="text-xs text-[var(--text-secondary)]">{out.filename}</p>
            </div>
          </div>

          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              await deleteJob(job.id, job.downloadToken ?? downloadTokenRef.current).catch(
                () => {},
              );
              handleResetAll();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete file now
          </Button>
        </div>

        <video
          src={downloadUrl}
          controls
          className="w-full max-h-[420px] rounded-xl border border-[var(--border-color)] bg-black"
        />

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Duration</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {out.durationSeconds ? formatDuration(out.durationSeconds) : `${durationSeconds}s`}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Size</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {formatBytes(out.sizeBytes)}
            </div>
          </div>
          {out.width && out.height && (
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
              <div className="text-[var(--text-secondary)]">Resolution</div>
              <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {out.width} × {out.height}
              </div>
            </div>
          )}
        </div>

        {job.warnings && job.warnings.length > 0 && (
          <div className="rounded-xl border border-[var(--brand-terracotta)]/35 bg-[var(--status-warning-bg)] px-4 py-3 text-xs text-[var(--status-warning-text)] space-y-1">
            {job.warnings.map((w) => (
              <p key={w}>{w}</p>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={downloadUrl}
            download={out.filename}
            className="inline-flex h-12 items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-hover)] transition-colors"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download MP4
          </a>
          <Button variant="secondary" size="lg" onClick={handleResetAll}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Create another
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
              <ImageIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Source image</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Single standalone image → silent H.264 MP4 (no audio track)
              </p>
            </div>
          </div>

          {imageFile && !isWorking && (
            <div className="flex items-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Replace
              </Button>
              <Button variant="danger" size="sm" onClick={handleResetAll} aria-label="Remove image">
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.tif,.tiff,.bmp,image/*"
          disabled={isWorking}
          onChange={(e) => {
            if (e.target.files?.[0]) handleSelectImage(e.target.files[0]);
            e.target.value = "";
          }}
          className="sr-only"
          aria-label="Upload source image"
        />

        {!imageFile ? (
          <button
            type="button"
            disabled={isWorking}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              if (!isWorking) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files?.[0]) handleSelectImage(e.dataTransfer.files[0]);
            }}
            className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
              dragging
                ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)]"
                : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[var(--brand-primary)]/60"
            }`}
          >
            <UploadCloud className="h-7 w-7 text-[var(--brand-primary)]" aria-hidden="true" />
            <span className="text-sm font-medium text-[var(--text-primary)]">
              Drop an image here or browse
            </span>
          </button>
        ) : (
          <div className="space-y-3">
            <div
              className="mx-auto flex items-center justify-center overflow-hidden rounded-xl border border-[var(--border-color)]"
              style={{
                backgroundColor,
                aspectRatio:
                  aspectRatio === "9:16" ? "9/16" : aspectRatio === "1:1" ? "1/1" : "16/9",
                maxHeight: "300px",
              }}
            >
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Canvas preview"
                  className={
                    fitMode === "fill" ? "h-full w-full object-cover" : "h-full w-full object-contain"
                  }
                />
              )}
            </div>
            <p className="text-center text-xs text-[var(--text-secondary)]">
              Canvas preview: {targetDims.width} × {targetDims.height} ({aspectRatio}) ·{" "}
              {durationSeconds}s · {fps} fps · Motion: {motion}
              {inspection ? ` · Source: ${inspection.width} × ${inspection.height}` : ""}
            </p>
          </div>
        )}

        {fileError && (
          <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
            {fileError}
          </p>
        )}
      </div>

      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Canvas & motion</h2>

        <div className="grid grid-cols-3 gap-2">
          {IMAGE_TO_VIDEO_ASPECT_RATIOS.map((ar) => (
            <button
              key={ar}
              type="button"
              onClick={() => setAspectRatio(ar)}
              className={`rounded-xl border py-2 text-xs font-semibold transition-[border-color] ${
                aspectRatio === ar
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-primary)]"
              }`}
            >
              {ar}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <label className="block space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">Resolution</span>
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value as ImageToVideoResolution)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {IMAGE_TO_VIDEO_RESOLUTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">Image fit</span>
            <select
              value={fitMode}
              onChange={(e) => setFitMode(e.target.value as ImageToVideoFitMode)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {IMAGE_TO_VIDEO_FIT_MODES.map((m) => (
                <option key={m} value={m}>
                  {m === "fit" ? "Fit with background" : "Fill / crop canvas"}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">Frame rate</span>
            <select
              value={fps}
              onChange={(e) => setFps(Number(e.target.value) as 24 | 30 | 60)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {IMAGE_TO_VIDEO_FPS.map((f) => (
                <option key={f} value={f}>
                  {f} fps
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="space-y-2 text-xs">
          <span className="font-medium text-[var(--text-secondary)]">Duration (seconds)</span>
          <div className="flex flex-wrap gap-2">
            {DURATION_PRESETS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDurationSeconds(d)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  durationSeconds === d
                    ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)] text-[var(--brand-primary)]"
                    : "border-[var(--border-color)] text-[var(--text-secondary)]"
                }`}
              >
                {d}s
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={60}
              value={durationSeconds}
              onChange={(e) =>
                setDurationSeconds(Math.max(1, Math.min(60, Number(e.target.value) || 1)))
              }
              aria-label="Custom duration in seconds"
              className="w-20 rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-2.5 py-1 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="block space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">Motion preset</span>
            <select
              value={motion}
              onChange={(e) => setMotion(e.target.value as ImageToVideoMotion)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {IMAGE_TO_VIDEO_MOTIONS.map((m) => (
                <option key={m} value={m}>
                  {m.replace("-", " ")}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-3 self-end text-[var(--text-secondary)]">
            <span>Canvas background</span>
            <input
              type="color"
              value={backgroundColor}
              onChange={(e) => setBackgroundColor(e.target.value)}
              className="h-9 w-12 cursor-pointer rounded border border-[var(--border-color)] bg-transparent p-0.5"
            />
          </label>
        </div>
      </div>

      <CollapsibleSection title="Output filename" description="Optional MP4 filename">
        <label className="block space-y-1 text-xs">
          <span className="font-medium text-[var(--text-secondary)]">Base filename</span>
          <input
            type="text"
            value={outputFilename}
            onChange={(e) => setOutputFilename(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
        </label>
      </CollapsibleSection>

      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        {isWorking && (
          <div className="space-y-3">
            <ProgressBar percent={percent} label={message || "Rendering video..."} />
            <Button variant="danger" size="sm" onClick={handleCancel} className="w-full">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel
            </Button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-3.5 py-2.5 text-xs text-[var(--status-error-text)]"
          >
            {error}
          </div>
        )}

        {!isWorking && (
          <Button
            size="lg"
            disabled={!imageFile || Boolean(fileError)}
            onClick={handleRender}
            className="w-full"
          >
            Render MP4 video
          </Button>
        )}

        <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)]">
          <ShieldAlert
            className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--brand-terracotta)]"
            aria-hidden="true"
          />
          <span>
            Rendered on the processor using FFmpeg (H.264, yuv420p, fast-start, no audio stream).
            For adding music to an image, use Add Image to MP3.
          </span>
        </div>
      </div>
    </div>
  );
}
