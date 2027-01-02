"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  Gauge,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  formatBytes,
  GIF_SPEED_PRESETS,
  type ImageInspectionResult,
  type JobPublicRecord,
  type JobStage,
} from "@convertonlinething/shared";
import {
  deleteJob,
  getJobDownloadUrl,
  getJobEventsUrl,
  getJobStatus,
  inspectMediaFile,
  submitChangeGifSpeedJob,
} from "@/lib/api-client";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

export function ChangeGifSpeedWorkbench() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [dragging, setDragging] = useState(false);
  const [gifFile, setGifFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<ImageInspectionResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [speed, setSpeed] = useState<number>(1.5);
  const [loopMode, setLoopMode] = useState<"preserve" | "forever" | "once">("preserve");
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

  const handleSelectGif = (file: File) => {
    if (file.size === 0) {
      setFileError("Selected file is empty.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFileError(null);
    setError(null);
    setInspection(null);
    setGifFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setOutputFilename(file.name.replace(/\.[^.]+$/, ""));

    void inspectMediaFile(file, "image")
      .then((res) => {
        if (res.kind === "image") {
          setInspection(res.image);
          if (res.image.format.toUpperCase() !== "GIF") {
            setFileError(`Expected a GIF file, but detected ${res.image.format}.`);
          } else if (res.image.frameCount <= 1) {
            setFileError(
              "This GIF contains only 1 frame (static). Upload an animated GIF with 2 or more frames.",
            );
          }
        }
      })
      .catch((err) => {
        setFileError(err instanceof Error ? err.message : "Could not inspect GIF.");
      });
  };

  const handleProcess = async () => {
    if (!gifFile || isWorking || fileError) return;

    closeStreams();
    terminalRef.current = false;
    setError(null);
    setJob(null);
    setIsWorking(true);
    setStage("uploading");
    setPercent(0);
    setMessage("Uploading GIF...");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const created = await submitChangeGifSpeedJob(
        gifFile,
        {
          speed,
          loopMode,
          outputFilename: outputFilename.trim() || undefined,
        },
        (uploadPct) => {
          setPercent(uploadPct);
          setMessage(
            uploadPct < 100
              ? `Uploading GIF... ${uploadPct}%`
              : `Upload complete. Adjusting speed to ${speed}×...`,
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
              setError(finalJob.error ?? "GIF speed change failed.");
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
            if (latest.status === "failed") setError(latest.error ?? "GIF speed change failed.");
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
    setGifFile(null);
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
    setSpeed(1.5);
    setLoopMode("preserve");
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
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                GIF speed updated ({speed}×)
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
            <div className="text-[var(--text-secondary)]">Actual duration</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {out.durationSeconds ? `${out.durationSeconds.toFixed(2)}s` : "—"}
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
              <div className="text-[var(--text-secondary)]">Dimensions</div>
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

        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 flex justify-center">
          <img
            src={downloadUrl}
            alt="Speed-adjusted GIF preview"
            className="max-h-[380px] rounded-lg object-contain"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={downloadUrl}
            download={out.filename}
            className="inline-flex h-12 items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-hover)] transition-colors"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download GIF
          </a>
          <Button variant="secondary" size="lg" onClick={handleResetAll}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Adjust another GIF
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
              <Gauge className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Animated GIF</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Adjusts per-frame delays (GIF89a centisecond units) without dropping frames
              </p>
            </div>
          </div>

          {gifFile && !isWorking && (
            <div className="flex items-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Replace
              </Button>
              <Button variant="danger" size="sm" onClick={handleResetAll} aria-label="Remove GIF">
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".gif,image/gif"
          disabled={isWorking}
          onChange={(e) => {
            if (e.target.files?.[0]) handleSelectGif(e.target.files[0]);
            e.target.value = "";
          }}
          className="sr-only"
          aria-label="Upload animated GIF"
        />

        {!gifFile ? (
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
              if (e.dataTransfer.files?.[0]) handleSelectGif(e.dataTransfer.files[0]);
            }}
            className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
              dragging
                ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)]"
                : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[var(--brand-primary)]/60"
            }`}
          >
            <UploadCloud className="h-7 w-7 text-[var(--brand-primary)]" aria-hidden="true" />
            <span className="text-sm font-medium text-[var(--text-primary)]">
              Drop an animated GIF here or browse
            </span>
          </button>
        ) : (
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 flex items-center gap-3">
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Uploaded GIF preview"
                className="h-16 w-16 rounded-lg object-cover border border-[var(--border-color)] shrink-0"
              />
            )}
            <div className="min-w-0">
              <p className="font-medium text-sm text-[var(--text-primary)] truncate">
                {gifFile.name}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {formatBytes(gifFile.size)}
                {inspection
                  ? ` · ${inspection.width} × ${inspection.height} · ${inspection.frameCount} frames`
                  : ""}
                {inspection?.hasAlpha ? " · Transparency preserved" : ""}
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
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Speed factor</h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Values below 1× slow the animation down; values above 1× speed it up. Minimum frame
            delay is clamped to 2 cs (20 ms) for browser compatibility.
          </p>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {GIF_SPEED_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setSpeed(preset)}
              className={`rounded-xl border py-2 text-xs font-semibold transition-[border-color] ${
                speed === preset
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-primary)]"
              }`}
            >
              {preset}×
            </button>
          ))}
        </div>

        <label className="block space-y-1 text-xs pt-2">
          <span className="font-medium text-[var(--text-secondary)]">Loop behavior</span>
          <select
            value={loopMode}
            onChange={(e) => setLoopMode(e.target.value as "preserve" | "forever" | "once")}
            className="w-full sm:w-64 rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="preserve">Preserve original loop count</option>
            <option value="forever">Loop forever</option>
            <option value="once">Play once</option>
          </select>
        </label>
      </div>

      <CollapsibleSection title="Output filename" description="Optional GIF filename">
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
            <ProgressBar percent={percent} label={message || "Updating GIF speed..."} />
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
            disabled={!gifFile || Boolean(fileError)}
            onClick={handleProcess}
            className="w-full"
          >
            Update GIF speed ({speed}×)
          </Button>
        )}

        <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)]">
          <ShieldAlert
            className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--brand-terracotta)]"
            aria-hidden="true"
          />
          <span>
            Processed natively with ImageMagick preserving frame sequence, transparency and loop
            metadata. Uploads are deleted immediately after processing and outputs expire after 60
            minutes.
          </span>
        </div>
      </div>
    </div>
  );
}
