"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  ImageIcon,
  Info,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  BACKGROUND_MODES,
  CHANGE_BG_OUTPUT_FORMATS,
  formatBytes,
  type BackgroundMode,
  type ChangeBgOutputFormat,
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
  submitChangeBackgroundJob,
} from "@/lib/api-client";
import { validateImageSelection } from "@/lib/file-validation";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

type PreviewBackdrop = "checker" | "light" | "dark";

export function ChangeBackgroundWorkbench() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [dragging, setDragging] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<ImageInspectionResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [backgroundMode, setBackgroundMode] = useState<BackgroundMode>("color");
  const [backgroundColor, setBackgroundColor] = useState("#0042FF");
  const [bgFile, setBgFile] = useState<File | null>(null);
  const [bgPreviewUrl, setBgPreviewUrl] = useState<string | null>(null);
  const [bgScalePercent, setBgScalePercent] = useState(100);
  const [edgeFeather, setEdgeFeather] = useState(1);
  const [subjectScalePercent, setSubjectScalePercent] = useState(100);
  const [subjectOffsetX, setSubjectOffsetX] = useState(0);
  const [subjectOffsetY, setSubjectOffsetY] = useState(0);
  const [outputFormat, setOutputFormat] = useState<ChangeBgOutputFormat>("png");
  const [stripMetadata, setStripMetadata] = useState(false);
  const [outputFilename, setOutputFilename] = useState("");
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>("checker");

  const [isWorking, setIsWorking] = useState(false);
  const [stage, setStage] = useState<JobStage>("file-selection");
  const [percent, setPercent] = useState(0);
  const [message, setMessage] = useState("");
  const [job, setJob] = useState<JobPublicRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (bgPreviewUrl) URL.revokeObjectURL(bgPreviewUrl);
    };
  }, [previewUrl, bgPreviewUrl]);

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

  const handleSelectPhoto = (file: File) => {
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

  const handleSelectBackground = (file: File) => {
    const check = validateImageSelection(file);
    if (!check.valid) {
      setError(check.error ?? "Invalid background image file.");
      return;
    }
    if (bgPreviewUrl) URL.revokeObjectURL(bgPreviewUrl);
    setError(null);
    setBgFile(file);
    setBgPreviewUrl(URL.createObjectURL(file));
  };

  const handleConvert = async () => {
    if (!imageFile || isWorking) return;
    if (backgroundMode === "image" && !bgFile) {
      setError("Upload a replacement background image or choose solid color / transparent.");
      return;
    }
    if (backgroundMode === "transparent" && outputFormat === "jpeg") {
      setError("JPEG does not support transparency. Select PNG or WebP.");
      return;
    }

    closeStreams();
    terminalRef.current = false;
    setError(null);
    setJob(null);
    setIsWorking(true);
    setStage("uploading");
    setPercent(0);
    setMessage("Uploading photo...");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const created = await submitChangeBackgroundJob(
        imageFile,
        backgroundMode === "image" ? bgFile : null,
        {
          backgroundMode,
          backgroundColor,
          edgeFeather,
          bgScalePercent,
          subjectScalePercent,
          subjectOffsetX,
          subjectOffsetY,
          outputFormat,
          stripMetadata,
          outputFilename: outputFilename.trim() || undefined,
        },
        (uploadPct) => {
          setPercent(uploadPct);
          setMessage(
            uploadPct < 100
              ? `Uploading photo... ${uploadPct}%`
              : "Upload complete. Running local segmentation...",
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
              setError(finalJob.error ?? "Background replacement failed.");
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
            if (latest.status === "failed") {
              setError(latest.error ?? "Background replacement failed.");
            }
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
    if (bgPreviewUrl) URL.revokeObjectURL(bgPreviewUrl);
    setImageFile(null);
    setPreviewUrl(null);
    setBgFile(null);
    setBgPreviewUrl(null);
    setInspection(null);
    setFileError(null);
    setError(null);
    setJob(null);
    setIsWorking(false);
    setStage("file-selection");
    setPercent(0);
    setMessage("");
    setOutputFilename("");
    setEdgeFeather(1);
    setBgScalePercent(100);
    setSubjectScalePercent(100);
    setSubjectOffsetX(0);
    setSubjectOffsetY(0);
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

  const backdropStyle =
    backdrop === "dark"
      ? { backgroundColor: "#111827" }
      : backdrop === "light"
        ? { backgroundColor: "#FFFFFF" }
        : {
            backgroundImage:
              "linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)",
            backgroundSize: "16px 16px",
            backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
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
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Background replaced</h2>
              <p className="text-xs text-[var(--text-secondary)]">{out.filename}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(["checker", "light", "dark"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setBackdrop(mode)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium capitalize ${
                  backdrop === mode
                    ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)] text-[var(--brand-primary)]"
                    : "border-[var(--border-color)] text-[var(--text-secondary)]"
                }`}
              >
                {mode}
              </button>
            ))}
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
        </div>

        <div
          style={backdropStyle}
          className="rounded-xl border border-[var(--border-color)] p-4 flex justify-center"
        >
          <img
            src={downloadUrl}
            alt="Image with replaced background"
            className="max-h-[420px] rounded-lg object-contain"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Format</div>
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

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={downloadUrl}
            download={out.filename}
            className="inline-flex h-12 items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-hover)] transition-colors"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download {out.format.toUpperCase()}
          </a>
          <Button variant="secondary" size="lg" onClick={handleResetAll}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Process another
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[var(--brand-terracotta)]/35 bg-[var(--status-warning-bg)] px-4 py-3 text-xs text-[var(--status-warning-text)] flex items-start gap-2.5">
        <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong>Local segmentation model required:</strong> this tool runs foreground/background
          segmentation locally on the processor (never sends photos to a third-party API). Until an
          Apache 2.0 ONNX model such as U²-Net is installed on the processor, conversion will return
          a clear setup message rather than a fake mask. Complex hair, fur, glass, and motion blur
          may need manual refinement.
        </p>
      </div>

      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
              <ImageIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Source photo</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Standalone raster photos only (no PDF)
              </p>
            </div>
          </div>

          {imageFile && !isWorking && (
            <div className="flex items-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Replace
              </Button>
              <Button variant="danger" size="sm" onClick={handleResetAll} aria-label="Remove photo">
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
            if (e.target.files?.[0]) handleSelectPhoto(e.target.files[0]);
            e.target.value = "";
          }}
          className="sr-only"
          aria-label="Upload source photo"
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
              if (e.dataTransfer.files?.[0]) handleSelectPhoto(e.dataTransfer.files[0]);
            }}
            className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
              dragging
                ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)]"
                : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[var(--brand-primary)]/60"
            }`}
          >
            <UploadCloud className="h-7 w-7 text-[var(--brand-primary)]" aria-hidden="true" />
            <span className="text-sm font-medium text-[var(--text-primary)]">
              Drop a photo here or browse
            </span>
          </button>
        ) : (
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 flex items-center gap-3">
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Selected photo thumbnail"
                className="h-14 w-14 rounded-lg object-cover border border-[var(--border-color)] shrink-0"
              />
            )}
            <div className="min-w-0">
              <p className="font-medium text-sm text-[var(--text-primary)] truncate">
                {imageFile.name}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {formatBytes(imageFile.size)}
                {inspection
                  ? ` · ${inspection.format} · ${inspection.width} × ${inspection.height}`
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
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Replacement background</h2>
        <div className="grid grid-cols-3 gap-2">
          {BACKGROUND_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                setBackgroundMode(mode);
                if (mode === "transparent" && outputFormat === "jpeg") {
                  setOutputFormat("png");
                }
              }}
              className={`rounded-xl border py-2.5 text-xs font-semibold capitalize transition-[border-color] ${
                backgroundMode === mode
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-primary)]"
              }`}
            >
              {mode === "color" ? "Solid color" : mode === "transparent" ? "Transparent" : "Image"}
            </button>
          ))}
        </div>

        {backgroundMode === "color" && (
          <label className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
            <span>Background color</span>
            <input
              type="color"
              value={backgroundColor}
              onChange={(e) => setBackgroundColor(e.target.value)}
              className="h-8 w-12 cursor-pointer rounded border border-[var(--border-color)] bg-transparent p-0.5"
            />
            <span className="font-mono text-[var(--text-primary)]">{backgroundColor}</span>
          </label>
        )}

        {backgroundMode === "image" && (
          <div className="space-y-3">
            <input
              ref={bgInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.tif,.tiff,.bmp,image/*"
              onChange={(e) => {
                if (e.target.files?.[0]) handleSelectBackground(e.target.files[0]);
                e.target.value = "";
              }}
              className="sr-only"
              aria-label="Upload background image"
            />
            <div className="flex items-center gap-3">
              <Button variant="secondary" size="sm" onClick={() => bgInputRef.current?.click()}>
                {bgFile ? "Change background image" : "Upload background image"}
              </Button>
              {bgFile && (
                <span className="text-xs text-[var(--text-secondary)] truncate">{bgFile.name}</span>
              )}
            </div>
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                Background scale ({bgScalePercent}%) — aspect ratio preserved
              </span>
              <input
                type="range"
                min={100}
                max={250}
                value={bgScalePercent}
                onChange={(e) => setBgScalePercent(Number(e.target.value))}
                className="w-full accent-[var(--brand-primary)]"
              />
            </label>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              Edge feathering ({edgeFeather.toFixed(1)} px)
            </span>
            <input
              type="range"
              min={0}
              max={8}
              step={0.5}
              value={edgeFeather}
              onChange={(e) => setEdgeFeather(Number(e.target.value))}
              className="w-full accent-[var(--brand-primary)]"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Output format</span>
            <select
              value={outputFormat}
              onChange={(e) => setOutputFormat(e.target.value as ChangeBgOutputFormat)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {CHANGE_BG_OUTPUT_FORMATS.filter(
                (fmt) => backgroundMode !== "transparent" || fmt !== "jpeg",
              ).map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt === "jpeg" ? "JPG" : fmt.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <CollapsibleSection
        title="Subject position, scale & metadata"
        description="Optional repositioning and privacy metadata strip"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <label className="block space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">
              Subject scale ({subjectScalePercent}%)
            </span>
            <input
              type="range"
              min={50}
              max={150}
              value={subjectScalePercent}
              onChange={(e) => setSubjectScalePercent(Number(e.target.value))}
              className="w-full accent-[var(--brand-primary)]"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">
              Offset X ({subjectOffsetX}%)
            </span>
            <input
              type="range"
              min={-40}
              max={40}
              value={subjectOffsetX}
              onChange={(e) => setSubjectOffsetX(Number(e.target.value))}
              className="w-full accent-[var(--brand-primary)]"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">
              Offset Y ({subjectOffsetY}%)
            </span>
            <input
              type="range"
              min={-40}
              max={40}
              value={subjectOffsetY}
              onChange={(e) => setSubjectOffsetY(Number(e.target.value))}
              className="w-full accent-[var(--brand-primary)]"
            />
          </label>
        </div>
        <div className="mt-3 space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">Output filename</span>
            <input
              type="text"
              value={outputFilename}
              onChange={(e) => setOutputFilename(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </label>
          <label className="flex items-center gap-2 text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={stripMetadata}
              onChange={(e) => setStripMetadata(e.target.checked)}
              className="accent-[var(--brand-primary)]"
            />
            <span>Strip EXIF/metadata for privacy (keeps ICC color profile)</span>
          </label>
        </div>
      </CollapsibleSection>

      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        {isWorking && (
          <div className="space-y-3">
            <ProgressBar percent={percent} label={message || "Processing..."} />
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
            onClick={handleConvert}
            className="w-full"
          >
            Replace background
          </Button>
        )}

        <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)]">
          <ShieldAlert
            className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--brand-terracotta)]"
            aria-hidden="true"
          />
          <span>
            Photos are processed locally by the processor service. Source uploads and intermediate
            masks are deleted immediately after processing and outputs expire after 60 minutes.
          </span>
        </div>
      </div>
    </div>
  );
}
