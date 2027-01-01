"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  Plus,
  RotateCcw,
  Sliders,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  formatBytes,
  formatDuration,
  MIX_AUDIO_MAX_COUNT,
  MIX_AUDIO_MIN_COUNT,
  type JobPublicRecord,
  type JobStage,
  type MixTrackOptions,
} from "@convertonlinething/shared";
import {
  deleteJob,
  getJobDownloadUrl,
  getJobEventsUrl,
  getJobStatus,
  submitMixAudioJob,
} from "@/lib/api-client";
import { Button } from "@/components/shared/Button";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ProgressBar } from "@/components/shared/ProgressBar";

const OUTPUT_FORMATS = ["mp3", "wav", "m4a", "flac", "ogg"] as const;

interface MixTrackItem extends MixTrackOptions {
  id: string;
  file: File;
}

export function MixAudioWorkbench() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const terminalRef = useRef(false);
  const downloadTokenRef = useRef<string | undefined>(undefined);

  const [dragging, setDragging] = useState(false);
  const [tracks, setTracks] = useState<MixTrackItem[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);

  const [durationMode, setDurationMode] = useState<"longest" | "shortest">("longest");
  const [normalize, setNormalize] = useState(false);
  const [preventClipping, setPreventClipping] = useState(true);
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
      eventSourceRef.current?.close();
      abortRef.current?.abort();
    };
  }, []);

  const closeStreams = () => {
    eventSourceRef.current?.close();
    eventSourceRef.current = null;
  };

  const addFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter((f) => f.size > 0);
    if (incoming.length === 0) return;
    setFileError(null);
    setError(null);
    setTracks((prev) => {
      const next = [...prev];
      for (const file of incoming) {
        if (next.length >= MIX_AUDIO_MAX_COUNT) {
          setFileError(`Maximum ${MIX_AUDIO_MAX_COUNT} tracks allowed per mix.`);
          break;
        }
        next.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          file,
          volumePercent: 100,
          muted: false,
          solo: false,
          pan: 0,
          delaySeconds: 0,
        });
      }
      return next;
    });
  };

  const updateTrack = (id: string, patch: Partial<MixTrackOptions>) => {
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const removeTrack = (id: string) => {
    setTracks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleMix = async () => {
    if (tracks.length < MIX_AUDIO_MIN_COUNT || isWorking) return;

    closeStreams();
    terminalRef.current = false;
    setError(null);
    setJob(null);
    setIsWorking(true);
    setStage("uploading");
    setPercent(0);
    setMessage("Uploading audio tracks...");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const created = await submitMixAudioJob(
        tracks.map((t) => t.file),
        {
          tracks: tracks.map(({ volumePercent, muted, solo, pan, delaySeconds }) => ({
            volumePercent,
            muted,
            solo,
            pan,
            delaySeconds,
          })),
          durationMode,
          normalize,
          preventClipping,
          outputFormat,
          outputFilename: outputFilename.trim() || undefined,
        },
        (uploadPct) => {
          setPercent(uploadPct);
          setMessage(
            uploadPct < 100
              ? `Uploading tracks... ${uploadPct}%`
              : `Upload complete. Mixing ${tracks.length} tracks...`,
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
              setError(finalJob.error ?? "Audio mix failed.");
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
            if (latest.status === "failed") setError(latest.error ?? "Audio mix failed.");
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
    setTracks([]);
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
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Mix complete</h2>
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
            Mix another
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
            <Sliders className="h-4 w-4 text-[var(--brand-terracotta)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Mixer tracks ({tracks.length}/{MIX_AUDIO_MAX_COUNT})
            </h2>
          </div>

          {tracks.length > 0 && !isWorking && (
            <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add tracks
            </Button>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".mp3,.wav,.m4a,.flac,.ogg,.opus,.aiff,audio/*"
          disabled={isWorking}
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = "";
          }}
          className="sr-only"
          aria-label="Upload audio tracks"
        />

        {tracks.length === 0 ? (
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
              if (e.dataTransfer.files) addFiles(e.dataTransfer.files);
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
            {tracks.map((track, idx) => (
              <div
                key={track.id}
                className="rounded-xl bg-[var(--bg-page)] p-3.5 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)] truncate">
                    {idx + 1}. {track.file.name}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateTrack(track.id, { muted: !track.muted })}
                      className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                        track.muted
                          ? "border-[var(--brand-orange)]/50 bg-[var(--btn-orange-bg)] text-[var(--btn-orange-text)]"
                          : "border-[var(--border-color)] text-[var(--text-secondary)]"
                      }`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      onClick={() => updateTrack(track.id, { solo: !track.solo })}
                      className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                        track.solo
                          ? "border-[var(--brand-terracotta)]/60 bg-[var(--brand-terracotta)]/20 text-[var(--brand-terracotta)]"
                          : "border-[var(--border-color)] text-[var(--text-secondary)]"
                      }`}
                    >
                      S
                    </button>
                    <button
                      type="button"
                      aria-label="Remove track"
                      onClick={() => removeTrack(track.id)}
                      className="rounded-full p-1 text-[var(--status-error-text)] hover:bg-[var(--status-error-bg)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[var(--text-secondary)]">
                      Volume ({track.volumePercent}%)
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={200}
                      value={track.volumePercent}
                      onChange={(e) =>
                        updateTrack(track.id, { volumePercent: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--brand-terracotta)]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[var(--text-secondary)]">
                      Pan ({track.pan === 0 ? "C" : track.pan < 0 ? `${Math.round(track.pan * 100)}L` : `${Math.round(track.pan * 100)}R`})
                    </span>
                    <input
                      type="range"
                      min={-1}
                      max={1}
                      step={0.1}
                      value={track.pan}
                      onChange={(e) => updateTrack(track.id, { pan: Number(e.target.value) })}
                      className="w-full accent-[var(--brand-terracotta)]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[var(--text-secondary)]">
                      Start delay ({track.delaySeconds}s)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={300}
                      step={0.5}
                      value={track.delaySeconds}
                      onChange={(e) =>
                        updateTrack(track.id, {
                          delaySeconds: Math.max(0, Math.min(300, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-1 text-xs text-[var(--text-primary)]"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}

        {fileError && (
          <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
            {fileError}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 text-xs">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Mix settings</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <select
            value={durationMode}
            onChange={(e) => setDurationMode(e.target.value as "longest" | "shortest")}
            aria-label="Duration mode"
            className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="longest">End with longest track</option>
            <option value="shortest">End with shortest track</option>
          </select>
          <select
            value={outputFormat}
            onChange={(e) => setOutputFormat(e.target.value as (typeof OUTPUT_FORMATS)[number])}
            aria-label="Output format"
            className="w-full rounded-full border border-[var(--border-color)] bg-[var(--bg-page)] px-3.5 py-2 text-xs text-[var(--text-primary)]"
          >
            {OUTPUT_FORMATS.map((fmt) => (
              <option key={fmt} value={fmt}>
                {fmt.toUpperCase()}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-5">
          <label className="flex items-center gap-2 text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={preventClipping}
              onChange={(e) => setPreventClipping(e.target.checked)}
              className="accent-[var(--brand-terracotta)]"
            />
            <span>Prevent clipping (-1 dBFS limiter)</span>
          </label>
          <label className="flex items-center gap-2 text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={normalize}
              onChange={(e) => setNormalize(e.target.checked)}
              className="accent-[var(--brand-terracotta)]"
            />
            <span>Normalize loudness (-14 LUFS)</span>
          </label>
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
            <ProgressBar percent={percent} label={message || "Mixing..."} />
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
            disabled={tracks.length < MIX_AUDIO_MIN_COUNT}
            onClick={handleMix}
            className="w-full"
          >
            Mix {tracks.length} tracks
          </Button>
        )}
      </div>
    </div>
  );
}
