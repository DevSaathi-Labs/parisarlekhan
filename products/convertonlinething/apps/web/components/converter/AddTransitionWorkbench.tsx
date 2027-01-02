"use client";

import { useEffect, useRef, useState } from "react";
import { sanitizeMediaUrl } from "@/lib/safe-url";
import {
  ArrowDown,
  ArrowUp,
  AudioWaveform,
  CheckCircle2,
  Download,
  RotateCcw,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  ADD_TRANSITION_CURVES,
  ADD_TRANSITION_MAX_COUNT,
  formatBytes,
  formatDuration,
  type AddTransitionCurve,
  type AddTransitionMode,
  type JobPublicRecord,
  type JobStage,
} from "@convertonlinething/shared";
import {
  deleteJob,
  getJobDownloadUrl,
  getJobEventsUrl,
  getJobStatus,
  submitAddTransitionJob,
} from "@/lib/api-client";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

const MODE_LABELS: { value: AddTransitionMode; label: string; desc: string }[] = [
  { value: "fade-in", label: "Fade in", desc: "Smoothly rise from silence at the start" },
  { value: "fade-out", label: "Fade out", desc: "Smoothly lower to silence at the end" },
  { value: "fade-both", label: "Fade in & out", desc: "Apply fades at both ends of one track" },
  { value: "crossfade", label: "Crossfade clips", desc: "Overlap 2+ clips consecutively" },
];

const CURVE_LABELS: Record<AddTransitionCurve, string> = {
  tri: "Linear (tri)",
  qsin: "Quarter-sine",
  esin: "Exponential sine",
  hsin: "Half-sine",
  log: "Logarithmic",
  exp: "Exponential",
};

interface ClipItem {
  id: string;
  file: File;
  durationSeconds?: number;
}

export function AddTransitionWorkbench() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [dragging, setDragging] = useState(false);
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);

  const [mode, setMode] = useState<AddTransitionMode>("fade-both");
  const [fadeInSeconds, setFadeInSeconds] = useState(2);
  const [fadeOutSeconds, setFadeOutSeconds] = useState(2);
  const [crossfadeSeconds, setCrossfadeSeconds] = useState(2);
  const [curve, setCurve] = useState<AddTransitionCurve>("tri");
  const [outputFormat, setOutputFormat] = useState<"mp3" | "wav" | "m4a" | "flac" | "ogg">("mp3");
  const [outputFilename, setOutputFilename] = useState("");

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

  const probeClipDuration = (file: File): Promise<number | undefined> =>
    new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const audio = document.createElement("audio");
      audio.preload = "metadata";
      audio.onloadedmetadata = () => {
        const dur = Number.isFinite(audio.duration) ? audio.duration : undefined;
        URL.revokeObjectURL(url);
        resolve(dur);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(undefined);
      };
      const safeUrl = sanitizeMediaUrl(url);
      if (!safeUrl) {
        URL.revokeObjectURL(url);
        resolve(undefined);
        return;
      }
      audio.src = safeUrl;
    });

  const handleAddFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter((f) => f.size > 0);
    if (incoming.length === 0) {
      setFileError("Selected file(s) are empty.");
      return;
    }

    const availableSlots = ADD_TRANSITION_MAX_COUNT - clips.length;
    if (availableSlots <= 0) {
      setFileError(`Maximum ${ADD_TRANSITION_MAX_COUNT} audio clips allowed.`);
      return;
    }

    const slice = incoming.slice(0, availableSlots);
    setFileError(null);
    setError(null);

    const newItems: ClipItem[] = await Promise.all(
      slice.map(async (file) => ({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        durationSeconds: await probeClipDuration(file),
      })),
    );

    setClips((prev) => {
      const next = mode === "crossfade" ? [...prev, ...newItems] : newItems.slice(0, 1);
      if (next.length > 0 && !outputFilename) {
        setOutputFilename(`${next[0].file.name.replace(/\.[^.]+$/, "")}-${mode}`);
      }
      return next;
    });
  };

  const moveClip = (index: number, delta: -1 | 1) => {
    setClips((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const removeClip = (id: string) => {
    setClips((prev) => prev.filter((c) => c.id !== id));
  };

  const estimatedDuration = (() => {
    if (clips.length === 0) return undefined;
    if (clips.some((c) => !c.durationSeconds)) return undefined;
    if (mode === "crossfade") {
      const sum = clips.reduce((acc, c) => acc + (c.durationSeconds ?? 0), 0);
      return Math.max(0, sum - crossfadeSeconds * Math.max(0, clips.length - 1));
    }
    return clips[0].durationSeconds;
  })();

  const validationError = (() => {
    if (clips.length === 0) return null;
    if (mode === "crossfade") {
      if (clips.length < 2) return "Add at least 2 audio clips to apply a crossfade.";
      const knownDurs = clips.map((c) => c.durationSeconds).filter((d): d is number => Boolean(d));
      if (knownDurs.length > 0) {
        const shortest = Math.min(...knownDurs);
        if (crossfadeSeconds >= shortest) {
          return `Crossfade (${crossfadeSeconds}s) must be shorter than the shortest clip (${shortest.toFixed(1)}s).`;
        }
      }
    } else {
      const dur = clips[0].durationSeconds;
      if (dur) {
        if ((mode === "fade-in" || mode === "fade-both") && fadeInSeconds > dur) {
          return `Fade-in (${fadeInSeconds}s) exceeds clip duration (${dur.toFixed(1)}s).`;
        }
        if ((mode === "fade-out" || mode === "fade-both") && fadeOutSeconds > dur) {
          return `Fade-out (${fadeOutSeconds}s) exceeds clip duration (${dur.toFixed(1)}s).`;
        }
        if (mode === "fade-both" && fadeInSeconds + fadeOutSeconds > dur) {
          return `Combined fades (${(fadeInSeconds + fadeOutSeconds).toFixed(1)}s) exceed clip duration (${dur.toFixed(1)}s).`;
        }
      }
    }
    return null;
  })();

  const handleSubmit = async () => {
    if (clips.length === 0 || validationError || isWorking) return;

    closeStreams();
    terminalRef.current = false;
    setError(null);
    setJob(null);
    setIsWorking(true);
    setStage("uploading");
    setPercent(0);
    setMessage("Uploading audio clip(s)...");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const filesToSend = mode === "crossfade" ? clips.map((c) => c.file) : [clips[0].file];
      const created = await submitAddTransitionJob(
        filesToSend,
        {
          mode,
          fadeInSeconds,
          fadeOutSeconds,
          crossfadeSeconds,
          curve,
          outputFormat,
          outputFilename: outputFilename.trim() || undefined,
        },
        (uploadPct) => {
          setPercent(uploadPct);
          setMessage(
            uploadPct < 100
              ? `Uploading audio... ${uploadPct}%`
              : "Upload complete. Applying transition...",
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
              setError(finalJob.error ?? "Failed to apply transition.");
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
            if (latest.status === "failed") {
              setError(latest.error ?? "Failed to apply transition.");
            }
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
    setClips([]);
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
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Transition complete</h2>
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

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Transition</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)] capitalize">
              {mode.replace("-", " ")}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-page)] p-3">
            <div className="text-[var(--text-secondary)]">Output duration</div>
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
          <AudioWaveform className="h-4 w-4 text-[var(--brand-terracotta)]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Transition type</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {MODE_LABELS.map((item) => {
            const active = mode === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setMode(item.value)}
                className={`rounded-2xl border px-4 py-3 text-left transition-colors ${
                  active
                    ? "border-[var(--brand-terracotta)] bg-[var(--btn-orange-bg)]"
                    : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[var(--brand-terracotta)]/50"
                }`}
              >
                <div className="text-sm font-semibold text-[var(--text-primary)]">{item.label}</div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">{item.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            {mode === "crossfade"
              ? `Audio clips (${clips.length}/${ADD_TRANSITION_MAX_COUNT})`
              : "Audio file"}
          </h2>
          {clips.length > 0 && !isWorking && (
            <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
              {mode === "crossfade" ? "Add clips" : "Replace"}
            </Button>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".mp3,.wav,.flac,.m4a,.m4r,.aiff,.aif,.ogg,.opus,.amr,.wma,audio/*"
          multiple={mode === "crossfade"}
          disabled={isWorking}
          onChange={(e) => {
            if (e.target.files) void handleAddFiles(e.target.files);
            e.target.value = "";
          }}
          className="sr-only"
          aria-label="Upload audio clip(s)"
        />

        {clips.length === 0 ? (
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
              if (e.dataTransfer.files) void handleAddFiles(e.dataTransfer.files);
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
          <ul className="space-y-2">
            {clips.map((clip, idx) => (
              <li
                key={clip.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-page)] px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[var(--text-primary)] truncate">
                    {idx + 1}. {clip.file.name}
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    {formatBytes(clip.file.size)}
                    {clip.durationSeconds ? ` · ${formatDuration(clip.durationSeconds)}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {mode === "crossfade" && (
                    <>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveClip(idx, -1)}
                        className="rounded-full p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
                        aria-label="Move clip up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === clips.length - 1}
                        onClick={() => moveClip(idx, 1)}
                        className="rounded-full p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
                        aria-label="Move clip down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => removeClip(clip.id)}
                    className="rounded-full p-1.5 text-[var(--status-error-text)] hover:bg-[var(--status-error-bg)]"
                    aria-label="Remove clip"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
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

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 text-xs">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Transition settings</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(mode === "fade-in" || mode === "fade-both") && (
            <label className="space-y-1.5">
              <span className="text-[var(--text-secondary)]">Fade-in duration (seconds)</span>
              <input
                type="number"
                min={0.1}
                max={30}
                step={0.1}
                value={fadeInSeconds}
                onChange={(e) => setFadeInSeconds(Number(e.target.value) || 0.1)}
                className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>
          )}

          {(mode === "fade-out" || mode === "fade-both") && (
            <label className="space-y-1.5">
              <span className="text-[var(--text-secondary)]">Fade-out duration (seconds)</span>
              <input
                type="number"
                min={0.1}
                max={30}
                step={0.1}
                value={fadeOutSeconds}
                onChange={(e) => setFadeOutSeconds(Number(e.target.value) || 0.1)}
                className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>
          )}

          {mode === "crossfade" && (
            <label className="space-y-1.5">
              <span className="text-[var(--text-secondary)]">Crossfade overlap (seconds)</span>
              <input
                type="number"
                min={0.1}
                max={15}
                step={0.1}
                value={crossfadeSeconds}
                onChange={(e) => setCrossfadeSeconds(Number(e.target.value) || 0.1)}
                className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
              />
            </label>
          )}

          <label className="space-y-1.5">
            <span className="text-[var(--text-secondary)]">Fade curve</span>
            <select
              value={curve}
              onChange={(e) => setCurve(e.target.value as AddTransitionCurve)}
              className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
            >
              {ADD_TRANSITION_CURVES.map((c) => (
                <option key={c} value={c}>
                  {CURVE_LABELS[c]}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-[var(--text-secondary)]">Output format</span>
            <select
              value={outputFormat}
              onChange={(e) =>
                setOutputFormat(e.target.value as "mp3" | "wav" | "m4a" | "flac" | "ogg")
              }
              className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="mp3">MP3</option>
              <option value="wav">WAV</option>
              <option value="m4a">M4A</option>
              <option value="flac">FLAC</option>
              <option value="ogg">OGG</option>
            </select>
          </label>
        </div>

        {estimatedDuration !== undefined && (
          <p className="text-[var(--text-secondary)]">
            Estimated output duration:{" "}
            <span className="font-semibold text-[var(--text-primary)]">
              {formatDuration(estimatedDuration)}
            </span>
          </p>
        )}
      </div>

      <CollapsibleSection title="Output filename" description="Optional output name">
        <input
          type="text"
          value={outputFilename}
          onChange={(e) => setOutputFilename(e.target.value)}
          className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)]"
        />
      </CollapsibleSection>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4">
        {validationError && (
          <div
            role="alert"
            className="rounded-xl bg-[var(--status-warning-bg)] px-3.5 py-2.5 text-xs text-[var(--status-warning-text)]"
          >
            {validationError}
          </div>
        )}

        {isWorking && (
          <div className="space-y-3">
            <ProgressBar percent={percent} label={message || "Applying transition..."} />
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
            disabled={clips.length === 0 || Boolean(validationError)}
            onClick={handleSubmit}
            className="w-full"
          >
            Apply transition
          </Button>
        )}
      </div>
    </div>
  );
}
