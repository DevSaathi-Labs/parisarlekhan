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
  const safePreviewUrl = sanitizeMediaUrl(previewUrl);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0 || disabled) return;
    onSelect(files[0]);
  };

  return (
    <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-color)] bg-white/90 p-5 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.025]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FA500F]/12 text-[#B83505] border border-[#FA500F]/22 dark:bg-[#FA500F]/15 dark:text-[#FF9A73] dark:border-[#FA500F]/28">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="truncate text-sm font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
            {title}
          </h2>
        </div>

        {file && !disabled && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-color)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[#FA500F]/45 hover:bg-[var(--bg-subtle)]"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Replace
            </button>
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${title}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-color)] text-[var(--text-secondary)] transition-colors hover:border-[var(--status-error-border)] hover:bg-[var(--status-error-bg)] hover:text-[var(--status-error-text)]"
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
          className={`group flex flex-col items-center justify-center gap-2.5 rounded-2xl border-[1.5px] border-dashed px-4 py-8 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FA500F] ${
            dragging
              ? "border-[#FA500F] bg-[#FA500F]/[0.09]"
              : "border-[#FA500F]/40 bg-[var(--bg-page)]/60 hover:border-[#FA500F]/75 hover:bg-[#FA500F]/[0.05] dark:bg-white/[0.015]"
          } ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
        >
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#FA500F]/25 bg-[#FA500F]/10 text-[#FA500F] transition-transform duration-200 group-hover:-translate-y-0.5 dark:text-[#FF9A73]">
            <UploadCloud className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-sm font-medium text-[var(--text-primary)]">
            Drop {kind === "audio" ? "MP3 audio" : "image"} here
          </span>
          <span className="inline-flex min-h-[32px] items-center rounded-full border border-[var(--btn-orange-border)] bg-[var(--btn-orange-bg)] px-4 text-xs font-semibold text-[var(--btn-orange-text)] transition-colors group-hover:bg-[var(--btn-orange-hover)]">
            Browse file
          </span>
          <span className="text-[11.5px] text-[var(--text-secondary)]">{helperText}</span>
        </button>
      ) : (
        <div className="space-y-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-page)]/70 p-3.5">
          <div className="flex items-start gap-3">
            {kind === "image" && safePreviewUrl && (
              <img
                src={safePreviewUrl}
                alt="Selected cover preview"
                className="h-14 w-14 shrink-0 rounded-xl border border-[var(--border-color)] object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-[var(--text-primary)]" title={file.name}>
                {file.name}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {formatBytes(file.size)} · {file.type || (kind === "audio" ? "audio/mpeg" : "image")}
              </p>
              {metaSummary && (
                <p className="mt-0.5 text-xs font-medium text-[#0042FF] dark:text-[#6B92FF]">
                  {metaSummary}
                </p>
              )}
            </div>
          </div>

          {kind === "audio" && safePreviewUrl && (
            <audio controls src={safePreviewUrl} className="h-9 w-full" preload="metadata" />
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
