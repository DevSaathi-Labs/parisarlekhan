"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  Film,
  Music,
  Image as ImageIcon,
  RotateCcw,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  formatBytes,
  formatDuration,
  MAX_VIDEO_JOB_SIZE_BYTES,
  type JobPublicRecord,
  type JobStage,
  type VideoEditOperation,
  type VideoEditOptions,
} from "@convertonlinething/shared";
import {
  deleteJob,
  getJobDownloadUrl,
  getJobEventsUrl,
  getJobStatus,
  submitVideoEditJob,
} from "@/lib/api-client";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

const MULTI_VIDEO_OPS = new Set<VideoEditOperation>(["merge-video", "add-transition", "split-screen"]);

export function VideoEditWorkbench({ operation }: { operation: VideoEditOperation }) {
  const videoRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLInputElement | null>(null);
  const imageRef = useRef<HTMLInputElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const isMultiVideo = MULTI_VIDEO_OPS.has(operation);
  const needsAudio = operation === "add-audio";
  const needsImage = operation === "add-image";

  const [videos, setVideos] = useState<File[]>([]);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [options, setOptions] = useState<VideoEditOptions>({
    operation,
    blurStrength: 10,
    brightness: 0.1,
    contrast: 1.05,
    speed: 1.5,
    crf: 28,
    startSeconds: 0,
    fastCopy: false,
    fitMode: "contain",
    rotateMode: "90-cw",
    gainDb: 6,
    normalizeLoudness: false,
    audioOffsetSeconds: 0,
    aspectRatio: "16:9",
    backgroundColor: "#000000",
    text: "convertonlinething",
    fontSize: 36,
    textColor: "#FFFFFF",
    opacity: operation === "add-watermark" ? 0.55 : 0.9,
    position: "bottom-right",
    audioMixMode: "replace",
    audioVolume: 1,
    overlayScalePercent: 20,
    transitionDuration: 1,
    splitLayout: "side-by-side",
    allowReencode: true,
  });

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

  const handleAddVideos = (list: FileList | File[]) => {
    const valid = Array.from(list).filter((f) => f.size > 0 && f.size <= MAX_VIDEO_JOB_SIZE_BYTES);
    if (valid.length === 0) {
      setFileError(`Select non-empty video file(s) under ${formatBytes(MAX_VIDEO_JOB_SIZE_BYTES)}.`);
      return;
    }
    setFileError(null);
    setError(null);
    setVideos((prev) => (isMultiVideo ? [...prev, ...valid].slice(0, 10) : [valid[0]]));
  };

  const canSubmit =
    videos.length >= (isMultiVideo ? 2 : 1) &&
    (!needsAudio || Boolean(audioFile)) &&
    (!needsImage || Boolean(imageFile));

  const handleSubmit = async () => {
    if (!canSubmit || isWorking) return;
    closeStreams();
    terminalRef.current = false;
    setError(null);
    setJob(null);
    setIsWorking(true);
    setStage("uploading");
    setPercent(0);
    setMessage("Uploading media...");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const created = await submitVideoEditJob(
        { videos, audio: audioFile, image: imageFile },
        { ...options, operation },
        (pct) => {
          setPercent(pct);
          setMessage(pct < 100 ? `Uploading... ${pct}%` : "Upload complete. Processing video...");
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
              setError(finalJob.error ?? "Processing failed.");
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
            if (latest.status === "failed") setError(latest.error ?? "Processing failed.");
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

  const handleReset = () => {
    terminalRef.current = true;
    closeStreams();
    abortRef.current?.abort();
    setVideos([]);
    setAudioFile(null);
    setImageFile(null);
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

  if (stage === "completed" && job?.output) {
    const out = job.output;
    const downloadUrl = getJobDownloadUrl(job.id, job.downloadToken ?? downloadTokenRef.current);

    return (
      <section className="rounded-2xl border border-[#0042FF]/45 bg-[var(--bg-surface)] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-[#0042FF]" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Video ready</h2>
              <p className="text-xs text-[var(--text-secondary)]">{out.filename}</p>
            </div>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              await deleteJob(job.id, job.downloadToken ?? downloadTokenRef.current).catch(() => {});
              handleReset();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete file
          </Button>
        </div>

        <video src={downloadUrl} controls className="w-full max-h-96 rounded-xl bg-black" />

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Duration</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {out.durationSeconds ? formatDuration(out.durationSeconds) : "—"}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Resolution</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {out.width && out.height ? `${out.width}×${out.height}` : "—"}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Size</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {formatBytes(out.sizeBytes)}
            </div>
          </div>
        </div>

        {job.warnings && job.warnings.length > 0 && (
          <div className="rounded-xl bg-[var(--status-warning-bg)] px-4 py-3 text-xs text-[var(--status-warning-text)] space-y-1">
            {job.warnings.map((w) => (
              <p key={w}>{w}</p>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={downloadUrl}
            download={out.filename}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--btn-orange-border)] bg-[var(--btn-orange-bg)] px-6 text-sm font-semibold text-[var(--btn-orange-text)] hover:bg-[var(--btn-orange-hover)] transition-all active:scale-[0.98]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download MP4
          </a>
          <Button variant="secondary" size="lg" onClick={handleReset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Process another
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Film className="h-4 w-4 text-[#0042FF]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {isMultiVideo ? `Video clips (${videos.length})` : "Source video"}
            </h2>
          </div>
          {videos.length > 0 && !isWorking && (
            <Button variant="secondary" size="sm" onClick={() => videoRef.current?.click()}>
              {isMultiVideo ? "Add videos" : "Replace"}
            </Button>
          )}
        </div>

        <input
          ref={videoRef}
          type="file"
          multiple={isMultiVideo}
          accept=".mp4,.mov,.mkv,.webm,.avi,.wmv,.flv,.3gp,video/*"
          disabled={isWorking}
          onChange={(e) => {
            if (e.target.files) handleAddVideos(e.target.files);
            e.target.value = "";
          }}
          className="sr-only"
          aria-label="Upload video file(s)"
        />

        {videos.length === 0 ? (
          <button
            type="button"
            disabled={isWorking}
            onClick={() => videoRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              if (!isWorking) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files) handleAddVideos(e.dataTransfer.files);
            }}
            className={`cursor-pointer flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
              dragging
                ? "border-[#0042FF] bg-[var(--bg-subtle)]"
                : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[#0042FF]/60"
            }`}
          >
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[#0042FF]">
              <UploadCloud className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="rounded-full border border-[var(--btn-orange-border)] bg-[var(--btn-orange-bg)] px-4 py-1.5 text-xs font-semibold text-[var(--btn-orange-text)]">
              {isMultiVideo ? "Browse 2+ videos" : "Browse video"}
            </span>
          </button>
        ) : (
          <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
            {videos.map((v, i) => (
              <li key={`${v.name}-${i}`} className="flex items-center justify-between rounded-xl bg-[var(--bg-page)] px-3 py-2">
                <span className="truncate">{i + 1}. {v.name} · {formatBytes(v.size)}</span>
                <button
                  type="button"
                  onClick={() => setVideos((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-[var(--status-error-text)] ml-2"
                  aria-label="Remove video"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {fileError && <p role="alert" className="text-xs text-[var(--status-error-text)]">{fileError}</p>}
      </div>

      {needsAudio && (
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2"><Music className="h-4 w-4 text-[#FA500F]" /><h2 className="text-sm font-semibold text-[var(--text-primary)]">Audio track</h2></div>
          <input ref={audioRef} type="file" accept=".mp3,.wav,.flac,.m4a,.ogg,.opus,audio/*" onChange={(e) => setAudioFile(e.target.files?.[0] ?? null)} className="sr-only" />
          <Button variant="secondary" size="sm" onClick={() => audioRef.current?.click()}>
            {audioFile ? `${audioFile.name} (${formatBytes(audioFile.size)})` : "Choose audio file"}
          </Button>
        </div>
      )}

      {needsImage && (
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2"><ImageIcon className="h-4 w-4 text-[#DE7356]" /><h2 className="text-sm font-semibold text-[var(--text-primary)]">Overlay image</h2></div>
          <input ref={imageRef} type="file" accept=".png,.jpg,.jpeg,.webp,image/*" onChange={(e) => setImageFile(e.target.files?.[0] ?? null)} className="sr-only" />
          <Button variant="secondary" size="sm" onClick={() => imageRef.current?.click()}>
            {imageFile ? `${imageFile.name} (${formatBytes(imageFile.size)})` : "Choose image/logo"}
          </Button>
        </div>
      )}

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 text-xs">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Settings</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {operation === "blur-video" && (
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Blur strength ({options.blurStrength})</span>
              <input type="range" min={1} max={30} value={options.blurStrength} onChange={(e) => setOptions({ ...options, blurStrength: Number(e.target.value) })} className="w-full accent-[#0042FF]" />
            </label>
          )}
          {operation === "brighten-video" && (
            <>
              <label className="space-y-1">
                <span className="text-[var(--text-secondary)]">Brightness ({options.brightness})</span>
                <input type="range" min={-0.5} max={0.5} step={0.05} value={options.brightness} onChange={(e) => setOptions({ ...options, brightness: Number(e.target.value) })} className="w-full accent-[#0042FF]" />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--text-secondary)]">Contrast ({options.contrast})</span>
                <input type="range" min={0.5} max={2} step={0.05} value={options.contrast} onChange={(e) => setOptions({ ...options, contrast: Number(e.target.value) })} className="w-full accent-[#0042FF]" />
              </label>
            </>
          )}
          {operation === "change-speed" && (
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Playback speed ({options.speed}×)</span>
              <input type="range" min={0.25} max={4} step={0.25} value={options.speed} onChange={(e) => setOptions({ ...options, speed: Number(e.target.value) })} className="w-full accent-[#0042FF]" />
            </label>
          )}
          {operation === "compress-video" && (
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Compression (CRF {options.crf})</span>
              <input type="range" min={18} max={36} value={options.crf} onChange={(e) => setOptions({ ...options, crf: Number(e.target.value) })} className="w-full accent-[#0042FF]" />
            </label>
          )}
          {operation === "cut-video" && (
            <>
              <label className="space-y-1">
                <span className="text-[var(--text-secondary)]">Start (s)</span>
                <input type="number" min={0} step={0.1} value={options.startSeconds} onChange={(e) => setOptions({ ...options, startSeconds: Number(e.target.value) || 0 })} className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]" />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--text-secondary)]">End (s)</span>
                <input type="number" min={0.1} step={0.1} value={options.endSeconds ?? ""} onChange={(e) => setOptions({ ...options, endSeconds: e.target.value ? Number(e.target.value) : undefined })} className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]" />
              </label>
            </>
          )}
          {operation === "resize-video" && (
            <>
              <label className="space-y-1">
                <span className="text-[var(--text-secondary)]">Width (px)</span>
                <input type="number" min={64} max={3840} value={options.width ?? ""} onChange={(e) => setOptions({ ...options, width: e.target.value ? Number(e.target.value) : undefined })} className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]" />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--text-secondary)]">Height (px)</span>
                <input type="number" min={64} max={2160} value={options.height ?? ""} onChange={(e) => setOptions({ ...options, height: e.target.value ? Number(e.target.value) : undefined })} className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]" />
              </label>
            </>
          )}
          {operation === "rotate-video" && (
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Rotation / flip</span>
              <select value={options.rotateMode} onChange={(e) => setOptions({ ...options, rotateMode: e.target.value as VideoEditOptions["rotateMode"] })} className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]">
                <option value="90-cw">Rotate 90° clockwise</option>
                <option value="90-ccw">Rotate 90° counter-clockwise</option>
                <option value="180">Rotate 180°</option>
                <option value="hflip">Flip horizontal</option>
                <option value="vflip">Flip vertical</option>
              </select>
            </label>
          )}
          {operation === "increase-volume" && (
            <>
              <label className="space-y-1">
                <span className="text-[var(--text-secondary)]">Gain ({options.gainDb} dB)</span>
                <input type="range" min={-12} max={24} value={options.gainDb} onChange={(e) => setOptions({ ...options, gainDb: Number(e.target.value) })} className="w-full accent-[#0042FF]" />
              </label>
              <label className="flex items-center gap-2 text-[var(--text-primary)]">
                <input type="checkbox" checked={options.normalizeLoudness} onChange={(e) => setOptions({ ...options, normalizeLoudness: e.target.checked })} className="accent-[#0042FF]" />
                <span>Loudness normalize (-14 LUFS)</span>
              </label>
            </>
          )}
          {operation === "sync-av" && (
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Audio offset ({options.audioOffsetSeconds}s)</span>
              <input type="number" min={-30} max={30} step={0.1} value={options.audioOffsetSeconds} onChange={(e) => setOptions({ ...options, audioOffsetSeconds: Number(e.target.value) || 0 })} className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]" />
            </label>
          )}
          {operation === "add-background" && (
            <>
              <label className="space-y-1">
                <span className="text-[var(--text-secondary)]">Aspect ratio</span>
                <select value={options.aspectRatio} onChange={(e) => setOptions({ ...options, aspectRatio: e.target.value as VideoEditOptions["aspectRatio"] })} className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]">
                  <option value="16:9">16:9 Landscape</option>
                  <option value="9:16">9:16 Vertical</option>
                  <option value="1:1">1:1 Square</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[var(--text-secondary)]">Background color</span>
                <input type="color" value={options.backgroundColor} onChange={(e) => setOptions({ ...options, backgroundColor: e.target.value })} className="h-10 w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-2" />
              </label>
            </>
          )}
          {(operation === "add-text" || operation === "add-watermark") && (
            <>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-[var(--text-secondary)]">Text</span>
                <input type="text" maxLength={120} value={options.text} onChange={(e) => setOptions({ ...options, text: e.target.value })} className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]" />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--text-secondary)]">Position</span>
                <select value={options.position} onChange={(e) => setOptions({ ...options, position: e.target.value as VideoEditOptions["position"] })} className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]">
                  <option value="bottom-right">Bottom right</option>
                  <option value="bottom-left">Bottom left</option>
                  <option value="top-right">Top right</option>
                  <option value="top-left">Top left</option>
                  <option value="center">Center</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[var(--text-secondary)]">Opacity ({Math.round(options.opacity * 100)}%)</span>
                <input type="range" min={0.1} max={1} step={0.05} value={options.opacity} onChange={(e) => setOptions({ ...options, opacity: Number(e.target.value) })} className="w-full accent-[#0042FF]" />
              </label>
            </>
          )}
          {operation === "add-audio" && (
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Audio mode</span>
              <select value={options.audioMixMode} onChange={(e) => setOptions({ ...options, audioMixMode: e.target.value as VideoEditOptions["audioMixMode"] })} className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]">
                <option value="replace">Replace original audio</option>
                <option value="mix">Mix with original audio</option>
              </select>
            </label>
          )}
          {operation === "add-image" && (
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Scale ({options.overlayScalePercent}%)</span>
              <input type="range" min={5} max={60} value={options.overlayScalePercent} onChange={(e) => setOptions({ ...options, overlayScalePercent: Number(e.target.value) })} className="w-full accent-[#0042FF]" />
            </label>
          )}
          {operation === "add-transition" && (
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Transition duration ({options.transitionDuration}s)</span>
              <input type="range" min={0.2} max={5} step={0.2} value={options.transitionDuration} onChange={(e) => setOptions({ ...options, transitionDuration: Number(e.target.value) })} className="w-full accent-[#0042FF]" />
            </label>
          )}
          {operation === "split-screen" && (
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Layout</span>
              <select value={options.splitLayout} onChange={(e) => setOptions({ ...options, splitLayout: e.target.value as VideoEditOptions["splitLayout"] })} className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]">
                <option value="side-by-side">Side by side</option>
                <option value="stacked">Stacked vertically</option>
              </select>
            </label>
          )}
          {operation === "repair-mp4" && (
            <label className="flex items-center gap-2 text-[var(--text-primary)]">
              <input type="checkbox" checked={options.allowReencode} onChange={(e) => setOptions({ ...options, allowReencode: e.target.checked })} className="accent-[#0042FF]" />
              <span>Allow error-tolerant re-encode recovery</span>
            </label>
          )}
        </div>
      </div>

      <CollapsibleSection title="Output filename" description="Optional MP4 output name">
        <input
          type="text"
          value={options.outputFilename ?? ""}
          onChange={(e) => setOptions({ ...options, outputFilename: e.target.value || undefined })}
          className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
        />
      </CollapsibleSection>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4">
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
          <div role="alert" className="rounded-xl bg-[var(--status-error-bg)] px-3.5 py-2.5 text-xs text-[var(--status-error-text)]">
            {error}
          </div>
        )}
        {!isWorking && (
          <Button size="lg" disabled={!canSubmit} onClick={handleSubmit} className="w-full">
            Process video
          </Button>
        )}
      </div>
    </div>
  );
}
