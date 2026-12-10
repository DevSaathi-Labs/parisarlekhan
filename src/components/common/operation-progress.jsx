'use client';

/**
 * @fileoverview Lightweight progress + cancel bar for long-running worker operations.
 */

export function OperationProgress({ percent = 0, label = 'Processing...', onCancel }) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
        padding: '0.75rem 1rem',
        borderRadius: 'var(--radius-md, 8px)',
        border: '1px solid var(--color-border, #e2e8f0)',
        background: 'var(--color-bg-surface, #f8fafc)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.875rem', fontWeight: 600 }}>
        <span>{label}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span>{clamped}%</span>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              style={{
                padding: '0.25rem 0.65rem',
                fontSize: '0.75rem',
                fontWeight: 600,
                borderRadius: 'var(--radius-sm, 4px)',
                border: '1px solid var(--color-border, #cbd5e1)',
                background: 'var(--color-bg-base, #ffffff)',
                color: '#ef4444',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </div>
      <div
        style={{
          width: '100%',
          height: '6px',
          borderRadius: '999px',
          background: 'var(--color-border, #e2e8f0)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${clamped}%`,
            height: '100%',
            background: 'var(--color-primary, #0042FF)',
            transition: 'width 0.15s ease',
          }}
        />
      </div>
    </div>
  );
}
