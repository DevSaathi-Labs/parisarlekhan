"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Stamp,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  BLUR_OUTPUT_FORMATS,
  formatBytes,
  formatSupportsAlpha,
  WATERMARK_FONTS,
  WATERMARK_POSITIONS,
  type BlurOutputFormat,
  type ImageInspectionResult,
  type JobPublicRecord,
  type JobStage,
  type WatermarkFont,
  type WatermarkPosition,
} from "@convertonlinething/shared";
import {
  deleteJob,
  getJobDownloadUrl,
  getJobEventsUrl,
  getJobStatus,
  inspectMediaFile,
  submitWatermarkImageJob,
} from "@/lib/api-client";
import { validateImageSelection, validatePairSize } from "@/lib/file-validation";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

const POS_CLASS: Record<WatermarkPosition, string> = {
  "top-left": "top-3 left-3",
  "top-center": "top-3 left-1/2 -translate-x-1/2",
  "top-right": "top-3 right-3",
  center: "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2",
  "bottom-left": "bottom-3 left-3",
  "bottom-center": "bottom-3 left-1/2 -translate-x-1/2",
  "bottom-right": "bottom-3 right-3",
};

export function WatermarkImageWorkbench() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [dragging, setDragging] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<ImageInspectionResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [type, setType] = useState<"text" | "logo">("text");
  const [text, setText] = useState("convertonlinething");
  const [font, setFont] = useState<WatermarkFont>("sans-serif");
  const [fontSizePercent, setFontSizePercent] = useState(5);
  const [textColor, setTextColor] = useState("#FFFFFF");
  const [logoScalePercent, setLogoScalePercent] = useState(20);
  const [opacity, setOpacity] = useState(0.75);
  const [position, setPosition] = useState<WatermarkPosition>("bottom-right");
  const [marginPercent, setMarginPercent] = useState(3);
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
      if (logoUrl) URL.revokeObjectURL(logoUrl);
    };
  }, [logoUrl]);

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
    setType("text");
    setText("convertonlinething");
    setFont("sans-serif");
    setFontSizePercent(5);
    setTextColor("#FFFFFF");
    setLogoScalePercent(20);
    setOpacity(0.75);
    setPosition("bottom-right");
    setMarginPercent(3);
    setOutputFormat("auto");
    setMatteColor("#FFFFFF");
    setStripMetadata(false);
  };

  const handleSelectBase = (file: File) => {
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
    setOutputFilename(file.name.replace(/\.[^.]+$/, "") + "-watermarked");

    void inspectMediaFile(file, "image")
      .then((res) => {
        if (res.kind === "image") setInspection(res.image);
      })
      .catch((err) => {
        setFileError(err instanceof Error ? err.message : "Could not inspect base image.");
      });
  };

  const handleSelectLogo = (file: File) => {
    const check = validateImageSelection(file);
    if (!check.valid) {
      setFileError(check.error ?? "Invalid logo image.");
      return;
    }
    const pair = validatePairSize(imageFile, file);
    if (!pair.valid) {
      setFileError(pair.error ?? "Combined size exceeds limit.");
      return;
    }
    if (logoUrl) URL.revokeObjectURL(logoUrl);
    setFileError(null);
    setLogoFile(file);
    setLogoUrl(URL.createObjectURL(file));
  };

  const handleConvert = async () => {
    if (!imageFile || isWorking) return;
    if (type === "logo" && !logoFile) {
      setError("Please upload a logo image for logo watermark mode.");
      return;
    }
    if (type === "text" && !text.trim()) {
      setError("Please enter watermark text.");
      return;
    }

    closeStreams();
    terminalRef.current = false;
    setError(null);
    setJob(null);
    setIsWorking(true);
    setStage("uploading");
    setPercent(0);
    setMessage("Uploading files...");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const created = await submitWatermarkImageJob(
        imageFile,
        type === "logo" ? logoFile : null,
        {
          type,
          text,
          font,
          fontSizePercent,
          textColor,
          logoScalePercent,
          opacity,
          position,
          marginPercent,
          outputFormat: outputFormat === "auto" ? undefined : outputFormat,
          matteColor,
          stripMetadata,
          outputFilename: outputFilename.trim() || undefined,
        },
        (uploadPct) => {
          setPercent(uploadPct);
          setMessage(
            uploadPct < 100
              ? `Uploading... ${uploadPct}%`
              : "Upload complete. Applying watermark...",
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
              setError(finalJob.error ?? "Watermark failed.");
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
            if (latest.status === "failed") setError(latest.error ?? "Watermark failed.");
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
    if (logoUrl) URL.revokeObjectURL(logoUrl);
    setImageFile(null);
    setPreviewUrl(null);
    setLogoFile(null);
    setLogoUrl(null);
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
                Watermark applied successfully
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

        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 flex justify-center">
          <img
            src={downloadUrl}
            alt="Watermarked output preview"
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
            Watermark another
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Base image upload */}
      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
              <Stamp className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Base image</h2>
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
            if (e.target.files?.[0]) handleSelectBase(e.target.files[0]);
            e.target.value = "";
          }}
          className="sr-only"
          aria-label="Upload base image"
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
              if (e.dataTransfer.files?.[0]) handleSelectBase(e.dataTransfer.files[0]);
            }}
            className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
              dragging
                ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)]"
                : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[var(--brand-primary)]/60"
            }`}
          >
            <UploadCloud className="h-7 w-7 text-[var(--brand-primary)]" aria-hidden="true" />
            <span className="text-sm font-medium text-[var(--text-primary)]">
              Drop a base image here or browse
            </span>
          </button>
        ) : (
          <p className="text-xs text-[var(--text-secondary)]">
            <span className="font-medium text-[var(--text-primary)]">{imageFile.name}</span> ·{" "}
            {formatBytes(imageFile.size)}
            {inspection ? ` · ${inspection.format} · ${inspection.width} × ${inspection.height}` : ""}
          </p>
        )}

        {fileError && (
          <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
            {fileError}
          </p>
        )}
      </div>

      {/* Live Preview */}
      {previewUrl && (
        <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-3 shadow-card">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Placement preview</h2>
          <div className="flex justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
            <div className="relative inline-block overflow-hidden max-w-full">
              <img
                src={previewUrl}
                alt="Base watermark preview"
                className="block max-h-[360px] max-w-full w-auto h-auto"
              />
              {type === "text" && text.trim() && (
                <span
                  style={{
                    color: textColor,
                    opacity,
                  }}
                  className={`pointer-events-none absolute font-semibold whitespace-nowrap drop-shadow ${POS_CLASS[position]}`}
                >
                  {text}
                </span>
              )}
              {type === "logo" && logoUrl && (
                <img
                  src={logoUrl}
                  alt="Logo watermark preview"
                  style={{ opacity, width: `${logoScalePercent}%` }}
                  className={`pointer-events-none absolute object-contain ${POS_CLASS[position]}`}
                />
              )}
            </div>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Preview is approximate. Final watermark scaling, font rendering and compositing are performed natively by ImageMagick.
          </p>
        </div>
      )}

      {/* Watermark settings */}
      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Watermark settings</h2>
          <Button variant="ghost" size="sm" onClick={resetSettings}>
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset
          </Button>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setType("text")}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium ${
              type === "text"
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-primary)]"
            }`}
          >
            Text watermark
          </button>
          <button
            type="button"
            onClick={() => setType("logo")}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium ${
              type === "logo"
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-primary)]"
            }`}
          >
            Logo image
          </button>
        </div>

        {type === "text" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="font-medium text-[var(--text-secondary)]">Text (max 120 chars)</span>
              <input
                type="text"
                maxLength={120}
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">Font (allowlist)</span>
              <select
                value={font}
                onChange={(e) => setFont(e.target.value as WatermarkFont)}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                {WATERMARK_FONTS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">
                Size ({fontSizePercent}% of height)
              </span>
              <input
                type="range"
                min={2}
                max={15}
                value={fontSizePercent}
                onChange={(e) => setFontSizePercent(Number(e.target.value))}
                className="w-full accent-[var(--brand-primary)]"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span>Text color</span>
              <input
                type="color"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="h-8 w-12 cursor-pointer rounded border border-[var(--border-color)] bg-transparent p-0.5"
              />
            </label>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <input
              ref={logoInputRef}
              type="file"
              accept=".png,.webp,.jpg,.jpeg,.gif,image/*"
              onChange={(e) => {
                if (e.target.files?.[0]) handleSelectLogo(e.target.files[0]);
                e.target.value = "";
              }}
              className="sr-only"
              aria-label="Upload logo watermark"
            />
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="secondary" size="sm" onClick={() => logoInputRef.current?.click()}>
                {logoFile ? "Replace logo" : "Upload logo image"}
              </Button>
              {logoFile && <span className="text-[var(--text-secondary)]">{logoFile.name}</span>}
            </div>
            <label className="block space-y-1">
              <span className="font-medium text-[var(--text-secondary)]">
                Logo width ({logoScalePercent}% of base width)
              </span>
              <input
                type="range"
                min={5}
                max={60}
                value={logoScalePercent}
                onChange={(e) => setLogoScalePercent(Number(e.target.value))}
                className="w-full accent-[var(--brand-primary)]"
              />
            </label>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3 text-xs pt-2 border-t border-[var(--border-color)]">
          <label className="space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">Position</span>
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value as WatermarkPosition)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {WATERMARK_POSITIONS.map((pos) => (
                <option key={pos} value={pos}>
                  {pos.replace("-", " ")}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">
              Opacity ({Math.round(opacity * 100)}%)
            </span>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="w-full accent-[var(--brand-primary)]"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">
              Margin ({marginPercent}%)
            </span>
            <input
              type="range"
              min={0}
              max={20}
              value={marginPercent}
              onChange={(e) => setMarginPercent(Number(e.target.value))}
              className="w-full accent-[var(--brand-primary)]"
            />
          </label>
        </div>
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
            <ProgressBar percent={percent} label={message || "Applying watermark..."} />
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
            Apply watermark
          </Button>
        )}

        <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)]">
          <ShieldAlert
            className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--brand-terracotta)]"
            aria-hidden="true"
          />
          <span>
            Images are uploaded to the processing service for native ImageMagick compositing. Source uploads are deleted immediately after processing and outputs expire after 60 minutes.
          </span>
        </div>
      </div>
    </div>
  );
}
