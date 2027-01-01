interface ProgressBarProps {
  percent: number;
  label?: string;
  sublabel?: string;
}

export function ProgressBar({ percent, label, sublabel }: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));

  return (
    <div className="space-y-2" role="status" aria-live="polite">
      {(label || sublabel) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[var(--text-primary)]">{label}</span>
          <span className="tabular-nums font-semibold text-[#FA500F] dark:text-[#FF8552]">
            {sublabel ?? `${clamped}%`}
          </span>
        </div>
      )}
      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-page)]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#0042FF] via-[#DE7356] to-[#FA500F] transition-all duration-300 ease-out"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
