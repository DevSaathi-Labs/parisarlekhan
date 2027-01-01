"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Crop,
  Download,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  BLUR_OUTPUT_FORMATS,
  formatBytes,
  formatSupportsAlpha,
  validateCropBounds,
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
  submitCutImageJob,
} from "@/lib/api-client";
import { validateImageSelection } from "@/lib/file-validation";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

const ASPECT_PRESETS = [
  { id: "free", label: "Free", ratio: null },
  { id: "1:1", label: "1:1", ratio: 1 },
  { id: "4:3", label: "4:3", ratio: 4 / 3 },
  { id: "3:2", label: "3:2", ratio: 3 / 2 },
  { id: "16:9", label: "16:9", ratio: 16 / 9 },
  { id: "9:16", label: "9:16", ratio: 9 / 16 },
  { id: "original", label: "Original", ratio: "original" as const },
] as const;

export function CutImageWorkbench() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null,
  );

  const [draggingFile, setDraggingFile] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<ImageInspectionResult | null>(null);
  const [imgSize, setImgSize] = useState<{ width: number; height: number } | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [preset, setPreset] = useState<string>("free");
  const [cropX, setCropX] = useState<number>(0);
  const [cropY, setCropY] = useState<number>(0);
  const [cropW, setCropW] = useState<number>(100);
  const [cropH, setCropH] = useState<number>(100);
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

  const applyPreset = (presetId: string, dims?: { width: number; height: number }) => {
    const size = dims ?? imgSize;
    setPreset(presetId);
    if (!size) return;

    const found = ASPECT_PRESETS.find((p) => p.id === presetId);
    if (!found || found.ratio === null) {
      setCropX(0);
      setCropY(0);
      setCropW(size.width);
      setCropH(size.height);
      return;
    }

    const ratio = found.ratio === "original" ? size.width / size.height : found.ratio;
    let w = size.width;
    let h = Math.round(w / ratio);
    if (h > size.height) {
      h = size.height;
      w = Math.round(h * ratio);
    }
    w = Math.max(1, Math.min(size.width, w));
    h = Math.max(1, Math.min(size.height, h));
    setCropX(Math.floor((size.width - w) / 2));
    setCropY(Math.floor((size.height - h) / 2));
    setCropW(w);
    setCropH(h);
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
    setImgSize(null);
    setImageFile(file);
    setPreviewUrl(url);
    setOutputFilename(file.name.replace(/\.[^.]+$/, "") + "-cropped");

    const img = new Image();
    img.onload = () => {
      const dims = { width: img.naturalWidth, height: img.naturalHeight };
      setImgSize(dims);
      applyPreset("free", dims);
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
          setImgSize(dims);
          setCropX(0);
          setCropY(0);
          setCropW(dims.width);
          setCropH(dims.height);
        }
      })
      .catch((err) => {
        setFileError(err instanceof Error ? err.message : "Could not inspect image.");
      })
      .finally(() => setInspecting(false));
  };

  const boundsCheck = imgSize
    ? validateCropBounds(
        { x: cropX, y: cropY, width: cropW, height: cropH },
        imgSize.width,
        imgSize.height,
      )
    : { valid: false };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imgSize || isWorking) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: cropX,
      origY: cropY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !imgSize || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dxPx = ((e.clientX - dragRef.current.startX) / rect.width) * imgSize.width;
    const dyPx = ((e.clientY - dragRef.current.startY) / rect.height) * imgSize.height;

    const nextX = Math.max(
      0,
      Math.min(imgSize.width - cropW, Math.round(dragRef.current.origX + dxPx)),
    );
    const nextY = Math.max(
      0,
      Math.min(imgSize.height - cropH, Math.round(dragRef.current.origY + dyPx)),
    );
    setCropX(nextX);
    setCropY(nextY);
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleConvert = async () => {
    if (!imageFile || !boundsCheck.valid || isWorking) return;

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
      const created = await submitCutImageJob(
        imageFile,
        {
          x: cropX,
          y: cropY,
          width: cropW,
          height: cropH,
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
              : "Upload complete. Cropping image...",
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
              setError(finalJob.error ?? "Crop failed.");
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
            if (latest.status === "failed") setError(latest.error ?? "Crop failed.");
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
    setImgSize(null);
    setFileError(null);
    setError(null);
    setJob(null);
    setIsWorking(false);
    setStage("file-selection");
    setPercent(0);
    setMessage("");
    setOutputFilename("");
    setPreset("free");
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
                Image cropped successfully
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

        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 flex justify-center">
          <img
            src={downloadUrl}
            alt="Cropped output preview"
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
            Cut another image
          </Button>
        </div>
      </section>
    );
  }

  const boxStyle = imgSize
    ? {
        left: `${(cropX / imgSize.width) * 100}%`,
        top: `${(cropY / imgSize.height) * 100}%`,
        width: `${(cropW / imgSize.width) * 100}%`,
        height: `${(cropH / imgSize.height) * 100}%`,
      }
    : undefined;

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
              <Crop className="h-4 w-4" aria-hidden="true" />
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
              if (!isWorking) setDraggingFile(true);
            }}
            onDragLeave={() => setDraggingFile(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDraggingFile(false);
              if (e.dataTransfer.files?.[0]) handleSelectFile(e.dataTransfer.files[0]);
            }}
            className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
              draggingFile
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
          <p className="text-xs text-[var(--text-secondary)]">
            <span className="font-medium text-[var(--text-primary)]">{imageFile.name}</span> ·{" "}
            {formatBytes(imageFile.size)}
            {inspecting ? " · Inspecting..." : ""}
            {imgSize ? ` · ${imgSize.width} × ${imgSize.height}px` : ""}
            {inspection?.hasAlpha ? " · Alpha" : ""}
          </p>
        )}

        {fileError && (
          <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
            {fileError}
          </p>
        )}
      </div>

      {/* Crop Workspace */}
      {previewUrl && imgSize && (
        <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Crop workspace</h2>
            <span className="text-xs text-[var(--text-secondary)]">
              Selection: {cropW} × {cropH}px at ({cropX}, {cropY})
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {ASPECT_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={isWorking}
                onClick={() => applyPreset(p.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-[border-color] ${
                  preset === p.id
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                    : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-primary)]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
            <div
              ref={frameRef}
              className="relative inline-block max-w-full select-none touch-none overflow-hidden"
            >
              <img
                src={previewUrl}
                alt="Crop workspace preview"
                draggable={false}
                className="block max-h-[380px] max-w-full w-auto h-auto"
              />
              {boxStyle && (
                <div
                  role="application"
                  aria-label="Draggable crop selection"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{
                    ...boxStyle,
                    boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.45)",
                  }}
                  className="absolute border-2 border-[var(--brand-primary)] cursor-move"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-[var(--text-secondary)]">X (px)</span>
              <input
                type="number"
                min={0}
                max={Math.max(0, imgSize.width - 1)}
                value={cropX}
                onChange={(e) => setCropX(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-[var(--text-secondary)]">Y (px)</span>
              <input
                type="number"
                min={0}
                max={Math.max(0, imgSize.height - 1)}
                value={cropY}
                onChange={(e) => setCropY(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-[var(--text-secondary)]">Width (px)</span>
              <input
                type="number"
                min={1}
                max={imgSize.width}
                value={cropW}
                onChange={(e) => setCropW(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-[var(--text-secondary)]">Height (px)</span>
              <input
                type="number"
                min={1}
                max={imgSize.height}
                value={cropH}
                onChange={(e) => setCropH(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>
          </div>

          {!boundsCheck.valid && boundsCheck.error && (
            <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
              {boundsCheck.error}
            </p>
          )}
        </div>
      )}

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
            <ProgressBar percent={percent} label={message || "Cropping image..."} />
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
            disabled={!imageFile || !boundsCheck.valid || inspecting}
            onClick={handleConvert}
            className="w-full"
          >
            Cut image ({cropW} × {cropH}px)
          </Button>
        )}

        <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)]">
          <ShieldAlert
            className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--brand-terracotta)]"
            aria-hidden="true"
          />
          <span>
            Images are uploaded to the processing service for native ImageMagick cropping. Source uploads are deleted immediately after processing and outputs expire after 60 minutes.
          </span>
        </div>
      </div>
    </div>
  );
}
