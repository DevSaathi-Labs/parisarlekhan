"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  Minimize2,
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
  submitCompressImageJob,
} from "@/lib/api-client";
import { validateImageSelection } from "@/lib/file-validation";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

export function CompressImageWorkbench() {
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

  const [outputFormat, setOutputFormat] = useState<BlurOutputFormat | "auto">("auto");
  const [quality, setQuality] = useState(78);
  const [webpLossless, setWebpLossless] = useState(false);
  const [jpegChroma420, setJpegChroma420] = useState(true);
  const [pngQuantize, setPngQuantize] = useState(false);
  const [pngColors, setPngColors] = useState(256);
  const [enableResize, setEnableResize] = useState(false);
  const [maxDimension, setMaxDimension] = useState(1920);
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
    setFileError(null);
    setError(null);
    setInspection(null);
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setOutputFilename(file.name.replace(/\.[^.]+$/, "") + "-compressed");

    void inspectMediaFile(file, "image")
      .then((res) => {
        if (res.kind === "image") setInspection(res.image);
      })
      .catch((err) => {
        setFileError(err instanceof Error ? err.message : "Could not inspect image.");
      });
  };

  const resolvedFormat = (() => {
    if (outputFormat !== "auto") return outputFormat.toUpperCase();
    const src = (inspection?.format ?? "PNG").toUpperCase();
    if (src === "JPG") return "JPEG";
    return src;
  })();

  const willFlattenAlpha =
    Boolean(inspection?.hasAlpha) && !formatSupportsAlpha(resolvedFormat);

  const handleConvert = async () => {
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
      const created = await submitCompressImageJob(
        imageFile,
        {
          outputFormat: outputFormat === "auto" ? undefined : outputFormat,
          quality,
          webpLossless,
          jpegChroma420,
          pngQuantize,
          pngColors,
          maxDimension: enableResize ? maxDimension : undefined,
          matteColor,
          stripMetadata,
          outputFilename: outputFilename.trim() || undefined,
        },
        (uploadPct) => {
          setPercent(uploadPct);
          setMessage(
            uploadPct < 100
              ? `Uploading image... ${uploadPct}%`
              : "Upload complete. Compressing image...",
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
              setError(finalJob.error ?? "Compression failed.");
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
            if (latest.status === "failed") setError(latest.error ?? "Compression failed.");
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
    const origBytes = imageFile?.size ?? 0;
    const diffBytes = origBytes > 0 ? origBytes - out.sizeBytes : 0;
    const diffPct = origBytes > 0 ? (diffBytes / origBytes) * 100 : 0;

    return (
      <section className="rounded-card border border-[var(--brand-primary)]/40 bg-[var(--bg-surface)] p-6 space-y-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Compression complete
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

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Original size</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {formatBytes(origBytes)}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Output size</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {formatBytes(out.sizeBytes)}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Actual difference</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {diffBytes > 0
                ? `-${diffPct.toFixed(1)}% smaller`
                : diffBytes < 0
                  ? `+${Math.abs(diffPct).toFixed(1)}% larger`
                  : "0% (same size)"}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Format</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)] uppercase">
              {out.format}
            </div>
          </div>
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
            alt="Compressed output preview"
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
            Compress another
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Image file</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                JPEG, PNG, WebP, TIFF, BMP, GIF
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
          accept=".jpg,.jpeg,.png,.gif,.bmp,.webp,.tif,.tiff,image/*"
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
                {inspection ? ` · ${inspection.format} · ${inspection.width} × ${inspection.height}` : ""}
                {inspection?.hasAlpha ? " · Alpha" : ""}
                {inspection && inspection.frameCount > 1 ? ` · ${inspection.frameCount} frames` : ""}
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

      {/* Format-aware compression controls */}
      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Format-aware compression ({resolvedFormat})
        </h2>

        <label className="block space-y-1 text-xs">
          <span className="font-medium text-[var(--text-secondary)]">Output format</span>
          <select
            value={outputFormat}
            onChange={(e) => setOutputFormat(e.target.value as BlurOutputFormat | "auto")}
            className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="auto">Auto (keep original / alpha)</option>
            {BLUR_OUTPUT_FORMATS.map((fmt) => (
              <option key={fmt} value={fmt}>
                {fmt.toUpperCase()}
              </option>
            ))}
          </select>
        </label>

        {resolvedFormat === "JPEG" && (
          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <div className="flex justify-between">
                <span className="font-medium text-[var(--text-primary)]">
                  JPEG quality ({quality})
                </span>
                <span className="text-[var(--text-secondary)]">Lossy</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-[var(--brand-primary)]"
              />
            </label>
            <label className="flex items-center gap-2 text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={jpegChroma420}
                onChange={(e) => setJpegChroma420(e.target.checked)}
                className="accent-[var(--brand-primary)]"
              />
              <span>Use 4:2:0 chroma subsampling (smaller files for photos)</span>
            </label>
          </div>
        )}

        {resolvedFormat === "WEBP" && (
          <div className="space-y-3 text-xs">
            <label className="flex items-center gap-2 text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={webpLossless}
                onChange={(e) => setWebpLossless(e.target.checked)}
                className="accent-[var(--brand-primary)]"
              />
              <span>Lossless WebP mode</span>
            </label>
            {!webpLossless && (
              <label className="block space-y-1">
                <span className="font-medium text-[var(--text-primary)]">
                  WebP lossy quality ({quality})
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
        )}

        {resolvedFormat === "PNG" && (
          <div className="space-y-3 text-xs">
            <p className="text-[var(--text-secondary)]">
              Applies lossless zlib level-9 PNG compression by default.
            </p>
            <label className="flex items-center gap-2 text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={pngQuantize}
                onChange={(e) => setPngQuantize(e.target.checked)}
                className="accent-[var(--brand-primary)]"
              />
              <span>Reduce palette colors (lossy — may cause banding)</span>
            </label>
            {pngQuantize && (
              <label className="block space-y-1">
                <span className="font-medium text-[var(--text-secondary)]">
                  Max colors ({pngColors})
                </span>
                <input
                  type="range"
                  min={16}
                  max={256}
                  step={16}
                  value={pngColors}
                  onChange={(e) => setPngColors(Number(e.target.value))}
                  className="w-full accent-[var(--brand-primary)]"
                />
              </label>
            )}
          </div>
        )}

        {resolvedFormat === "TIFF" && (
          <p className="text-xs text-[var(--text-secondary)]">
            Uses lossless LZW compression. No lossy quality slider applies to this path.
          </p>
        )}

        {resolvedFormat === "BMP" && (
          <p className="text-xs text-[var(--status-warning-text)]">
            BMP is uncompressed and typically will not reduce file size. Choose WebP, JPEG or PNG for meaningful savings.
          </p>
        )}

        {resolvedFormat === "GIF" && (
          <p className="text-xs text-[var(--text-secondary)]">
            Preserves animation frames and optimizes layer differences via ImageMagick.
          </p>
        )}

        {willFlattenAlpha && (
          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span>Matte background (flattens alpha)</span>
            <input
              type="color"
              value={matteColor}
              onChange={(e) => setMatteColor(e.target.value)}
              className="h-8 w-12 cursor-pointer rounded border border-[var(--border-color)] bg-transparent p-0.5"
            />
          </label>
        )}
      </div>

      <CollapsibleSection
        title="Optional resize, metadata & filename"
        description="Explicit resize and privacy-oriented EXIF removal (keeps ICC color profile)"
      >
        <div className="space-y-3 text-xs">
          <label className="flex items-center gap-2 text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={enableResize}
              onChange={(e) => setEnableResize(e.target.checked)}
              className="accent-[var(--brand-primary)]"
            />
            <span>Also scale down if larger than max dimension</span>
          </label>
          {enableResize && (
            <label className="block space-y-1">
              <span className="font-medium text-[var(--text-secondary)]">
                Max width or height (px)
              </span>
              <input
                type="number"
                min={64}
                max={12000}
                value={maxDimension}
                onChange={(e) => setMaxDimension(Math.max(64, Number(e.target.value) || 64))}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>
          )}
          <label className="flex items-center gap-2 text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={stripMetadata}
              onChange={(e) => setStripMetadata(e.target.checked)}
              className="accent-[var(--brand-primary)]"
            />
            <span>Strip EXIF/metadata for smaller size &amp; privacy (keeps ICC color profile)</span>
          </label>
          <label className="block space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">Output filename</span>
            <input
              type="text"
              value={outputFilename}
              onChange={(e) => setOutputFilename(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </label>
        </div>
      </CollapsibleSection>

      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        {isWorking && (
          <div className="space-y-3">
            <ProgressBar percent={percent} label={message || "Compressing image..."} />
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
            Compress image
          </Button>
        )}

        <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)]">
          <ShieldAlert
            className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--brand-terracotta)]"
            aria-hidden="true"
          />
          <span>
            Output size is measured after processing and never guaranteed in advance. Source uploads are deleted immediately after processing and outputs expire after 60 minutes.
          </span>
        </div>
      </div>
    </div>
  );
}
