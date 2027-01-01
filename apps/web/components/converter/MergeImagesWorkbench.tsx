"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  LayoutGrid,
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
  MERGE_IMAGES_MAX_COUNT,
  MERGE_IMAGES_MIN_COUNT,
  MERGE_LAYOUTS,
  type BlurOutputFormat,
  type JobPublicRecord,
  type JobStage,
  type MergeLayout,
} from "@convertonlinething/shared";
import {
  deleteJob,
  getJobDownloadUrl,
  getJobEventsUrl,
  getJobStatus,
  submitMergeImagesJob,
} from "@/lib/api-client";
import { validateImageSelection } from "@/lib/file-validation";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

interface SelectedItem {
  id: string;
  file: File;
  url: string;
  width?: number;
  height?: number;
}

export function MergeImagesWorkbench() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [items, setItems] = useState<SelectedItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [layout, setLayout] = useState<MergeLayout>("horizontal");
  const [columns, setColumns] = useState<string>("");
  const [gapPx, setGapPx] = useState<number>(12);
  const [paddingPx, setPaddingPx] = useState<number>(16);
  const [backgroundColor, setBackgroundColor] = useState("#FFFFFF");
  const [transparentBackground, setTransparentBackground] = useState(false);
  const [outputFormat, setOutputFormat] = useState<BlurOutputFormat>("png");
  const [stripMetadata, setStripMetadata] = useState(false);
  const [outputFilename, setOutputFilename] = useState("merged-images");

  const [isWorking, setIsWorking] = useState(false);
  const [stage, setStage] = useState<JobStage>("file-selection");
  const [percent, setPercent] = useState(0);
  const [message, setMessage] = useState("");
  const [job, setJob] = useState<JobPublicRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  const addFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setFileError(null);
    const next: SelectedItem[] = [];

    for (const file of Array.from(fileList)) {
      if (items.length + next.length >= MERGE_IMAGES_MAX_COUNT) {
        setFileError(`Maximum ${MERGE_IMAGES_MAX_COUNT} images allowed.`);
        break;
      }
      const check = validateImageSelection(file);
      if (!check.valid) {
        setFileError(check.error ?? "Invalid image file.");
        continue;
      }
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const url = URL.createObjectURL(file);
      const entry: SelectedItem = { id, file, url };
      next.push(entry);

      const img = new Image();
      img.onload = () => {
        setItems((prev) =>
          prev.map((it) =>
            it.id === id ? { ...it, width: img.naturalWidth, height: img.naturalHeight } : it,
          ),
        );
      };
      img.src = url;
    }

    if (next.length > 0) {
      setItems((prev) => [...prev, ...next]);
    }
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((i) => i.id !== id);
    });
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    setItems((prev) => {
      const nextIdx = index + delta;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const handleConvert = async () => {
    if (items.length < MERGE_IMAGES_MIN_COUNT || isWorking) return;

    closeStreams();
    terminalRef.current = false;
    setError(null);
    setJob(null);
    setIsWorking(true);
    setStage("uploading");
    setPercent(0);
    setMessage("Uploading images...");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const created = await submitMergeImagesJob(
        items.map((i) => i.file),
        {
          layout,
          columns: layout === "grid" && columns ? Number(columns) : undefined,
          gapPx,
          paddingPx,
          backgroundColor,
          transparentBackground,
          outputFormat,
          stripMetadata,
          outputFilename: outputFilename.trim() || undefined,
        },
        (uploadPct) => {
          setPercent(uploadPct);
          setMessage(
            uploadPct < 100
              ? `Uploading images... ${uploadPct}%`
              : "Upload complete. Merging images...",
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
              setError(finalJob.error ?? "Merge failed.");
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
            if (latest.status === "failed") setError(latest.error ?? "Merge failed.");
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
    for (const item of items) URL.revokeObjectURL(item.url);
    setItems([]);
    setFileError(null);
    setError(null);
    setJob(null);
    setIsWorking(false);
    setStage("file-selection");
    setPercent(0);
    setMessage("");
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

  const supportsAlpha = formatSupportsAlpha(outputFormat.toUpperCase());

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
                Images merged successfully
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
              <div className="text-[var(--text-secondary)]">Canvas dimensions</div>
              <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {out.width} × {out.height}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 flex justify-center">
          <img
            src={downloadUrl}
            alt="Merged output preview"
            className="max-h-[420px] rounded-lg object-contain"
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
            Merge more images
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Multi-upload card */}
      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Images ({items.length}/{MERGE_IMAGES_MAX_COUNT})
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Add 2–20 standalone raster images (not PDF merge)
              </p>
            </div>
          </div>

          {items.length > 0 && !isWorking && (
            <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
              Add more
            </Button>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.gif,.bmp,.webp,.tif,.tiff,.heic,.psd,image/*"
          disabled={isWorking}
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
          className="sr-only"
          aria-label="Upload images to merge"
        />

        <button
          type="button"
          disabled={isWorking || items.length >= MERGE_IMAGES_MAX_COUNT}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            if (!isWorking) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
            dragging
              ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)]"
              : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[var(--brand-primary)]/60"
          }`}
        >
          <UploadCloud className="h-6 w-6 text-[var(--brand-primary)]" aria-hidden="true" />
          <span className="text-sm font-medium text-[var(--text-primary)]">
            Drop images here or browse
          </span>
        </button>

        {items.length > 0 && (
          <ul className="space-y-2">
            {items.map((item, idx) => (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-2.5"
              >
                <span className="w-5 text-center text-xs font-semibold text-[var(--text-secondary)]">
                  {idx + 1}
                </span>
                <img
                  src={item.url}
                  alt={item.file.name}
                  className="h-11 w-11 rounded-lg object-cover border border-[var(--border-color)] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                    {item.file.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {formatBytes(item.file.size)}
                    {item.width && item.height ? ` · ${item.width} × ${item.height}` : ""}
                  </p>
                </div>
                {!isWorking && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveItem(idx, -1)}
                      aria-label={`Move ${item.file.name} up`}
                      className="rounded-lg border border-[var(--border-color)] p-1.5 text-[var(--text-secondary)] disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      onClick={() => moveItem(idx, 1)}
                      aria-label={`Move ${item.file.name} down`}
                      className="rounded-lg border border-[var(--border-color)] p-1.5 text-[var(--text-secondary)] disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Remove ${item.file.name}`}
                      className="rounded-lg border border-[var(--border-color)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--status-error-text)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {fileError && (
          <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
            {fileError}
          </p>
        )}
      </div>

      {/* Layout Settings */}
      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Layout</h2>
        <div className="flex flex-wrap gap-2">
          {MERGE_LAYOUTS.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLayout(l)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium capitalize ${
                layout === l
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-primary)]"
              }`}
            >
              {l === "horizontal"
                ? "Horizontal strip"
                : l === "vertical"
                  ? "Vertical strip"
                  : "Grid"}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          {layout === "grid" && (
            <label className="space-y-1">
              <span className="font-medium text-[var(--text-secondary)]">Columns</span>
              <select
                value={columns}
                onChange={(e) => setColumns(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="">Auto balanced</option>
                {[2, 3, 4, 5, 6].map((c) => (
                  <option key={c} value={String(c)}>
                    {c} columns
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">Spacing / gap (px)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={gapPx}
              onChange={(e) => setGapPx(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">Outer padding (px)</span>
            <input
              type="number"
              min={0}
              max={200}
              value={paddingPx}
              onChange={(e) => setPaddingPx(Math.max(0, Math.min(200, Number(e.target.value) || 0)))}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </label>
        </div>
      </div>

      <CollapsibleSection
        title="Background, format & metadata"
        description="Output format, background color or transparency, and filename"
      >
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">Output format</span>
            <select
              value={outputFormat}
              onChange={(e) => setOutputFormat(e.target.value as BlurOutputFormat)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              {BLUR_OUTPUT_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt.toUpperCase()}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">Output filename</span>
            <input
              type="text"
              value={outputFilename}
              onChange={(e) => setOutputFilename(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </label>

          {supportsAlpha && (
            <label className="flex items-center gap-2 text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={transparentBackground}
                onChange={(e) => setTransparentBackground(e.target.checked)}
                className="accent-[var(--brand-primary)]"
              />
              <span>Transparent background</span>
            </label>
          )}

          {(!transparentBackground || !supportsAlpha) && (
            <label className="flex items-center gap-2 text-[var(--text-secondary)]">
              <span>Background color</span>
              <input
                type="color"
                value={backgroundColor}
                onChange={(e) => setBackgroundColor(e.target.value)}
                className="h-8 w-12 cursor-pointer rounded border border-[var(--border-color)] bg-transparent p-0.5"
              />
            </label>
          )}

          <label className="flex items-center gap-2 text-[var(--text-primary)] sm:col-span-2">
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
            <ProgressBar percent={percent} label={message || "Merging images..."} />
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
            disabled={items.length < MERGE_IMAGES_MIN_COUNT}
            onClick={handleConvert}
            className="w-full"
          >
            Merge {items.length} image{items.length === 1 ? "" : "s"}
          </Button>
        )}

        <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)]">
          <ShieldAlert
            className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--brand-terracotta)]"
            aria-hidden="true"
          />
          <span>
            Images are uploaded to the processing service for native ImageMagick composition. Source uploads are deleted immediately after processing and outputs expire after 60 minutes.
          </span>
        </div>
      </div>
    </div>
  );
}
