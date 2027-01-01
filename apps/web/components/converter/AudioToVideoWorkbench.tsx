"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AudioLines,
  CheckCircle2,
  Download,
  RefreshCw,
  RotateCcw,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  AUDIO_VISUALIZER_STYLES,
  formatBytes,
  formatDuration,
  getImageToVideoDimensions,
  IMAGE_TO_VIDEO_ASPECT_RATIOS,
  IMAGE_TO_VIDEO_FPS,
  IMAGE_TO_VIDEO_RESOLUTIONS,
  type AudioInspectionResult,
  type AudioVisualizerStyle,
  type ImageToVideoAspectRatio,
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
  submitAudioToVideoJob,
} from "@/lib/api-client";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

export function AudioToVideoWorkbench() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [dragging, setDragging] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<AudioInspectionResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [style, setStyle] = useState<AudioVisualizerStyle>("waveform");
  const [aspectRatio, setAspectRatio] = useState<ImageToVideoAspectRatio>("16:9");
  const [resolution, setResolution] = useState<ImageToVideoResolution>("720p");
  const [backgroundColor, setBackgroundColor] = useState("#000000");
  const [accentColor, setAccentColor] = useState("#FA500F");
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

  const handleSelectAudio = (file: File) => {
    if (file.size === 0) {
      setFileError("Selected file is empty.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFileError(null);
    setError(null);
    setInspection(null);
    setAudioFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setOutputFilename(file.name.replace(/\.[^.]+$/, ""));

    void inspectMediaFile(file, "audio")
      .then((res) => {
        if (res.kind === "audio") setInspection(res.audio);
      })
      .catch((err) => {
        setFileError(err instanceof Error ? err.message : "Could not inspect audio file.");
      });
  };

  const targetDims = getImageToVideoDimensions(aspectRatio, resolution);

  const handleRender = async () => {
    if (!audioFile || isWorking) return;

    closeStreams();
    terminalRef.current = false;
    setError(null);
    setJob(null);
    setIsWorking(true);
    setStage("uploading");
    setPercent(0);
    setMessage("Uploading audio...");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const created = await submitAudioToVideoJob(
        audioFile,
        {
          style,
          aspectRatio,
          resolution,
          backgroundColor,
          accentColor,
          fps,
          outputFilename: outputFilename.trim() || undefined,
        },
        (uploadPct) => {
          setPercent(uploadPct);
          setMessage(
            uploadPct < 100
              ? `Uploading audio... ${uploadPct}%`
              : `Upload complete. Rendering ${style} video...`,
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
    setAudioFile(null);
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
      <section className="rounded-2xl border border-[var(--brand-terracotta)]/40 bg-[var(--bg-surface)] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-[var(--brand-terracotta)]" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Visualizer video ready</h2>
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
            Delete file
          </Button>
        </div>

        <video
          src={downloadUrl}
          controls
          className="w-full max-h-[420px] rounded-xl border border-[var(--border-color)] bg-black"
        />

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Duration</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {out.durationSeconds ? formatDuration(out.durationSeconds) : "—"}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Size</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {formatBytes(out.sizeBytes)}
            </div>
          </div>
          {out.width && out.height && (
            <div className="rounded-xl bg-[var(--bg-page)] p-3">
              <div className="text-[var(--text-secondary)]">Resolution</div>
              <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {out.width} × {out.height}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={downloadUrl}
            download={out.filename}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--btn-orange-border)] bg-[var(--btn-orange-bg)] px-6 text-sm font-semibold text-[var(--btn-orange-text)] hover:bg-[var(--btn-orange-hover)] transition-all active:scale-[0.98]"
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
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]">
        Want a simple single-image MP3 music video? Use{" "}
        <Link
          href="/tools/add-image-to-mp3"
          className="font-semibold text-[var(--brand-terracotta)] hover:underline"
        >
          Add Image to MP3
        </Link>
        .
      </div>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <AudioLines className="h-4 w-4 text-[var(--brand-terracotta)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Source audio</h2>
          </div>

          {audioFile && !isWorking && (
            <div className="flex items-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Replace
              </Button>
              <Button variant="danger" size="sm" onClick={handleResetAll} aria-label="Remove audio">
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".mp3,.wav,.m4a,.flac,.ogg,.opus,.aiff,audio/*"
          disabled={isWorking}
          onChange={(e) => {
            if (e.target.files?.[0]) handleSelectAudio(e.target.files[0]);
            e.target.value = "";
          }}
          className="sr-only"
          aria-label="Upload audio file"
        />

        {!audioFile ? (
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
              if (e.dataTransfer.files?.[0]) handleSelectAudio(e.dataTransfer.files[0]);
            }}
            className={`flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
              dragging
                ? "border-[var(--brand-terracotta)] bg-[var(--bg-subtle)]"
                : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[var(--brand-terracotta)]/60"
            }`}
          >
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[var(--brand-terracotta)]">
              <UploadCloud className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="rounded-full border border-[var(--btn-orange-border)] bg-[var(--btn-orange-bg)] px-4 py-1.5 text-xs font-semibold text-[var(--btn-orange-text)]">
              Browse files
            </span>
          </button>
        ) : (
          <div className="space-y-3">
            {previewUrl && <audio src={previewUrl} controls className="w-full" />}
            <p className="text-xs text-[var(--text-secondary)]">
              {audioFile.name} · {formatBytes(audioFile.size)}
              {inspection && inspection.durationSeconds > 0
                ? ` · ${formatDuration(inspection.durationSeconds)}`
                : ""}
              {` · Output: ${targetDims.width} × ${targetDims.height}`}
            </p>
          </div>
        )}

        {fileError && (
          <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
            {fileError}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 text-xs">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Visualizer style</h2>

        <div className="flex flex-wrap gap-2">
          {AUDIO_VISUALIZER_STYLES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStyle(s)}
              className={`rounded-full border px-4 py-1.5 font-semibold capitalize transition-all ${
                style === s
                  ? "border-[var(--brand-terracotta)]/50 bg-[var(--brand-terracotta)]/18 text-[var(--brand-terracotta)]"
                  : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-secondary)]"
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <select
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value as ImageToVideoAspectRatio)}
            aria-label="Aspect ratio"
            className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2 text-xs text-[var(--text-primary)]"
          >
            {IMAGE_TO_VIDEO_ASPECT_RATIOS.map((ar) => (
              <option key={ar} value={ar}>
                {ar}
              </option>
            ))}
          </select>
          <select
            value={resolution}
            onChange={(e) => setResolution(e.target.value as ImageToVideoResolution)}
            aria-label="Resolution"
            className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2 text-xs text-[var(--text-primary)]"
          >
            {IMAGE_TO_VIDEO_RESOLUTIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            value={fps}
            onChange={(e) => setFps(Number(e.target.value) as 24 | 30 | 60)}
            aria-label="Frame rate"
            className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2 text-xs text-[var(--text-primary)]"
          >
            {IMAGE_TO_VIDEO_FPS.map((f) => (
              <option key={f} value={f}>
                {f} fps
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-[var(--text-secondary)]">
            <span>Background</span>
            <input
              type="color"
              value={backgroundColor}
              onChange={(e) => setBackgroundColor(e.target.value)}
              className="h-8 w-11 cursor-pointer rounded border border-[var(--border-color)] bg-transparent p-0.5"
            />
          </label>
          <label className="flex items-center gap-2 text-[var(--text-secondary)]">
            <span>Wave color</span>
            <input
              type="color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="h-8 w-11 cursor-pointer rounded border border-[var(--border-color)] bg-transparent p-0.5"
            />
          </label>
        </div>
      </div>

      <CollapsibleSection title="Output filename" description="Optional MP4 filename">
        <input
          type="text"
          value={outputFilename}
          onChange={(e) => setOutputFilename(e.target.value)}
          className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
        />
      </CollapsibleSection>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4">
        {isWorking && (
          <div className="space-y-3">
            <ProgressBar percent={percent} label={message || "Rendering..."} />
            <Button variant="danger" size="sm" onClick={handleCancel} className="w-full">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel
            </Button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-[var(--status-error-bg)] px-3.5 py-2.5 text-xs text-[var(--status-error-text)]"
          >
            {error}
          </div>
        )}

        {!isWorking && (
          <Button
            size="lg"
            disabled={!audioFile || Boolean(fileError)}
            onClick={handleRender}
            className="w-full"
          >
            Render visualizer MP4
          </Button>
        )}
      </div>
    </div>
  );
}
