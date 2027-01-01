"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  Film,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  EXTRACT_FRAME_MAX_COUNT,
  EXTRACT_FRAME_OUTPUT_FORMATS,
  formatBytes,
  formatDuration,
  type ExtractFrameMode,
  type ExtractFrameOutputFormat,
  type JobPublicRecord,
  type JobStage,
  type VideoInspectionResult,
} from "@convertonlinething/shared";
import {
  deleteJob,
  getJobDownloadUrl,
  getJobEventsUrl,
  getJobStatus,
  inspectMediaFile,
  submitExtractFromVideoJob,
} from "@/lib/api-client";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

export function ExtractFromVideoWorkbench() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [dragging, setDragging] = useState(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<VideoInspectionResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [mode, setMode] = useState<ExtractFrameMode>("single");
  const [timestampSeconds, setTimestampSeconds] = useState(0);
  const [intervalSeconds, setIntervalSeconds] = useState(2);
  const [maxFrames, setMaxFrames] = useState(12);
  const [outputFormat, setOutputFormat] = useState<ExtractFrameOutputFormat>("png");
  const [quality, setQuality] = useState(90);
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

  const handleSelectVideo = (file: File) => {
    if (file.size === 0) {
      setFileError("Selected file is empty.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFileError(null);
    setError(null);
    setInspection(null);
    setTimestampSeconds(0);
    setVideoFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setOutputFilename(file.name.replace(/\.[^.]+$/, ""));

    void inspectMediaFile(file, "video")
      .then((res) => {
        if (res.kind === "video") {
          setInspection(res.video);
          if (!res.video.hasVideo) {
            setFileError("This file does not contain a usable video stream.");
          }
        }
      })
      .catch((err) => {
        setFileError(err instanceof Error ? err.message : "Could not inspect video.");
      });
  };

  const estimatedFrames =
    inspection && inspection.durationSeconds > 0
      ? Math.min(
          maxFrames,
          Math.max(1, Math.floor(inspection.durationSeconds / Math.max(0.25, intervalSeconds))),
        )
      : maxFrames;

  const handleExtract = async () => {
    if (!videoFile || isWorking) return;
    if (inspection && !inspection.hasVideo) {
      setError("This file does not contain a usable video stream.");
      return;
    }

    closeStreams();
    terminalRef.current = false;
    setError(null);
    setJob(null);
    setIsWorking(true);
    setStage("uploading");
    setPercent(0);
    setMessage("Uploading video...");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const created = await submitExtractFromVideoJob(
        videoFile,
        {
          mode,
          timestampSeconds,
          intervalSeconds,
          maxFrames,
          outputFormat,
          quality,
          outputFilename: outputFilename.trim() || undefined,
        },
        (uploadPct) => {
          setPercent(uploadPct);
          setMessage(
            uploadPct < 100
              ? `Uploading video... ${uploadPct}%`
              : mode === "single"
                ? "Upload complete. Extracting frame..."
                : "Upload complete. Extracting frame sequence...",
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
              setError(finalJob.error ?? "Frame extraction failed.");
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
            if (latest.status === "failed") setError(latest.error ?? "Frame extraction failed.");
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
    setVideoFile(null);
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
    setTimestampSeconds(0);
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
    const isZip = out.format === "zip";
    const downloadUrl = getJobDownloadUrl(job.id, job.downloadToken ?? downloadTokenRef.current);

    return (
      <section className="rounded-card border border-[var(--brand-primary)]/40 bg-[var(--bg-surface)] p-6 space-y-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {isZip ? "Frames archive ready" : "Frame extracted"}
              </h2>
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

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Output</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)] uppercase">
              {out.format}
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

        {!isZip && (
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 flex justify-center">
            <img
              src={downloadUrl}
              alt="Extracted video frame"
              className="max-h-[420px] rounded-lg object-contain"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={downloadUrl}
            download={out.filename}
            className="inline-flex h-12 items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-hover)] transition-colors"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {isZip ? "Download frames ZIP" : `Download ${out.format.toUpperCase()}`}
          </a>
          <Button variant="secondary" size="lg" onClick={handleResetAll}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Extract from another video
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
              <Film className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Source video</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                MP4, MOV, MKV, WebM, AVI and other FFmpeg-supported video files
              </p>
            </div>
          </div>

          {videoFile && !isWorking && (
            <div className="flex items-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Replace
              </Button>
              <Button variant="danger" size="sm" onClick={handleResetAll} aria-label="Remove video">
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".mp4,.mov,.mkv,.webm,.avi,.wmv,.flv,.3gp,video/*"
          disabled={isWorking}
          onChange={(e) => {
            if (e.target.files?.[0]) handleSelectVideo(e.target.files[0]);
            e.target.value = "";
          }}
          className="sr-only"
          aria-label="Upload source video"
        />

        {!videoFile ? (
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
              if (e.dataTransfer.files?.[0]) handleSelectVideo(e.dataTransfer.files[0]);
            }}
            className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
              dragging
                ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)]"
                : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[var(--brand-primary)]/60"
            }`}
          >
            <UploadCloud className="h-7 w-7 text-[var(--brand-primary)]" aria-hidden="true" />
            <span className="text-sm font-medium text-[var(--text-primary)]">
              Drop a video here or browse
            </span>
          </button>
        ) : (
          <div className="space-y-3">
            {previewUrl && (
              <video
                ref={videoRef}
                src={previewUrl}
                controls
                onTimeUpdate={(e) => {
                  if (mode === "single") {
                    setTimestampSeconds(Number(e.currentTarget.currentTime.toFixed(2)));
                  }
                }}
                className="w-full max-h-[340px] rounded-xl border border-[var(--border-color)] bg-black"
              />
            )}
            <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-3 text-xs text-[var(--text-secondary)]">
              <p className="font-medium text-sm text-[var(--text-primary)] truncate">
                {videoFile.name}
              </p>
              <p className="mt-0.5">
                {formatBytes(videoFile.size)}
                {inspection ? ` · ${inspection.format.toUpperCase()}` : ""}
                {inspection && inspection.durationSeconds > 0
                  ? ` · ${formatDuration(inspection.durationSeconds)}`
                  : ""}
                {inspection?.width && inspection?.height
                  ? ` · ${inspection.width} × ${inspection.height}`
                  : ""}
              </p>
            </div>
          </div>
        )}

        {fileError && (
          <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
            {fileError}
          </p>
        )}
      </div>

      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Extraction mode</h2>
        <div className="grid grid-cols-2 gap-2">
          {(["single", "interval"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-xl border py-2.5 text-xs font-semibold transition-[border-color] ${
                mode === m
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-primary)]"
              }`}
            >
              {m === "single" ? "Single frame (timestamp)" : "Multiple frames (ZIP)"}
            </button>
          ))}
        </div>

        {mode === "single" ? (
          <div className="flex flex-wrap items-end gap-3 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-[var(--text-secondary)]">
                Timestamp (seconds)
              </span>
              <input
                type="number"
                min={0}
                max={inspection?.durationSeconds || undefined}
                step={0.1}
                value={timestampSeconds}
                onChange={(e) => setTimestampSeconds(Math.max(0, Number(e.target.value) || 0))}
                className="w-36 rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>
            {previewUrl && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const t = videoRef.current?.currentTime ?? 0;
                  setTimestampSeconds(Number(t.toFixed(2)));
                }}
              >
                Use current player time
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1">
                <span className="font-medium text-[var(--text-secondary)]">
                  Interval (seconds between frames)
                </span>
                <input
                  type="number"
                  min={0.25}
                  max={3600}
                  step={0.25}
                  value={intervalSeconds}
                  onChange={(e) => setIntervalSeconds(Math.max(0.25, Number(e.target.value) || 1))}
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-[var(--text-secondary)]">
                  Max frames (1–{EXTRACT_FRAME_MAX_COUNT})
                </span>
                <input
                  type="number"
                  min={1}
                  max={EXTRACT_FRAME_MAX_COUNT}
                  value={maxFrames}
                  onChange={(e) =>
                    setMaxFrames(
                      Math.max(1, Math.min(EXTRACT_FRAME_MAX_COUNT, Number(e.target.value) || 1)),
                    )
                  }
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </label>
            </div>
            <p className="text-[var(--text-secondary)]">
              Estimated output: up to <strong>{estimatedFrames}</strong> frame(s) bundled in a ZIP
              archive.
              {estimatedFrames > 20 ? " Large batches may take longer to decode." : ""}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Image format</span>
            <select
              value={outputFormat}
              onChange={(e) => setOutputFormat(e.target.value as ExtractFrameOutputFormat)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {EXTRACT_FRAME_OUTPUT_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt === "jpeg" ? "JPG" : fmt.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          {(outputFormat === "jpeg" || outputFormat === "webp") && (
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                Quality ({quality})
              </span>
              <input
                type="range"
                min={10}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-[var(--brand-primary)]"
              />
            </label>
          )}
        </div>
      </div>

      <CollapsibleSection title="Output filename" description="Optional base filename">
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
            <ProgressBar percent={percent} label={message || "Extracting..."} />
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
            disabled={!videoFile || Boolean(fileError)}
            onClick={handleExtract}
            className="w-full"
          >
            {mode === "single" ? "Extract frame" : "Extract frames to ZIP"}
          </Button>
        )}

        <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)]">
          <ShieldAlert
            className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--brand-terracotta)]"
            aria-hidden="true"
          />
          <span>
            Videos are processed using native FFmpeg with accurate two-stage seeking. Uploads are
            deleted immediately after processing and outputs expire after 60 minutes.
          </span>
        </div>
      </div>
    </div>
  );
}
