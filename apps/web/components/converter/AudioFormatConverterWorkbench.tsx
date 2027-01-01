"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRightLeft,
  CheckCircle2,
  Download,
  Music,
  RefreshCw,
  RotateCcw,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  AUDIO_BITRATES,
  AUDIO_FORMAT_PROFILES,
  AUDIO_TARGET_FORMATS,
  formatBytes,
  formatDuration,
  getCompatibleTargetFormats,
  MAX_JOB_SIZE_BYTES,
  type AudioBitrate,
  type AudioConversionDirection,
  type AudioTargetFormat,
  type JobPublicRecord,
  type JobStage,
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

export interface AudioFormatConverterWorkbenchProps {
  /** The format this converter page is anchored on (e.g. "mp3", "flac", "opus"). */
  focusFormat: AudioTargetFormat;
}

/**
 * Single reusable two-direction converter workbench for all 11 individual audio formats.
 * Loads every rule, limitation, metadata note, and browser playback capability from
 * `AUDIO_FORMAT_PROFILES` and the live processor capability endpoint.
 */
export function AudioFormatConverterWorkbench({
  focusFormat,
}: AudioFormatConverterWorkbenchProps) {
  const focusProfile = AUDIO_FORMAT_PROFILES[focusFormat];
  const inputRef = useRef<HTMLInputElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [direction, setDirection] = useState<AudioConversionDirection>("to-format");
  const [enabledFormats, setEnabledFormats] = useState<AudioTargetFormat[]>([...AUDIO_TARGET_FORMATS]);
  const [targetFormat, setTargetFormat] = useState<AudioTargetFormat>(
    direction === "to-format"
      ? focusFormat
      : AUDIO_TARGET_FORMATS.find((f) => f !== focusFormat) ?? "mp3",
  );

  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [bitrate, setBitrate] = useState<AudioBitrate>("192k");
  const [sampleRate, setSampleRate] = useState<string>("");
  const [channels, setChannels] = useState<"preserve" | "mono" | "stereo">("preserve");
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
        if (cap.audioConvertFormats && cap.audioConvertFormats.length > 0) {
          setEnabledFormats(cap.audioConvertFormats as AudioTargetFormat[]);
        }
      })
      .catch(() => {
        // Keep registry list until processor responds.
      });
  }, []);

  useEffect(() => {
    const allowed = getCompatibleTargetFormats(direction, focusFormat, enabledFormats);
    if (allowed.length > 0 && !allowed.includes(targetFormat)) {
      setTargetFormat(allowed[0]);
    }
  }, [direction, focusFormat, enabledFormats, targetFormat]);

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

  const targetProfile = AUDIO_FORMAT_PROFILES[targetFormat];
  const compatibleTargets = getCompatibleTargetFormats(direction, focusFormat, enabledFormats);

  const handleSelectFile = (selected: File) => {
    if (selected.size <= 0) {
      setFileError("Selected file is empty.");
      return;
    }
    if (selected.size > MAX_JOB_SIZE_BYTES) {
      setFileError(`File exceeds the ${formatBytes(MAX_JOB_SIZE_BYTES)} limit.`);
      return;
    }
    setFileError(null);
    setError(null);
    setFile(selected);
    setOutputFilename(`${selected.name.replace(/\.[^.]+$/, "")}-${targetFormat}`);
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
    setMessage("Uploading audio...");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const created = await submitMediaConversionJob(
        "audio",
        file,
        {
          targetFormat,
          bitrate,
          sampleRate: sampleRate ? Number(sampleRate) : undefined,
          channels,
          outputFilename: outputFilename.trim() || undefined,
        },
        (pct) => {
          setPercent(pct);
          setMessage(pct < 100 ? `Uploading... ${pct}%` : "Upload complete. Converting...");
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
    if (job?.id) {
      await deleteJob(job.id, job.downloadToken ?? downloadTokenRef.current).catch(() => {});
    }
    setIsWorking(false);
    setStage("cancelled");
    setPercent(0);
    setMessage("Conversion cancelled and temporary files removed.");
  };

  if (stage === "completed" && job?.output) {
    const out = job.output;
    const downloadUrl = getJobDownloadUrl(job.id, job.downloadToken ?? downloadTokenRef.current);
    const outProfile = AUDIO_FORMAT_PROFILES[out.format as AudioTargetFormat] ?? targetProfile;

    return (
      <section className="rounded-2xl border border-[#FA500F]/40 bg-[var(--bg-surface)] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-[#FA500F]" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Converted to {outProfile.displayName}
              </h2>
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
              handleReset();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete file
          </Button>
        </div>

        {outProfile.browserPlayable ? (
          <audio src={downloadUrl} controls className="w-full" />
        ) : (
          <div className="rounded-xl bg-[var(--bg-page)] px-4 py-3 text-xs text-[var(--text-secondary)]">
            Direct browser playback is not universally supported for{" "}
            <strong className="text-[var(--text-primary)]">{outProfile.displayName}</strong>.
            Download the converted file to play it locally.
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Container / Codec</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {outProfile.container.toUpperCase()} / {out.codec ?? outProfile.codec}
            </div>
          </div>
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
          <div className="rounded-xl bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Sample rate</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {out.sampleRate ? `${out.sampleRate} Hz` : "—"}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={downloadUrl}
            download={out.filename}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--btn-orange-border)] bg-[var(--btn-orange-bg)] px-6 text-sm font-semibold text-[var(--btn-orange-text)] hover:bg-[var(--btn-orange-hover)] transition-all active:scale-[0.98]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download {outProfile.displayName}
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
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <ArrowRightLeft className="h-4 w-4 text-[#FA500F]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Conversion direction</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setDirection("to-format")}
            className={`rounded-2xl border px-4 py-3 text-left transition-colors ${
              direction === "to-format"
                ? "border-[#FA500F] bg-[var(--btn-orange-bg)]"
                : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[#FA500F]/50"
            }`}
          >
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              Convert to {focusProfile.displayName}
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-0.5">
              Other audio formats → {focusProfile.displayName}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setDirection("from-format")}
            className={`rounded-2xl border px-4 py-3 text-left transition-colors ${
              direction === "from-format"
                ? "border-[#0042FF] bg-[#0042FF]/10"
                : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[#0042FF]/50"
            }`}
          >
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              Convert from {focusProfile.displayName}
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-0.5">
              {focusProfile.displayName} → other audio formats
            </div>
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Music className="h-4 w-4 text-[#DE7356]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Source audio</h2>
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
            direction === "from-format"
              ? `${focusProfile.extensions.join(",")},audio/*`
              : ".mp3,.wav,.flac,.m4a,.m4r,.aiff,.aif,.ogg,.opus,.amr,.wma,audio/*"
          }
          disabled={isWorking}
          onChange={(e) => {
            if (e.target.files?.[0]) handleSelectFile(e.target.files[0]);
            e.target.value = "";
          }}
          className="sr-only"
          aria-label="Upload audio file"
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
            className={`flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
              dragging
                ? "border-[#FA500F] bg-[var(--bg-subtle)]"
                : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[#FA500F]/60"
            }`}
          >
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[#FA500F]">
              <UploadCloud className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="rounded-full border border-[var(--btn-orange-border)] bg-[var(--btn-orange-bg)] px-4 py-1.5 text-xs font-semibold text-[var(--btn-orange-text)]">
              Browse files
            </span>
          </button>
        ) : (
          <p className="text-xs text-[var(--text-secondary)]">
            {file.name} · {formatBytes(file.size)}
          </p>
        )}

        {fileError && (
          <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
            {fileError}
          </p>
        )}
      </div>

      {direction === "from-format" && (
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Target format</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {compatibleTargets.map((fmt) => {
              const p = AUDIO_FORMAT_PROFILES[fmt];
              const active = targetFormat === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setTargetFormat(fmt)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? "border-[#0042FF] bg-[#0042FF]/10 text-[var(--text-primary)]"
                      : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[#0042FF]/50"
                  }`}
                >
                  <div className="text-xs font-semibold">{p.displayName}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] uppercase">{p.kind}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <CollapsibleSection title="Quality & advanced settings" description={targetProfile.validationNotes}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {targetProfile.supportsBitrate && (
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Bitrate</span>
              <select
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
          {targetProfile.supportedSampleRates.length > 1 && (
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Sample rate</span>
              <select
                value={sampleRate}
                onChange={(e) => setSampleRate(e.target.value)}
                className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="">Preserve source</option>
                {targetProfile.supportedSampleRates.map((sr) => (
                  <option key={sr} value={String(sr)}>
                    {sr} Hz
                  </option>
                ))}
              </select>
            </label>
          )}
          {targetProfile.supportedChannelLayouts.length > 1 && (
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Channels</span>
              <select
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
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[var(--text-secondary)]">Output filename</span>
            <input
              type="text"
              value={outputFilename}
              onChange={(e) => setOutputFilename(e.target.value)}
              className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
            />
          </label>
        </div>
      </CollapsibleSection>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4">
        {isWorking && (
          <div className="space-y-3">
            <ProgressBar percent={percent} label={message || "Converting..."} />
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
            disabled={!file || Boolean(fileError) || compatibleTargets.length === 0}
            onClick={handleConvert}
            className="w-full"
          >
            Convert to {targetProfile.displayName}
          </Button>
        )}
      </div>
    </div>
  );
}
