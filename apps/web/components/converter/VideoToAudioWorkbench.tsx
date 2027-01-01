"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  Film,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  AUDIO_BITRATES,
  AUDIO_FORMAT_META,
  AUDIO_OUTPUT_FORMATS,
  AUDIO_SAMPLE_RATES,
  formatBytes,
  formatDuration,
  validateTrimRange,
  type AudioBitrate,
  type AudioOutputFormat,
  type JobPublicRecord,
  type JobStage,
  type VideoInspectionResult,
  type VideoToAudioOptions,
} from "@convertonlinething/shared";
import {
  deleteJob,
  getJobDownloadUrl,
  getJobEventsUrl,
  getJobStatus,
  getProcessorCapabilities,
  inspectMediaFile,
  submitVideoToAudioJob,
} from "@/lib/api-client";
import { validateVideoSelection } from "@/lib/file-validation";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

const DEFAULT_FORMATS: AudioOutputFormat[] = ["mp3", "wav", "m4a", "flac"];

export function VideoToAudioWorkbench() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [dragging, setDragging] = useState(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [inspection, setInspection] = useState<VideoInspectionResult | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [enabledFormats, setEnabledFormats] = useState<AudioOutputFormat[]>(DEFAULT_FORMATS);
  const [outputFormat, setOutputFormat] = useState<AudioOutputFormat>("mp3");
  const [bitrate, setBitrate] = useState<AudioBitrate>("192k");
  const [sampleRate, setSampleRate] = useState<string>("");
  const [channels, setChannels] = useState<"preserve" | "mono" | "stereo">("preserve");
  const [audioStreamIndex, setAudioStreamIndex] = useState<number>(0);
  const [trimStart, setTrimStart] = useState<string>("");
  const [trimEnd, setTrimEnd] = useState<string>("");
  const [outputFilename, setOutputFilename] = useState<string>("");

  const [isWorking, setIsWorking] = useState(false);
  const [stage, setStage] = useState<JobStage>("file-selection");
  const [percent, setPercent] = useState(0);
  const [message, setMessage] = useState("");
  const [job, setJob] = useState<JobPublicRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getProcessorCapabilities()
      .then((cap) => {
        if (cap.videoToAudioFormats.length > 0) {
          setEnabledFormats(cap.videoToAudioFormats);
          if (!cap.videoToAudioFormats.includes(outputFormat)) {
            setOutputFormat(cap.videoToAudioFormats[0]);
          }
        }
      })
      .catch(() => {
        // Keep safe defaults until processor responds.
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const handleSelectVideo = (file: File) => {
    const check = validateVideoSelection(file);
    if (!check.valid) {
      setFileError(check.error ?? "Invalid video file.");
      return;
    }

    setFileError(null);
    setError(null);
    setInspection(null);
    setVideoFile(file);
    setAudioStreamIndex(0);
    setTrimStart("");
    setTrimEnd("");
    setOutputFilename(file.name.replace(/\.[^.]+$/, "") + "-audio");

    setInspecting(true);
    void inspectMediaFile(file, "video")
      .then((res) => {
        if (res.kind === "video") {
          setInspection(res.video);
          if (res.video.audioStreams.length === 0) {
            setFileError("This video does not contain a usable audio stream.");
          }
        }
      })
      .catch((err) => {
        setFileError(err instanceof Error ? err.message : "Could not inspect video file.");
      })
      .finally(() => {
        setInspecting(false);
      });
  };

  const trimValidation = (() => {
    if (!inspection) return { valid: true };
    const start = trimStart.trim() === "" ? undefined : Number(trimStart);
    const end = trimEnd.trim() === "" ? undefined : Number(trimEnd);
    if (start === undefined && end === undefined) return { valid: true };
    return validateTrimRange(inspection.durationSeconds, start, end);
  })();

  const handleConvert = async () => {
    if (!videoFile || !trimValidation.valid) return;
    if (inspection && inspection.audioStreams.length === 0) return;

    closeStreams();
    terminalRef.current = false;
    setError(null);
    setJob(null);
    setIsWorking(true);
    setStage("uploading");
    setPercent(0);
    setMessage("Uploading video...");

    const controller = new AbortController();
    abortRef.current = controller;

    const options: VideoToAudioOptions = {
      outputFormat,
      bitrate,
      sampleRate: sampleRate ? Number(sampleRate) : undefined,
      channels,
      audioStreamIndex,
      trimStartSeconds: trimStart.trim() !== "" ? Number(trimStart) : undefined,
      trimEndSeconds: trimEnd.trim() !== "" ? Number(trimEnd) : undefined,
      outputFilename: outputFilename.trim() || undefined,
    };

    try {
      const created = await submitVideoToAudioJob(
        videoFile,
        options,
        (uploadPct) => {
          setPercent(uploadPct);
          setMessage(
            uploadPct < 100
              ? `Uploading video... ${uploadPct}%`
              : "Upload complete. Preparing audio extraction...",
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
              setError(finalJob.error ?? "Audio extraction failed.");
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
          setJob(latest);
          setStage(latest.progress.stage);
          setPercent(latest.progress.percent);
          setMessage(latest.progress.message);
          if (latest.status === "completed" || latest.status === "failed") {
            terminalRef.current = true;
            setIsWorking(false);
            if (latest.status === "failed") setError(latest.error ?? "Audio extraction failed.");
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
    setVideoFile(null);
    setInspection(null);
    setFileError(null);
    setError(null);
    setJob(null);
    setIsWorking(false);
    setStage("file-selection");
    setPercent(0);
    setMessage("");
    setTrimStart("");
    setTrimEnd("");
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
    setMessage("Conversion cancelled and temporary files removed.");
  };

  const handleDeleteNow = async () => {
    if (job?.id) {
      await deleteJob(job.id, job.downloadToken ?? downloadTokenRef.current).catch(() => {});
    }
    handleReset();
  };

  if (stage === "completed" && job?.output) {
    const output = job.output;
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
                Audio extracted ({output.format.toUpperCase()})
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {videoFile?.name ? `${videoFile.name} → ` : ""}
                {output.filename}
              </p>
            </div>
          </div>

          <Button variant="danger" size="sm" onClick={handleDeleteNow}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete file now
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Format</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)] uppercase">
              {output.format}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Size</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {formatBytes(output.sizeBytes)}
            </div>
          </div>
          {output.durationSeconds !== undefined && (
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
              <div className="text-[var(--text-secondary)]">Duration</div>
              <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {formatDuration(output.durationSeconds)}
              </div>
            </div>
          )}
          {(output.sampleRate || output.channels) && (
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
              <div className="text-[var(--text-secondary)]">Stream</div>
              <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {output.sampleRate ? `${output.sampleRate} Hz` : ""}
                {output.sampleRate && output.channels ? " · " : ""}
                {output.channels ? `${output.channels} ch` : ""}
              </div>
            </div>
          )}
        </div>

        <audio controls src={downloadUrl} className="w-full h-10" />

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={downloadUrl}
            download={output.filename}
            className="inline-flex h-12 items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-hover)] active:bg-[var(--brand-active)] transition-colors"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download {output.format.toUpperCase()}
          </a>
          <Button variant="secondary" size="lg" onClick={handleReset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Convert another
          </Button>
        </div>
      </section>
    );
  }

  const formatMeta = AUDIO_FORMAT_META[outputFormat];
  const canConvert =
    Boolean(videoFile) &&
    !fileError &&
    !inspecting &&
    trimValidation.valid &&
    (!inspection || inspection.audioStreams.length > 0) &&
    !isWorking;

  return (
    <div className="space-y-6">
      {/* Video upload card */}
      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
              <Film className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Video file</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                MP4, MOV, MKV, WebM, AVI, WMV, FLV, 3GP · Max 200 MiB
              </p>
            </div>
          </div>

          {videoFile && !isWorking && (
            <div className="flex items-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Replace
              </Button>
              <Button variant="danger" size="sm" onClick={handleReset} aria-label="Remove video">
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".mp4,.mov,.mkv,.webm,.avi,.wmv,.flv,.3gp,video/*"
          disabled={isWorking}
          onChange={(e) => {
            if (e.target.files?.[0]) handleSelectVideo(e.target.files[0]);
            e.target.value = "";
          }}
          className="sr-only"
          aria-label="Upload video file"
        />

        {!videoFile ? (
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
              if (e.dataTransfer.files?.[0]) handleSelectVideo(e.dataTransfer.files[0]);
            }}
            className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
              dragging
                ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)]"
                : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[var(--brand-primary)]/60"
            }`}
          >
            <UploadCloud className="h-7 w-7 text-[var(--brand-primary)]" aria-hidden="true" />
            <span className="text-sm font-medium text-[var(--text-primary)]">
              Drop a video here or browse
            </span>
            <span className="text-xs text-[var(--text-secondary)]">
              Must contain a usable audio stream
            </span>
          </button>
        ) : (
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 space-y-1.5 text-sm">
            <p className="font-medium text-[var(--text-primary)] truncate">{videoFile.name}</p>
            <p className="text-xs text-[var(--text-secondary)]">
              {formatBytes(videoFile.size)}
              {inspecting ? " · Inspecting streams..." : ""}
              {inspection ? ` · Duration: ${formatDuration(inspection.durationSeconds)}` : ""}
            </p>
            {inspection && inspection.audioStreams.length > 0 && (
              <p className="text-xs text-[var(--brand-primary)]">
                Detected {inspection.audioStreams.length} audio stream
                {inspection.audioStreams.length === 1 ? "" : "s"} (
                {inspection.audioStreams[audioStreamIndex]?.codec.toUpperCase()}
                {inspection.audioStreams[audioStreamIndex]?.sampleRate
                  ? ` · ${inspection.audioStreams[audioStreamIndex].sampleRate} Hz`
                  : ""}
                {inspection.audioStreams[audioStreamIndex]?.channels
                  ? ` · ${inspection.audioStreams[audioStreamIndex].channels} ch`
                  : ""}
                )
              </p>
            )}
          </div>
        )}

        {fileError && (
          <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
            {fileError}
          </p>
        )}
      </div>

      {/* Output format & options */}
      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Output audio format</h2>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {AUDIO_OUTPUT_FORMATS.filter((fmt) => enabledFormats.includes(fmt)).map((fmt) => {
            const meta = AUDIO_FORMAT_META[fmt];
            const active = outputFormat === fmt;
            return (
              <button
                key={fmt}
                type="button"
                disabled={isWorking}
                onClick={() => setOutputFormat(fmt)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  active
                    ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)] text-[var(--brand-primary)]"
                    : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--brand-primary)]/50"
                }`}
              >
                <div className="text-xs font-semibold">{meta.label}</div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  {meta.lossless ? "Lossless" : "Lossy"}
                </div>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-[var(--text-secondary)]">{formatMeta.description}</p>
      </div>

      {/* Advanced options (progressive disclosure) */}
      <CollapsibleSection
        title="Trim & audio settings"
        description="Optional bitrate, sample rate, channels, audio track and start/end trim"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {formatMeta.supportsBitrate && (
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">Audio bitrate</span>
              <select
                disabled={isWorking}
                value={bitrate}
                onChange={(e) => setBitrate(e.target.value as AudioBitrate)}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                {AUDIO_BITRATES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Sample rate</span>
            <select
              disabled={isWorking}
              value={sampleRate}
              onChange={(e) => setSampleRate(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="">Preserve source</option>
              {AUDIO_SAMPLE_RATES.map((sr) => (
                <option key={sr} value={String(sr)}>
                  {sr} Hz
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Channels</span>
            <select
              disabled={isWorking}
              value={channels}
              onChange={(e) => setChannels(e.target.value as "preserve" | "mono" | "stereo")}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="preserve">Preserve source</option>
              <option value="mono">Mono (1 ch)</option>
              <option value="stereo">Stereo (2 ch)</option>
            </select>
          </label>

          {inspection && inspection.audioStreams.length > 1 && (
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[var(--text-secondary)]">Audio track</span>
              <select
                disabled={isWorking}
                value={audioStreamIndex}
                onChange={(e) => setAudioStreamIndex(Number(e.target.value))}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                {inspection.audioStreams.map((s) => (
                  <option key={s.audioIndex} value={s.audioIndex}>
                    Track {s.audioIndex + 1}: {s.codec.toUpperCase()}
                    {s.language ? ` (${s.language})` : ""}
                    {s.title ? ` — ${s.title}` : ""}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Trim start (seconds)</span>
            <input
              type="number"
              min={0}
              step={0.1}
              disabled={isWorking}
              value={trimStart}
              placeholder="0"
              onChange={(e) => setTrimStart(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Trim end (seconds)</span>
            <input
              type="number"
              min={0}
              step={0.1}
              disabled={isWorking}
              value={trimEnd}
              placeholder={inspection ? String(Math.floor(inspection.durationSeconds)) : "End"}
              onChange={(e) => setTrimEnd(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs sm:col-span-2 lg:col-span-3">
            <span className="font-medium text-[var(--text-secondary)]">Output filename</span>
            <input
              type="text"
              disabled={isWorking}
              value={outputFilename}
              placeholder="extracted-audio"
              onChange={(e) => setOutputFilename(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </label>
        </div>

        {!trimValidation.valid && (
          <p role="alert" className="mt-3 text-xs font-medium text-[var(--status-error-text)]">
            {trimValidation.error}
          </p>
        )}
      </CollapsibleSection>

      {/* Action panel */}
      <div className="rounded-card border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-card">
        {isWorking && (
          <div className="space-y-3">
            <ProgressBar percent={percent} label={message || "Extracting audio..."} />
            <Button variant="danger" size="sm" onClick={handleCancel} className="w-full">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel extraction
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
          <Button size="lg" disabled={!canConvert} onClick={handleConvert} className="w-full">
            Extract to {formatMeta.label}
          </Button>
        )}

        <div className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)] leading-relaxed">
          <ShieldAlert
            className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--brand-terracotta)]"
            aria-hidden="true"
          />
          <span>
            Videos are uploaded to the processing service for native FFmpeg audio extraction. Inputs are deleted immediately after processing and outputs expire after 60 minutes.
          </span>
        </div>
      </div>
    </div>
  );
}
