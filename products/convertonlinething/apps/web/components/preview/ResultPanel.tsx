"use client";

import { CheckCircle2, Download, RotateCcw, Trash2 } from "lucide-react";
import { formatBytes, formatDuration, type JobPublicRecord } from "@convertonlinething/shared";
import { getJobDownloadUrl } from "@/lib/api-client";
import { sanitizeMediaUrl } from "@/lib/safe-url";

interface ResultPanelProps {
  job: JobPublicRecord;
  coverPreviewUrl: string | null;
  onConvertAnother: () => void;
  onDeleteNow: () => void;
}

export function ResultPanel({
  job,
  coverPreviewUrl,
  onConvertAnother,
  onDeleteNow,
}: ResultPanelProps) {
  const output = job.output;
  if (!output) return null;

  const downloadUrl = getJobDownloadUrl(job.id, job.downloadToken);

  return (
    <section
      aria-label="Conversion result"
      className="rounded-2xl border border-[var(--brand-primary)]/40 bg-[var(--bg-surface)] p-6 space-y-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#FA500F]/30 bg-[#FA500F]/12 text-[#FA500F] dark:text-[#FF9A73]">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              Your {output.format.toUpperCase()} is ready
            </h2>
            <p className="truncate text-xs text-[var(--text-secondary)]">{output.filename}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDeleteNow}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-color)] px-3.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--status-error-border)] hover:bg-[var(--status-error-bg)] hover:text-[var(--status-error-text)]"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Delete file
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)]/70 p-3">
          <div className="text-[var(--text-secondary)]">Format</div>
          <div className="mt-0.5 font-semibold text-[var(--text-primary)] uppercase">
            {output.format}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)]/70 p-3">
          <div className="text-[var(--text-secondary)]">Size</div>
          <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
            {formatBytes(output.sizeBytes)}
          </div>
        </div>
        {output.durationSeconds !== undefined && (
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)]/70 p-3">
            <div className="text-[var(--text-secondary)]">Duration</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {formatDuration(output.durationSeconds)}
            </div>
          </div>
        )}
        {output.width && output.height && (
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)]/70 p-3">
            <div className="text-[var(--text-secondary)]">Resolution</div>
            <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {output.width} × {output.height}
            </div>
          </div>
        )}
      </div>

      {output.format === "mp4" ? (
        <video
          controls
          src={downloadUrl}
          className="w-full max-h-[420px] rounded-xl border border-[var(--border-color)] bg-black"
        />
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4">
          {sanitizeMediaUrl(coverPreviewUrl) && (
            <img
              src={sanitizeMediaUrl(coverPreviewUrl)}
              alt="Embedded album cover artwork"
              className="h-20 w-20 rounded-lg object-cover border border-[var(--border-color)] shrink-0"
            />
          )}
          <audio controls src={downloadUrl} className="w-full h-10" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <a
          href={downloadUrl}
          download={output.filename}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--btn-orange-border)] bg-[var(--btn-orange-bg)] px-6 text-sm font-semibold text-[var(--btn-orange-text)] transition-colors hover:bg-[var(--btn-orange-hover)] active:translate-y-[1px]"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Download {output.format.toUpperCase()}
        </a>
        <button
          type="button"
          onClick={onConvertAnother}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] px-5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Convert another
        </button>
      </div>
    </section>
  );
}
