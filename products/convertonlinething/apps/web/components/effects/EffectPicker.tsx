"use client";

import {
  Droplets,
  Grid3X3,
  Move,
  RotateCcw,
  RotateCw,
  Square,
  Sparkles,
  ZoomIn,
} from "lucide-react";
import type { EffectSettings, EffectType } from "@convertonlinething/shared";

interface EffectPickerProps {
  value: EffectSettings;
  backgroundColor: string;
  onChange: (next: EffectSettings) => void;
  onBackgroundColorChange: (hex: string) => void;
  disabled?: boolean;
}

const DEFAULT_EFFECT: EffectSettings = {
  type: "none",
  zoomDirection: "in",
  zoomOrigin: "center",
  zoomLevel: 1.2,
  panDirection: "left",
  rotateAngle: 45,
  blurDirection: "blur-to-clear",
  pixelateDirection: "pixelate-to-clear",
  fadeDirection: "in",
  durationSeconds: 3,
};

const EFFECT_OPTIONS: {
  id: EffectType;
  label: string;
  desc: string;
  icon: typeof Square;
}[] = [
  { id: "none", label: "None", desc: "Static frame", icon: Square },
  { id: "zoom", label: "Zoom", desc: "In or out", icon: ZoomIn },
  { id: "pan", label: "Pan", desc: "Smooth motion", icon: Move },
  { id: "rotate", label: "Rotate", desc: "±45° / ±90°", icon: RotateCw },
  { id: "blur", label: "Blur", desc: "Focus shift", icon: Droplets },
  { id: "pixelate", label: "Pixelate", desc: "Block reveal", icon: Grid3X3 },
  { id: "fade", label: "Transitions", desc: "Fade in / out", icon: Sparkles },
];

export function EffectPicker({
  value,
  backgroundColor,
  onChange,
  onBackgroundColorChange,
  disabled = false,
}: EffectPickerProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
          Visual effect
        </span>
        {value.type !== "none" && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(DEFAULT_EFFECT)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-primary)] hover:underline"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset effect
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {EFFECT_OPTIONS.map((opt) => {
          const active = value.type === opt.id;
          const Icon = opt.icon;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled}
              onClick={() => onChange({ ...value, type: opt.id })}
              className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                active
                  ? "border-[var(--brand-primary)] bg-[var(--bg-subtle)] text-[var(--brand-primary)]"
                  : "border-[var(--border-color)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--brand-primary)]/50"
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{opt.label}</span>
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{opt.desc}</div>
            </button>
          );
        })}
      </div>

      {value.type === "zoom" && (
        <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-3.5">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Direction</span>
            <select
              disabled={disabled}
              value={value.zoomDirection}
              onChange={(e) =>
                onChange({ ...value, zoomDirection: e.target.value as "in" | "out" })
              }
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="in">Zoom in</option>
              <option value="out">Zoom out</option>
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Origin</span>
            <select
              disabled={disabled}
              value={value.zoomOrigin}
              onChange={(e) =>
                onChange({
                  ...value,
                  zoomOrigin: e.target.value as "left" | "center" | "right",
                })
              }
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              Enlargement ({Math.round(value.zoomLevel * 100)}%)
            </span>
            <input
              type="range"
              min={1.05}
              max={2.0}
              step={0.05}
              disabled={disabled}
              value={value.zoomLevel}
              onChange={(e) =>
                onChange({ ...value, zoomLevel: Number(e.target.value) })
              }
              className="w-full accent-[var(--brand-primary)]"
            />
          </label>
        </div>
      )}

      {value.type === "pan" && (
        <label className="block space-y-1 text-xs rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-3.5">
          <span className="font-medium text-[var(--text-secondary)]">Pan direction</span>
          <select
            disabled={disabled}
            value={value.panDirection}
            onChange={(e) =>
              onChange({
                ...value,
                panDirection: e.target.value as "left" | "right" | "up" | "down",
              })
            }
            className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="left">Pan left</option>
            <option value="right">Pan right</option>
            <option value="up">Pan up</option>
            <option value="down">Pan down</option>
          </select>
        </label>
      )}

      {value.type === "rotate" && (
        <label className="block space-y-1 text-xs rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-3.5">
          <span className="font-medium text-[var(--text-secondary)]">Rotation angle</span>
          <select
            disabled={disabled}
            value={value.rotateAngle}
            onChange={(e) =>
              onChange({
                ...value,
                rotateAngle: Number(e.target.value) as -90 | -45 | 45 | 90,
              })
            }
            className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value={-45}>45° left</option>
            <option value={45}>45° right</option>
            <option value={-90}>90° left</option>
            <option value={90}>90° right</option>
          </select>
        </label>
      )}

      {value.type === "blur" && (
        <div className="grid gap-3 sm:grid-cols-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-3.5">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Direction</span>
            <select
              disabled={disabled}
              value={value.blurDirection}
              onChange={(e) =>
                onChange({
                  ...value,
                  blurDirection: e.target.value as "blur-to-clear" | "clear-to-blur",
                })
              }
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="blur-to-clear">Blur to clear</option>
              <option value="clear-to-blur">Clear to blur</option>
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              Effect duration ({value.durationSeconds}s)
            </span>
            <input
              type="range"
              min={0.5}
              max={10}
              step={0.5}
              disabled={disabled}
              value={value.durationSeconds}
              onChange={(e) =>
                onChange({ ...value, durationSeconds: Number(e.target.value) })
              }
              className="w-full accent-[var(--brand-primary)]"
            />
          </label>
        </div>
      )}

      {value.type === "pixelate" && (
        <div className="grid gap-3 sm:grid-cols-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-3.5">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Direction</span>
            <select
              disabled={disabled}
              value={value.pixelateDirection}
              onChange={(e) =>
                onChange({
                  ...value,
                  pixelateDirection: e.target.value as
                    | "pixelate-to-clear"
                    | "clear-to-pixelate",
                })
              }
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="pixelate-to-clear">Pixelate to clear</option>
              <option value="clear-to-pixelate">Clear to pixelate</option>
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              Effect duration ({value.durationSeconds}s)
            </span>
            <input
              type="range"
              min={0.5}
              max={10}
              step={0.5}
              disabled={disabled}
              value={value.durationSeconds}
              onChange={(e) =>
                onChange({ ...value, durationSeconds: Number(e.target.value) })
              }
              className="w-full accent-[var(--brand-primary)]"
            />
          </label>
        </div>
      )}

      {value.type === "fade" && (
        <div className="grid gap-3 sm:grid-cols-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-3.5">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Transition</span>
            <select
              disabled={disabled}
              value={value.fadeDirection}
              onChange={(e) =>
                onChange({
                  ...value,
                  fadeDirection: e.target.value as "in" | "out" | "both",
                })
              }
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="in">Fade in</option>
              <option value="out">Fade out</option>
              <option value="both">Fade in &amp; out</option>
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              Fade duration ({value.durationSeconds}s)
            </span>
            <input
              type="range"
              min={0.5}
              max={10}
              step={0.5}
              disabled={disabled}
              value={value.durationSeconds}
              onChange={(e) =>
                onChange({ ...value, durationSeconds: Number(e.target.value) })
              }
              className="w-full accent-[var(--brand-primary)]"
            />
          </label>
        </div>
      )}

      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
          <span>Background color</span>
          <input
            type="color"
            disabled={disabled}
            value={backgroundColor}
            onChange={(e) => onBackgroundColorChange(e.target.value)}
            className="h-8 w-10 cursor-pointer rounded border border-[var(--border-color)] bg-transparent p-0.5"
          />
          <span className="font-mono text-[var(--text-primary)]">{backgroundColor}</span>
        </label>
      </div>
    </div>
  );
}
