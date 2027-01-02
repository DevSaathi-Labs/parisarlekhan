"use client";

import { useRef, useState } from "react";
import { ImageIcon, Music, RefreshCw, Trash2, UploadCloud } from "lucide-react";
import { formatBytes } from "@convertonlinething/shared";
import { sanitizeMediaUrl } from "@/lib/safe-url";

interface MediaUploadCardProps {
  kind: "audio" | "image";
  title: string;
  accept: string;
  helperText: string;
  file: File | null;
  previewUrl: string | null;
  error: string | null;
  disabled?: boolean;
  onSelect: (file: File) => void;
  onRemove: () => void;
  metaSummary?: string;
}

export function MediaUploadCard({
  kind,
  title,
  accept,
  helperText,
  file,
  previewUrl,
  error,
  disabled = false,
  onSelect,
  onRemove,
  metaSummary,
}: MediaUploadCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const Icon = kind === "audio" ? Music : ImageIcon;

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0 || disabled) return;
    onSelect(files[0]);
  };

  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--brand-primary)]">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h2>
            <p className="text-xs text-[var(--text-secondary)]">Required</p>
          </div>
        </div>

        {file && !disabled && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Replace
            </button>
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${title}`}
              className="inline-flex items-center justify-center rounded-lg border border-[var(--border-color)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--status-error-text)] hover:border-[var(--status-error-border)] hover:bg-[var(--status-error-bg)] transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled}
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
        className="sr-only"
        aria-label={title}
      />

      {!file ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
            dragging
              ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)]"
              : "border-[var(--border-color)] bg-[var(--bg-page)] hover:border-[var(--brand-primary)]/60"
          } ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
        >
          <UploadCloud className="h-7 w-7 text-[var(--brand-primary)]" aria-hidden="true" />
          <span className="text-sm font-medium text-[var(--text-primary)]">
            Drop {kind === "audio" ? "MP3 audio" : "image"} here or browse
          </span>
          <span className="text-xs text-[var(--text-secondary)]">{helperText}</span>
        </button>
      ) : (
        <div className="space-y-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-3.5">
          <div className="flex items-start gap-3">
            {kind === "image" && sanitizeMediaUrl(previewUrl) && (
              <img
                src={sanitizeMediaUrl(previewUrl)}
                alt="Selected cover preview"
                className="h-14 w-14 shrink-0 rounded-lg object-cover border border-[var(--border-color)]"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[var(--text-primary)] truncate" title={file.name}>
                {file.name}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {formatBytes(file.size)} · {file.type || (kind === "audio" ? "audio/mpeg" : "image")}
              </p>
              {metaSummary && (
                <p className="text-xs text-[var(--brand-primary)] mt-0.5">{metaSummary}</p>
              )}
            </div>
          </div>

          {kind === "audio" && sanitizeMediaUrl(previewUrl) && (
            <audio controls src={sanitizeMediaUrl(previewUrl)} className="w-full h-9" preload="metadata" />
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-[var(--status-error-text)]">
          {error}
        </p>
      )}
    </div>
  );
}
