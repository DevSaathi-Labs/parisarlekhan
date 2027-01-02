"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  Film,
  Music,
  RefreshCw,
  RotateCcw,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  AUDIO_BITRATES,
  AUDIO_FORMAT_STRATEGIES,
  AUDIO_SAMPLE_RATES,
  AUDIO_TARGET_FORMATS,
  formatBytes,
  formatDuration,
  MAX_AUDIO_JOB_SIZE_BYTES,
  MAX_VIDEO_JOB_SIZE_BYTES,
  VIDEO_FORMAT_STRATEGIES,
  VIDEO_QUALITY_PRESETS,
  VIDEO_RESOLUTION_PRESETS,
  VIDEO_TARGET_FORMATS,
  type AudioBitrate,
  type AudioTargetFormat,
  type ConvertAudioOptions,
  type ConvertVideoOptions,
  type JobPublicRecord,
  type JobStage,
  type VideoQualityPreset,
  type VideoResolutionPreset,
  type VideoTargetFormat,
} from "@convertonlinething/shared";
import {
  deleteJob,
  getJobDownloadUrl,
  getJobEventsUrl,
  getJobStatus,
  getProcessorCapabilities,
  submitMediaConversionJob,
} from "@/lib/api-client";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

interface MediaConverterWorkbenchProps {
  kind: "audio" | "video";
}

export function MediaConverterWorkbench({ kind }: MediaConverterWorkbenchProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [enabledFormats, setEnabledFormats] = useState<string[]>(
    kind === "audio" ? ["mp3", "wav", "flac", "m4a"] : ["mp4", "mkv", "mov", "webm"],
  );
  const [targetFormat, setTargetFormat] = useState<string>(kind === "audio" ? "mp3" : "mp4");
  const [bitrate, setBitrate] = useState<AudioBitrate>("192k");
  const [sampleRate, setSampleRate] = useState<string>("");
  const [channels, setChannels] = useState<"preserve" | "mono" | "stereo">("preserve");
  const [quality, setQuality] = useState<VideoQualityPreset>("balanced");
  const [resolution, setResolution] = useState<VideoResolutionPreset>("source");
  const [preserveSubtitles, setPreserveSubtitles] = useState(false);
  const [outputFilename, setOutputFilename] = useState("");

  const [isWorking, setIsWorking] = useState(false);
  const [percent, setPercent] = useState(0);
  const [message, setMessage] = useState("");
  const [job, setJob] = useState<JobPublicRecord | null>(null);
  const [stage, setStage] = useState<JobStage>("file-selection");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getProcessorCapabilities()
      .then((cap) => {
        const list = kind === "audio" ? cap.audioConvertFormats : cap.videoConvertFormats;
        if (list && list.length > 0) {
          setEnabledFormats(list);
          if (!list.includes(targetFormat)) {
            setTargetFormat(list[0]);
          }
        }
      })
      .catch(() => {
        // Keep safe defaults until processor responds.
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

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

  const handleSelectFile = (selected: File) => {
    if (selected.size <= 0) {
      setFileError("The selected file appears to be empty.");
      return;
    }
    const maxBytes = kind === "video" ? MAX_VIDEO_JOB_SIZE_BYTES : MAX_AUDIO_JOB_SIZE_BYTES;
    if (selected.size > maxBytes) {
      setFileError(`File exceeds the ${formatBytes(maxBytes)} limit.`);
      return;
    }
    setFileError(null);
    setError(null);
    setFile(selected);
    setOutputFilename(selected.name.replace(/\.[^.]+$/, "") + "-converted");
  };

  const handleConvert = async () => {
    if (!file || isWorking) return;
    closeStreams();
    terminalRef.current = false;
    setError(null);
    setJob(null);
    setIsWorking(true);
    setStage("uploading");
    setPercent(0);
    setMessage(`Uploading ${kind} file...`);

    const controller = new AbortController();
    abortRef.current = controller;

    const options: ConvertAudioOptions | ConvertVideoOptions =
      kind === "audio"
        ? {
            targetFormat: targetFormat as AudioTargetFormat,
            bitrate,
            sampleRate: sampleRate ? Number(sampleRate) : undefined,
            channels,
            outputFilename: outputFilename.trim() || undefined,
          }
        : {
            targetFormat: targetFormat as VideoTargetFormat,
            quality,
            resolution,
            preserveSubtitles,
            outputFilename: outputFilename.trim() || undefined,
          };

    try {
      const created = await submitMediaConversionJob(
        kind,
        file,
        options,
        (pct) => {
          setPercent(pct);
          setMessage(pct < 100 ? `Uploading... ${pct}%` : "Upload complete. Preparing...");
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
              setError(finalJob.error ?? "Conversion failed.");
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
            if (latest.status === "failed") setError(latest.error ?? "Conversion failed.");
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
    setFile(null);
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
    if (job?.id) await deleteJob(job.id, job.downloadToken ?? downloadTokenRef.current).catch(() => {});
    setIsWorking(false);
    setStage("cancelled");
    setPercent(0);
    setMessage("Conversion cancelled and temporary files removed.");
  };

  const Icon = kind === "audio" ? Music : Film;
  const audioStrat =
    kind === "audio" ? AUDIO_FORMAT_STRATEGIES[targetFormat as AudioTargetFormat] : null;
  const videoStrat =
    kind === "video" ? VIDEO_FORMAT_STRATEGIES[targetFormat as VideoTargetFormat] : null;

  if (stage === "completed" && job?.output) {
    const out = job.output;
    const downloadUrl = getJobDownloadUrl(job.id, job.downloadToken ?? downloadTokenRef.current);
    const canPreview =
      kind === "audio"
        ? AUDIO_FORMAT_STRATEGIES[out.format as AudioTargetFormat]?.browserPlayable ?? false
        : VIDEO_FORMAT_STRATEGIES[out.format as VideoTargetFormat]?.browserPlayable ?? false;

    return (
      <section className="rounded-card border border-[var(--brand-primary)]/40 bg-[var(--bg-surface)] p-6 space-y-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Converted to {out.format.toUpperCase()}
              </h2>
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
            Delete file now
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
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
          {out.durationSeconds !== undefined && (
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
              <div className="text-[var(--text-secondary)]">Duration</div>
              <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
                {formatDuration(out.durationSeconds)}
              </div>
            </div>
          )}
          {out.width && out.height && (
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] p-3">
              <div className="text-[var(--text-secondary)]">Resolution</div>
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

        {canPreview &&
          (kind === "audio" ? (
            <audio controls src={downloadUrl} className="w-full h-10" />
          ) : (
            <video
              controls
              src={downloadUrl}
              className="w-full max-h-[420px] rounded-xl border border-[var(--border-color)] bg-black"
            />
          ))}

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={downloadUrl}
            download={out.filename}
            className="inline-flex h-12 items-center gap-2 rounded-full border border-[#FA500F]/35 bg-[#FA500F]/15 px-7 text-sm font-semibold text-[#D93F04] dark:text-[#FF8552] transition-all duration-200 hover:bg-[#FA500F]/20 hover:border-[#FA500F]/55 hover:-translate-y-[1px] active:scale-[0.97]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download {out.format.toUpperCase()}
          </a>
          <Button variant="secondary" size="lg" onClick={handleReset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Convert another
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)]/85 p-5 space-y-4 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Source {kind} file
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Max {kind === "video" ? "350 MiB" : "200 MiB"}
              </p>
            </div>
          </div>

          {file && !isWorking && (
            <div className="flex items-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Replace
              </Button>
              <Button variant="danger" size="sm" onClick={handleReset} aria-label="Remove file">
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={
            kind === "audio"
              ? ".mp3,.wav,.flac,.m4a,.m4r,.aiff,.aif,.ogg,.opus,.amr,.wma,audio/*"
              : ".mp4,.mov,.mkv,.webm,.avi,.wmv,.flv,.3gp,video/*"
          }
          disabled={isWorking}
          onChange={(e) => {
            if (e.target.files?.[0]) handleSelectFile(e.target.files[0]);
            e.target.value = "";
          }}
          className="sr-only"
          aria-label={`Upload ${kind} file`}
        />

        {!file ? (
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
              Drop a {kind} file here or browse
            </span>
          </button>
        ) : (
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 text-sm">
            <p className="font-medium text-[var(--text-primary)] truncate">{file.name}</p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {formatBytes(file.size)} · {file.type || kind}
            </p>
          </div>
        )}

        {fileError && (
          <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
            {fileError}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)]/85 p-5 space-y-4 backdrop-blur-md">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Output format</h2>
        <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-4">
          {(kind === "audio" ? AUDIO_TARGET_FORMATS : VIDEO_TARGET_FORMATS)
            .filter((fmt) => enabledFormats.includes(fmt))
            .map((fmt) => {
              const label =
                kind === "audio"
                  ? AUDIO_FORMAT_STRATEGIES[fmt as AudioTargetFormat].label
                  : VIDEO_FORMAT_STRATEGIES[fmt as VideoTargetFormat].label;
              const sub =
                kind === "audio"
                  ? AUDIO_FORMAT_STRATEGIES[fmt as AudioTargetFormat].lossless
                    ? "Lossless"
                    : "Lossy"
                  : fmt.toUpperCase();
              const active = targetFormat === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  disabled={isWorking}
                  onClick={() => setTargetFormat(fmt)}
                  className={`cursor-pointer rounded-2xl border p-3.5 text-left transition-all duration-200 ${
                    active
                      ? "border-[#FA500F]/50 bg-[#FA500F]/15 text-[#D93F04] dark:text-[#FF8552]"
                      : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[#FA500F]/40"
                  }`}
                >
                  <div className="text-xs font-semibold">{label}</div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{sub}</div>
                </button>
              );
            })}
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          {audioStrat?.metadataNote ?? videoStrat?.notes}
        </p>
      </div>

      <CollapsibleSection
        title="Quality & advanced settings"
        description="Optional bitrate, resolution, channels, subtitles and filename"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {kind === "audio" && audioStrat && (
            <>
              {audioStrat.supportsBitrate && (
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">Bitrate</span>
                  <select
                    disabled={isWorking}
                    value={bitrate}
                    onChange={(e) => setBitrate(e.target.value as AudioBitrate)}
                    className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
                  >
                    {AUDIO_BITRATES.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {audioStrat.supportsSampleRate && (
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">Sample rate</span>
                  <select
                    disabled={isWorking}
                    value={sampleRate}
                    onChange={(e) => setSampleRate(e.target.value)}
                    className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
                  >
                    <option value="">Preserve source</option>
                    {AUDIO_SAMPLE_RATES.map((sr) => (
                      <option key={sr} value={String(sr)}>
                        {sr} Hz
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {audioStrat.supportsChannels && (
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">Channels</span>
                  <select
                    disabled={isWorking}
                    value={channels}
                    onChange={(e) => setChannels(e.target.value as "preserve" | "mono" | "stereo")}
                    className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
                  >
                    <option value="preserve">Preserve source</option>
                    <option value="mono">Mono</option>
                    <option value="stereo">Stereo</option>
                  </select>
                </label>
              )}
            </>
          )}

          {kind === "video" && videoStrat && (
            <>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">Quality preset</span>
                <select
                  disabled={isWorking}
                  value={quality}
                  onChange={(e) => setQuality(e.target.value as VideoQualityPreset)}
                  className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
                >
                  {VIDEO_QUALITY_PRESETS.map((q) => (
                    <option key={q} value={q}>
                      {q === "smaller"
                        ? "Smaller file"
                        : q === "higher"
                          ? "Higher quality"
                          : "Balanced"}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">Resolution</span>
                <select
                  disabled={isWorking}
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as VideoResolutionPreset)}
                  className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
                >
                  {VIDEO_RESOLUTION_PRESETS.map((r) => (
                    <option key={r} value={r}>
                      {r === "source" ? "Preserve source (no upscale)" : r}
                    </option>
                  ))}
                </select>
              </label>
              {videoStrat.preservesSubtitles && (
                <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] sm:col-span-2">
                  <input
                    type="checkbox"
                    disabled={isWorking}
                    checked={preserveSubtitles}
                    onChange={(e) => setPreserveSubtitles(e.target.checked)}
                    className="accent-[var(--brand-primary)]"
                  />
                  <span>Preserve compatible subtitle streams</span>
                </label>
              )}
            </>
          )}

          <label className="space-y-1 text-xs sm:col-span-2">
            <span className="font-medium text-[var(--text-secondary)]">Output filename</span>
            <input
              type="text"
              disabled={isWorking}
              value={outputFilename}
              onChange={(e) => setOutputFilename(e.target.value)}
              className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
            />
          </label>
        </div>
      </CollapsibleSection>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)]/85 p-5 space-y-4 backdrop-blur-md">
        {isWorking && (
          <div className="space-y-3">
            <ProgressBar percent={percent} label={message || "Converting..."} />
            <Button variant="danger" size="sm" onClick={handleCancel} className="w-full">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel conversion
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
            disabled={!file || Boolean(fileError)}
            onClick={handleConvert}
            className="w-full"
          >
            Convert to {targetFormat.toUpperCase()}
          </Button>
        )}
      </div>
    </div>
  );
}
