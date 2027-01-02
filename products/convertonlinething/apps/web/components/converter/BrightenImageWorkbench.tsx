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
  BLUR_OUTPUT_FORMATS,
  BRIGHTNESS_DEFAULT,
  BRIGHTNESS_MAX,
  BRIGHTNESS_MIN,
  CONTRAST_DEFAULT,
  CONTRAST_MAX,
  CONTRAST_MIN,
  formatBytes,
  formatSupportsAlpha,
  type BlurOutputFormat,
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
  submitBrightenImageJob,
} from "@/lib/api-client";
import { validateImageSelection } from "@/lib/file-validation";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

export function BrightenImageWorkbench() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [dragging, setDragging] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<ImageInspectionResult | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [brightness, setBrightness] = useState<number>(BRIGHTNESS_DEFAULT);
  const [contrast, setContrast] = useState<number>(CONTRAST_DEFAULT);
  const [outputFormat, setOutputFormat] = useState<BlurOutputFormat | "auto">("auto");
  const [matteColor, setMatteColor] = useState("#FFFFFF");
  const [stripMetadata, setStripMetadata] = useState(false);
  const [outputFilename, setOutputFilename] = useState("");
  const [comparePercent, setComparePercent] = useState(50);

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

  const resetSettings = () => {
    setBrightness(BRIGHTNESS_DEFAULT);
    setContrast(CONTRAST_DEFAULT);
    setOutputFormat("auto");
    setMatteColor("#FFFFFF");
    setStripMetadata(false);
    setComparePercent(50);
  };

  const handleSelectFile = (file: File) => {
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
    setOutputFilename(file.name.replace(/\.[^.]+$/, "") + "-brightened");

    setInspecting(true);
    void inspectMediaFile(file, "image")
      .then((res) => {
        if (res.kind === "image") setInspection(res.image);
      })
      .catch((err) => {
        setFileError(err instanceof Error ? err.message : "Could not inspect image.");
      })
      .finally(() => setInspecting(false));
  };

  const handleConvert = async () => {
    if (!imageFile || fileError || isWorking) return;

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
      const created = await submitBrightenImageJob(
        imageFile,
        {
          brightness,
          contrast,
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
              : "Upload complete. Applying adjustment...",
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
              setError(finalJob.error ?? "Adjustment failed.");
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
            if (latest.status === "failed") setError(latest.error ?? "Adjustment failed.");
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
    resetSettings();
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

  const cssBrightness = 1 + brightness / 100;
  const cssContrast = 1 + contrast / 100;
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
                Brightness adjustment complete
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
            alt="Adjusted output preview"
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
            Adjust another image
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
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Image file</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                PNG, JPG, WebP, GIF, BMP, TIFF · Standalone raster images only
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
                {inspection ? ` · ${inspection.format} · ${inspection.width} × ${inspection.height}` : ""}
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

      {previewUrl && (
        <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-3 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Before / after preview
            </h2>
            <span className="text-xs text-[var(--text-secondary)]">
              Brightness {brightness > 0 ? `+${brightness}` : brightness} · Contrast{" "}
              {contrast > 0 ? `+${contrast}` : contrast}
            </span>
          </div>

          <div className="relative mx-auto max-w-xl overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)]">
            <img
              src={previewUrl}
              alt="Brightness preview"
              className="block w-full max-h-[340px] object-contain"
              style={{ filter: `brightness(${cssBrightness}) contrast(${cssContrast})` }}
            />
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - comparePercent}% 0 0)` }}
            >
              <img
                src={previewUrl}
                alt="Original before adjustment"
                className="block w-full max-h-[340px] object-contain"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
            <span>Original</span>
            <input
              type="range"
              min={0}
              max={100}
              value={comparePercent}
              onChange={(e) => setComparePercent(Number(e.target.value))}
              aria-label="Before and after comparison slider"
              className="flex-1 accent-[var(--brand-primary)]"
            />
            <span>Adjusted</span>
          </label>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Preview uses browser CSS filters for immediate feedback. Final output is rendered authoritatively by native ImageMagick.
          </p>
        </div>
      )}

      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Brightness &amp; contrast
          </h2>
          <Button variant="ghost" size="sm" onClick={resetSettings}>
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset to neutral
          </Button>
        </div>

        <label className="block space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="font-medium text-[var(--text-primary)]">
              Brightness ({brightness > 0 ? `+${brightness}` : brightness})
            </span>
            <span className="text-[var(--text-secondary)]">0 = original</span>
          </div>
          <input
            type="range"
            min={BRIGHTNESS_MIN}
            max={BRIGHTNESS_MAX}
            step={1}
            disabled={isWorking}
            value={brightness}
            onChange={(e) => setBrightness(Number(e.target.value))}
            aria-label="Brightness"
            className="w-full accent-[var(--brand-primary)]"
          />
        </label>

        <label className="block space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="font-medium text-[var(--text-primary)]">
              Contrast ({contrast > 0 ? `+${contrast}` : contrast})
            </span>
            <span className="text-[var(--text-secondary)]">Optional · 0 = original</span>
          </div>
          <input
            type="range"
            min={CONTRAST_MIN}
            max={CONTRAST_MAX}
            step={1}
            disabled={isWorking}
            value={contrast}
            onChange={(e) => setContrast(Number(e.target.value))}
            aria-label="Contrast"
            className="w-full accent-[var(--brand-primary)]"
          />
        </label>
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
            <ProgressBar percent={percent} label={message || "Adjusting image..."} />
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
            disabled={!imageFile || Boolean(fileError) || inspecting}
            onClick={handleConvert}
            className="w-full"
          >
            Apply brightness adjustment
          </Button>
        )}

        <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)]">
          <ShieldAlert
            className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--brand-terracotta)]"
            aria-hidden="true"
          />
          <span>
            Images are uploaded to the processing service for native ImageMagick processing. Source uploads are deleted immediately after processing and outputs expire after 60 minutes.
          </span>
        </div>
      </div>
    </div>
  );
}
