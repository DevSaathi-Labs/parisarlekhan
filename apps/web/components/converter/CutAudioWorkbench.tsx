"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  RefreshCw,
  RotateCcw,
  Scissors,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  formatBytes,
  formatDuration,
  type AudioInspectionResult,
  type JobPublicRecord,
  type JobStage,
} from "@convertonlinething/shared";
import {
  deleteJob,
  getJobDownloadUrl,
  getJobEventsUrl,
  getJobStatus,
  inspectMediaFile,
  submitCutAudioJob,
} from "@/lib/api-client";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

const OUTPUT_FORMATS = ["mp3", "wav", "m4a", "flac", "ogg"] as const;

export function CutAudioWorkbench() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [dragging, setDragging] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<AudioInspectionResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [startSeconds, setStartSeconds] = useState(0);
  const [endSeconds, setEndSeconds] = useState(10);
  const [mode, setMode] = useState<"precise" | "fast">("precise");
  const [outputFormat, setOutputFormat] = useState<(typeof OUTPUT_FORMATS)[number]>("mp3");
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
    setStartSeconds(0);
    setAudioFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setOutputFilename(file.name.replace(/\.[^.]+$/, ""));

    void inspectMediaFile(file, "audio")
      .then((res) => {
        if (res.kind === "audio") {
          setInspection(res.audio);
          setEndSeconds(Number(Math.max(1, res.audio.durationSeconds).toFixed(2)));
        }
      })
      .catch((err) => {
        setFileError(err instanceof Error ? err.message : "Could not inspect audio file.");
      });
  };

  const maxDuration = inspection?.durationSeconds ?? 0;
  const selectedDuration = Math.max(0, endSeconds - startSeconds);

  const handleTrim = async () => {
    if (!audioFile || isWorking) return;
    if (endSeconds <= startSeconds) {
      setError("End time must be greater than start time.");
      return;
    }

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
      const created = await submitCutAudioJob(
        audioFile,
        {
          startSeconds,
          endSeconds,
          mode,
          outputFormat,
          outputFilename: outputFilename.trim() || undefined,
        },
        (uploadPct) => {
          setPercent(uploadPct);
          setMessage(
            uploadPct < 100
              ? `Uploading audio... ${uploadPct}%`
              : "Upload complete. Trimming audio...",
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
              setError(finalJob.error ?? "Audio trimming failed.");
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
            if (latest.status === "failed") setError(latest.error ?? "Audio trimming failed.");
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
    setStartSeconds(0);
    setEndSeconds(10);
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
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Audio trimmed</h2>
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

        <audio src={downloadUrl} controls className="w-full" />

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
          <div className="rounded-xl bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Format</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)] uppercase">
              {out.format}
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
            Download {out.format.toUpperCase()}
          </a>
          <Button variant="secondary" size="lg" onClick={handleResetAll}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Trim another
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
            <Scissors className="h-4 w-4 text-[var(--brand-terracotta)]" aria-hidden="true" />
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
            {previewUrl && <audio ref={audioRef} src={previewUrl} controls className="w-full" />}
            <p className="text-xs text-[var(--text-secondary)]">
              {audioFile.name} · {formatBytes(audioFile.size)}
              {maxDuration > 0 ? ` · Total: ${formatDuration(maxDuration)}` : ""}
              {selectedDuration > 0 ? ` · Selected: ${formatDuration(selectedDuration)}` : ""}
            </p>
          </div>
        )}

        {fileError && (
          <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
            {fileError}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Trim range</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-medium text-[var(--text-secondary)]">Start (seconds)</label>
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                max={maxDuration || undefined}
                step={0.1}
                value={startSeconds}
                onChange={(e) => setStartSeconds(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2 text-xs text-[var(--text-primary)]"
              />
              {previewUrl && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setStartSeconds(Number((audioRef.current?.currentTime ?? 0).toFixed(2)))
                  }
                >
                  Set
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-medium text-[var(--text-secondary)]">End (seconds)</label>
            <div className="flex gap-2">
              <input
                type="number"
                min={0.1}
                max={maxDuration || undefined}
                step={0.1}
                value={endSeconds}
                onChange={(e) => setEndSeconds(Math.max(0.1, Number(e.target.value) || 0.1))}
                className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2 text-xs text-[var(--text-primary)]"
              />
              {previewUrl && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setEndSeconds(Number((audioRef.current?.currentTime ?? 0).toFixed(2)))
                  }
                >
                  Set
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="flex gap-2">
            {(["precise", "fast"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`flex-1 rounded-full border px-3.5 py-2 text-xs font-semibold capitalize transition-all ${
                  mode === m
                    ? "border-[var(--brand-terracotta)]/50 bg-[var(--brand-terracotta)]/18 text-[var(--brand-terracotta)]"
                    : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-secondary)]"
                }`}
              >
                {m === "precise" ? "Precise cut" : "Fast copy"}
              </button>
            ))}
          </div>
          {mode === "precise" && (
            <select
              value={outputFormat}
              onChange={(e) =>
                setOutputFormat(e.target.value as (typeof OUTPUT_FORMATS)[number])
              }
              aria-label="Output format"
              className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2 text-xs text-[var(--text-primary)]"
            >
              {OUTPUT_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt.toUpperCase()}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <CollapsibleSection title="Output filename" description="Optional output filename">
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
            <ProgressBar percent={percent} label={message || "Trimming..."} />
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
            disabled={!audioFile || Boolean(fileError) || endSeconds <= startSeconds}
            onClick={handleTrim}
            className="w-full"
          >
            Trim audio ({formatDuration(selectedDuration)})
          </Button>
        )}
      </div>
    </div>
  );
}
