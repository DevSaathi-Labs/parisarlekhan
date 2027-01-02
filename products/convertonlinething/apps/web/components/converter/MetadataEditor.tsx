"use client";

import type { Mp3MetadataInput } from "@convertonlinething/shared";

interface MetadataEditorProps {
  value: Mp3MetadataInput;
  onChange: (next: Mp3MetadataInput) => void;
  disabled?: boolean;
}

const FIELDS: {
  key: keyof Mp3MetadataInput;
  label: string;
  placeholder: string;
  inputMode?: "numeric";
}[] = [
  { key: "title", label: "Title", placeholder: "Track title" },
  { key: "artist", label: "Artist", placeholder: "Artist name" },
  { key: "album", label: "Album", placeholder: "Album name" },
  { key: "year", label: "Year", placeholder: "2026", inputMode: "numeric" },
  { key: "genre", label: "Genre", placeholder: "e.g. Electronic" },
  { key: "track", label: "Track number", placeholder: "e.g. 1 or 1/12" },
];

export function MetadataEditor({ value, onChange, disabled = false }: MetadataEditorProps) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map((field) => (
          <label key={field.key} className="block space-y-1">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              {field.label}
            </span>
            <input
              type="text"
              inputMode={field.inputMode}
              disabled={disabled}
              value={value[field.key] ?? ""}
              placeholder={field.placeholder}
              onChange={(e) =>
                onChange({
                  ...value,
                  [field.key]: e.target.value,
                })
              }
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--brand-primary)]"
            />
          </label>
        ))}
      </div>
      <p className="text-xs text-[var(--text-secondary)]">
        Changes apply only to the generated output file. Cover artwork is written to ID3v2.3 (APIC front cover); legacy ID3v1 stores text tags only.
      </p>
    </div>
  );
}
