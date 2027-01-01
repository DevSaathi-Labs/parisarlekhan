"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  Maximize2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  BLUR_OUTPUT_FORMATS,
  calculateFitDimensions,
  formatBytes,
  formatSupportsAlpha,
  IMAGE_RESOURCE_LIMITS,
  type BlurOutputFormat,
  type ImageInspectionResult,
  type JobPublicRecord,
  type JobStage,
  type ResizeMode,
} from "@convertonlinething/shared";
import {
  deleteJob,
  getJobDownloadUrl,
  getJobEventsUrl,
  getJobStatus,
  inspectMediaFile,
  submitResizeImageJob,
} from "@/lib/api-client";
import { validateImageSelection } from "@/lib/file-validation";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

export function ResizeImageWorkbench() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [dragging, setDragging] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<ImageInspectionResult | null>(null);
  const [srcDims, setSrcDims] = useState<{ width: number; height: number } | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [scaleType, setScaleType] = useState<"pixels" | "percent">("pixels");
  const [percentScale, setPercentScale] = useState<number>(50);
  const [targetW, setTargetW] = useState<number>(800);
  const [targetH, setTargetH] = useState<number>(600);
  const [lockAspect, setLockAspect] = useState(true);
  const [fitMode, setFitMode] = useState<ResizeMode>("fit");
  const [outputFormat, setOutputFormat] = useState<BlurOutputFormat | "auto">("auto");
  const [matteColor, setMatteColor] = useState("#FFFFFF");
  const [stripMetadata, setStripMetadata] = useState(false);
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

  const handleSelectFile = (file: File) => {
    const check = validateImageSelection(file);
    if (!check.valid) {
      setFileError(check.error ?? "Invalid image file.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(file);
    setFileError(null);
    setError(null);
    setInspection(null);
    setImageFile(file);
    setPreviewUrl(url);
    setOutputFilename(file.name.replace(/\.[^.]+$/, "") + "-resized");

    const img = new Image();
    img.onload = () => {
      setSrcDims({ width: img.naturalWidth, height: img.naturalHeight });
      setTargetW(img.naturalWidth);
      setTargetH(img.naturalHeight);
    };
    img.src = url;

    setInspecting(true);
    void inspectMediaFile(file, "image")
      .then((res) => {
        if (res.kind === "image") {
          setInspection(res.image);
          const o = (res.image.orientation ?? "").toLowerCase();
          const swaps =
            o.includes("lefttop") ||
            o.includes("righttop") ||
            o.includes("rightbottom") ||
            o.includes("leftbottom");
          const dims = swaps
            ? { width: res.image.height, height: res.image.width }
            : { width: res.image.width, height: res.image.height };
          setSrcDims(dims);
          setTargetW(dims.width);
          setTargetH(dims.height);
        }
      })
      .catch((err) => {
        setFileError(err instanceof Error ? err.message : "Could not inspect image.");
      })
      .finally(() => setInspecting(false));
  };

  const handleWidthChange = (nextW: number) => {
    const w = Math.max(1, Math.min(IMAGE_RESOURCE_LIMITS.maxDimension, Math.round(nextW || 1)));
    setTargetW(w);
    if (lockAspect && srcDims) {
      setTargetH(Math.max(1, Math.round((w * srcDims.height) / srcDims.width)));
    }
  };

  const handleHeightChange = (nextH: number) => {
    const h = Math.max(1, Math.min(IMAGE_RESOURCE_LIMITS.maxDimension, Math.round(nextH || 1)));
    setTargetH(h);
    if (lockAspect && srcDims) {
      setTargetW(Math.max(1, Math.round((h * srcDims.width) / srcDims.height)));
    }
  };

  const requestedDims =
    scaleType === "percent" && srcDims
      ? {
          width: Math.max(1, Math.round((srcDims.width * percentScale) / 100)),
          height: Math.max(1, Math.round((srcDims.height * percentScale) / 100)),
        }
      : { width: targetW, height: targetH };

  const estimatedDims =
    srcDims && fitMode === "fit"
      ? calculateFitDimensions(srcDims.width, srcDims.height, requestedDims.width, requestedDims.height)
      : requestedDims;

  const pixelLimitExceeded =
    requestedDims.width * requestedDims.height > IMAGE_RESOURCE_LIMITS.maxPixels;

  const handleConvert = async () => {
    if (!imageFile || pixelLimitExceeded || isWorking) return;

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
      const created = await submitResizeImageJob(
        imageFile,
        {
          width: requestedDims.width,
          height: requestedDims.height,
          fitMode: scaleType === "percent" ? "fit" : fitMode,
          outputFormat: outputFormat === "auto" ? undefined : outputFormat,
          matteColor,
          stripMetadata,
          outputFilename: outputFilename.trim() || undefined,
        },
        (uploadPct) => {
          setPercent(uploadPct);
          setMessage(
            uploadPct < 100
              ? `Uploading image... ${uploadPct}%`
              : "Upload complete. Resizing image...",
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
              setError(finalJob.error ?? "Resize failed.");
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
            if (latest.status === "failed") setError(latest.error ?? "Resize failed.");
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
    setSrcDims(null);
    setFileError(null);
    setError(null);
    setJob(null);
    setIsWorking(false);
    setStage("file-selection");
    setPercent(0);
    setMessage("");
    setOutputFilename("");
    setFitMode("fit");
    setLockAspect(true);
    setScaleType("pixels");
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

  const willFlattenAlpha =
    Boolean(inspection?.hasAlpha) &&
    outputFormat !== "auto" &&
    !formatSupportsAlpha(outputFormat.toUpperCase());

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
                Image resized successfully
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">{out.filename}</p>
            </div>
          </div>

          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              await deleteJob(job.id, job.downloadToken ?? downloadTokenRef.current).catch(() => {});
              handleResetAll();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete file now
          </Button>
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
              <div className="text-[var(--text-secondary)]">Output dimensions</div>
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
            alt="Resized output preview"
            className="max-h-[400px] rounded-lg object-contain"
          />
        </div>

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
            Resize another image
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
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Image file</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Standalone raster images only (no PDF)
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
          accept=".jpg,.jpeg,.png,.gif,.bmp,.webp,.tif,.tiff,.heic,.psd,image/*"
          disabled={isWorking}
          onChange={(e) => {
            if (e.target.files?.[0]) handleSelectFile(e.target.files[0]);
            e.target.value = "";
          }}
          className="sr-only"
          aria-label="Upload image file"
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
              if (e.dataTransfer.files?.[0]) handleSelectFile(e.dataTransfer.files[0]);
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
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 flex items-center gap-3">
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Selected image thumbnail"
                className="h-14 w-14 rounded-lg object-cover border border-[var(--border-color)] shrink-0"
              />
            )}
            <div className="min-w-0">
              <p className="font-medium text-sm text-[var(--text-primary)] truncate">
                {imageFile.name}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {formatBytes(imageFile.size)}
                {inspecting ? " · Inspecting..." : ""}
                {srcDims ? ` · Original: ${srcDims.width} × ${srcDims.height}px` : ""}
                {inspection?.hasAlpha ? " · Alpha" : ""}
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

      {/* Dimensions & Mode */}
      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Resize settings</h2>
          {srcDims && (
            <span className="text-xs text-[var(--brand-primary)] font-medium">
              Estimated output: {estimatedDims.width} × {estimatedDims.height}px
            </span>
          )}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setScaleType("pixels")}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-[border-color] ${
              scaleType === "pixels"
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-primary)]"
            }`}
          >
            Exact pixels
          </button>
          <button
            type="button"
            onClick={() => setScaleType("percent")}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-[border-color] ${
              scaleType === "percent"
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-primary)]"
            }`}
          >
            Percentage
          </button>
        </div>

        {scaleType === "percent" ? (
          <label className="block space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="font-medium text-[var(--text-primary)]">Scale ({percentScale}%)</span>
              <span className="text-[var(--text-secondary)]">10% – 400%</span>
            </div>
            <input
              type="range"
              min={10}
              max={400}
              step={5}
              value={percentScale}
              onChange={(e) => setPercentScale(Number(e.target.value))}
              className="w-full accent-[var(--brand-primary)]"
            />
          </label>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-[var(--text-secondary)]">Width (px)</span>
                <input
                  type="number"
                  min={1}
                  max={IMAGE_RESOURCE_LIMITS.maxDimension}
                  value={targetW}
                  onChange={(e) => handleWidthChange(Number(e.target.value))}
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-[var(--text-secondary)]">Height (px)</span>
                <input
                  type="number"
                  min={1}
                  max={IMAGE_RESOURCE_LIMITS.maxDimension}
                  value={targetH}
                  onChange={(e) => handleHeightChange(Number(e.target.value))}
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={lockAspect}
                onChange={(e) => setLockAspect(e.target.checked)}
                className="accent-[var(--brand-primary)]"
              />
              <span>Lock aspect ratio (recommended)</span>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">Fit mode</span>
              <select
                value={fitMode}
                onChange={(e) => setFitMode(e.target.value as ResizeMode)}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="fit">Fit / Contain (preserve proportions, no crop)</option>
                <option value="cover">Fill / Crop (fill exact box, center crop)</option>
                <option value="stretch">Stretch (distorts aspect ratio)</option>
              </select>
            </label>
          </div>
        )}

        {pixelLimitExceeded && (
          <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
            Output dimensions exceed the maximum allowed pixel limit (128 MP).
          </p>
        )}
      </div>

      <CollapsibleSection
        title="Output format & metadata options"
        description="Auto preserves format/alpha; optional privacy metadata stripping"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Output format</span>
            <select
              disabled={isWorking}
              value={outputFormat}
              onChange={(e) => setOutputFormat(e.target.value as BlurOutputFormat | "auto")}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="auto">Auto (preserve format / alpha)</option>
              {BLUR_OUTPUT_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt.toUpperCase()}
                </option>
              ))}
            </select>
          </label>

          {willFlattenAlpha && (
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                Matte background (flattens alpha)
              </span>
              <input
                type="color"
                disabled={isWorking}
                value={matteColor}
                onChange={(e) => setMatteColor(e.target.value)}
                className="h-9 w-16 cursor-pointer rounded border border-[var(--border-color)] bg-transparent p-0.5"
              />
            </label>
          )}

          <label className="space-y-1 text-xs sm:col-span-2">
            <span className="font-medium text-[var(--text-secondary)]">Output filename</span>
            <input
              type="text"
              disabled={isWorking}
              value={outputFilename}
              onChange={(e) => setOutputFilename(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] sm:col-span-2">
            <input
              type="checkbox"
              disabled={isWorking}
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
            <ProgressBar percent={percent} label={message || "Resizing image..."} />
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
            disabled={!imageFile || pixelLimitExceeded || inspecting}
            onClick={handleConvert}
            className="w-full"
          >
            Resize image ({estimatedDims.width} × {estimatedDims.height}px)
          </Button>
        )}

        <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)]">
          <ShieldAlert
            className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--brand-terracotta)]"
            aria-hidden="true"
          />
          <span>
            Images are uploaded to the processing service for native ImageMagick Lanczos resizing. Source uploads are deleted immediately after processing and outputs expire after 60 minutes.
          </span>
        </div>
      </div>
    </div>
  );
}
