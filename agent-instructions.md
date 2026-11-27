# ParisarLekhan — Engineering Instructions & Agent Guidelines

## 1. Product Core & Identity
- **Product Name**: ParisarLekhan (exact casing in all user-facing branding and metadata).
- **Slug**: `parisar-lekhan`
- **Default Privacy Model**: Browser-first, local-only processing. Never send document data, filenames, passwords, or extracted text to remote servers or third-party APIs.
- **Scope Guard**: No accounts, databases, backend services, analytics tracking, cloud storage, payment flows, or server-side AI features unless explicitly approved.

---

## 2. Permanent Engineering Rules

### A. Protect the Existing Application
- **Read before editing**: Always inspect and understand relevant existing files before modifying them.
- **Preserve working foundations**: Do not break or rewrite working routes, UI components, design tokens, or operational PDF engines (`merge`, `split`, `organize`, `rotate`, `compress`, `images-to-pdf`, `pdf-to-images`, `resize`, `overlays`).
- **No architectural overhauls for convenience**: Build upon the established patterns rather than replacing the platform architecture.
- **Safeguard Git and configurations**: Never delete lockfiles (`package-lock.json`), reset Git history, discard user changes, or overwrite configurations without explicit user instruction.
- **Check Git status**: Inspect working tree state before making changes and preserve uncommitted user work.
- **Justify modifications**: Keep changes focused and provide explicit rationale when editing shared utilities or components.

### B. Language and Naming Conventions
- **JavaScript/JSX by default**: All new application code, hooks, operations, and components must use modern JavaScript (`.js`) and React JSX (`.jsx`).
- **Secondary TypeScript**: Restrict TypeScript strictly to auxiliary declaration files (`.d.ts` in `src/types/`) for IDE autocompletion and static contract references. Never convert existing codebase to `.ts`/`.tsx`.
- **Naming conventions**: Use lowercase kebab-case for all new filenames and directories (e.g. `smart-assignment-workspace.jsx`, `smart-assignment.js`). Follow established React component casing (`SmartAssignmentWorkspace`).
- **Clarity over brevity**: Use descriptive, readable identifiers; avoid obscure abbreviations.

### C. Maintainability & Code Quality
- **Focused component scope**: Keep components and functions reasonably small and single-purpose.
- **Separation of concerns**:
  - Keep PDF processing operations separate from React presentation components.
  - Keep validation logic separate from rendering and output compilation.
- **Zero duplication**: Reuse established utilities (`file-validator.js`, `download-helper.js`, `concurrency-guard.js`, `error-model.js`, `logger.js`).
- **Pragmatic state management**: Avoid unnecessary global state, complex state libraries, or sprawling context providers. Use clean local state and composition.
- **Defensive error boundaries**: Avoid deeply nested conditionals and broad `catch` blocks that swallow root causes. Map errors to user-actionable `AppError` categories (`VALIDATION`, `PROCESSING`, `UNSUPPORTED`, `CANCELLATION`, `UNEXPECTED`).
- **Meaningful documentation**: Add JSDoc comments detailing parameters, return contracts, and edge-case behavior.

### D. Dependency Discipline
- **Zero unapproved dependencies**: Do not install packages merely for convenience.
- **Reuse existing capabilities first**: Leverage existing dependencies: `pdf-lib` (PDF manipulation), `pdfjs-dist` (PDF parsing/rendering), `jszip` (ZIP archiving), Next.js, and React.
- **Formal dependency evaluation protocol**: If a new package is ever proposed, explicitly report:
  1. Exact technical problem and why current tools cannot solve it.
  2. Evaluated alternatives.
  3. Bundle size impact.
  4. Maintenance status and license compatibility.
  5. Browser support and memory constraints.
  6. Require explicit user approval before running installation commands.

### E. File Safety, Memory & Privacy
- **Input immutability**: Treat all user-selected `File` objects as read-only. Generate new `Blob` objects for all outputs.
- **Zero server transmission**: Never construct API endpoints, `fetch()`, or `XMLHttpRequest` that transmit file binary data or document text.
- **Safe browser storage**:
  - **Never** store `File` objects, `Blob` binaries, document text, filenames, or passwords in `localStorage`, `sessionStorage`, or `indexedDB`.
  - Only persist user preferences, course presets, or student profile configurations (e.g., Student Name, Course Code).
  - All persisted storage must include a strict schema validation check and a `version` field (e.g. `v: 1`).
- **Resource cleanup**: Explicitly revoke generated object URLs using `URL.revokeObjectURL(url)`. Destroy PDF.js documents (`doc.destroy()`), cancel active render tasks (`task.cancel()`), and clear `<canvas>` dimensions (`width = 0, height = 0`) upon component unmount.
- **Zero sensitive logging**: Development logger (`logger.debug`, `logger.warn`, `logger.error`) must never log document contents, extracted text, passwords, or confidential file metadata.

### F. Truthfulness & Verification Standards
- **Verify before claiming**: Never claim a feature or tool works until both its nominal happy path and failure edge cases are verified by automated tests.
- **Honest metrics**: Never fake progress bars, size savings, compression ratios, or security capabilities.
- **Honest student guidance**: Never claim an exported PDF is "officially accepted by a college portal"; only report specific mechanical checks performed (e.g., file size under 10 MB, page count, PDF format validity).
- **Explicit UI states**: Workspaces must implement explicit states: `idle`, `file_selected`, `validating`, `ready`, `processing`, `success`, `unsupported`, and `failed`.
- **Continuous validation**: Execute `npm test`, `npm run lint`, and `npm run build` after completing any meaningful engineering phase.

### G. UI & Accessibility Standards
- **Design system tokens**: Adhere to established ParisarLekhan tokens (`--color-slate-900`, `--color-cobalt`, `--color-cyan`, `--color-amber`, `--font-sans`, `--font-serif`, `--font-mono`).
- **Semantic HTML & mobile responsiveness**: Support responsive viewports down to 360px width.
- **Keyboard accessibility**: Ensure dropzones, buttons, page reorder controls, and inputs have visible `:focus-visible` rings and keyboard controls.
- **Accessible iconography**: Provide explicit `aria-label` or accompanying visible text for icon-only action triggers.
- **Reduced motion**: Respect `@media (prefers-reduced-motion: reduce)` by disabling non-essential transitions and animations.
- **Information hierarchy**: Do not rely on color alone to communicate status or validation states; always pair with descriptive text and icons.
