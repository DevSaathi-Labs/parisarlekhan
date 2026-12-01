# Manual Change Guide for Maintainers

This document provides step-by-step practical guides for developers and project owners to make future changes, add tools, update logic, and maintain ParisarLekhan manually.

---

## Guide 1: Adding a New PDF Tool

### Steps:
1. **Define Core Operation (`src/operations/<tool-name>.js`)**:
   Create a pure JavaScript function that accepts an `ArrayBuffer` or `File`, performs operations via `pdf-lib` or `pdfjs-dist`, and returns `{ blob, pageCount }`.
2. **Create UI Workspace (`src/components/operations/<tool-name>-workspace.jsx`)**:
   Implement the workspace component. Wrap file intake using `<FileDropzone />`, preview with `<PdfPreview />`, and wrap the export completion state in `<ResultPanel />`. Protect execution using `concurrencyGuard.acquire()` and `concurrencyGuard.release()` in a `try...finally` block.
3. **Register in Tool Registry (`src/config/tools.js`)**:
   Add a new `ToolDefinition` entry to `TOOLS_REGISTRY`:
   ```javascript
   {
     id: 'new-tool',
     slug: 'new-tool',
     name: 'New Tool Display Name',
     description: 'Concise description of tool.',
     category: 'pdf-tools',
     route: '/tools/new-tool',
     acceptedTypes: ['.pdf'],
     outputFormat: 'PDF',
     status: 'available',
     processingCapability: '100% Client-Side (pdf-lib)',
     icon: 'tool-icon-name',
     usageGuidance: 'Select a PDF and configure settings.',
   }
   ```
4. **Mount in Dynamic Route (`src/app/tools/[tool]/page.jsx`)**:
   Import your workspace and add a condition:
   ```jsx
   {tool.slug === 'new-tool' && <NewToolWorkspace />}
   ```
5. **Add Icon (`src/components/common/icon.jsx`)**:
   If using a new icon identifier, add its SVG path to the `ICONS` map.
6. **Tests to Run**:
   - `npm test tests/unit/registry-and-helpers.test.js`
   - `npm run build` (verifies static export of `/tools/new-tool`).

---

## Guide 2: Adding a New Conversion Format

### Steps:
1. **Update Limits & Magic Bytes (`src/config/limits.js`)**:
   Add the new format's MIME type, extension, and 4-byte header magic bytes to `SUPPORTED_FORMATS`.
2. **Update Validator (`src/utils/file-validator.js`)**:
   Add header inspection logic in `validateInputFile` for the new format's magic bytes.
3. **Implement Encoder / Decoder (`src/operations/`)**:
   Create the conversion function. For vector PDF generation, use `pdf-lib`. For image/binary generation, use canvas rendering or `jszip`.
4. **Create / Update Workspace Component**:
   Connect the new conversion logic to the UI workspace and result panel.
5. **Register Tool in `src/config/tools.js`**:
   Add the tool under `convert-to-pdf` or `convert-from-pdf`.
6. **Tests to Run**:
   - Add unit tests in `tests/unit/` testing header rejection and valid conversion.
   - Run `npm test`.

---

## Guide 3: Changing a Tool's Processing Logic

### Steps:
1. Locate the operation file in [`src/operations/`](../../src/operations/).
2. Maintain input immutability: never mutate the original `ArrayBuffer` or `File`. Always create a new `PDFDocument` or copy pages into a new document.
3. Ensure return shape remains consistent: `{ blob: Blob, pageCount: number, ... }`.
4. Handle errors by throwing `AppError.processing(message, code, originalError)`.
5. **Tests to Run**:
   - Run the matching test in `tests/unit/<operation>.test.js`.
   - **Regressions to watch for**: Breaking dimensions on mixed-size pages, dropping embedded fonts, or failing to release `concurrencyGuard`.

---

## Guide 4: Adding a Field or Option to a Tool

### Steps:
1. Open the tool workspace component in [`src/components/operations/`](../../src/components/operations/).
2. Add a new `useState` hook for the setting (e.g. `const [margin, setMargin] = useState(20)`).
3. Add accessible input controls in the workspace JSX with appropriate `<label htmlFor="...">` and ARIA attributes.
4. Pass the new option into the operation function in [`src/operations/`](../../src/operations/).
5. Update the operation function signature to accept the option with a sensible default.
6. **Tests to Run**:
   - `npm test`

---

## Guide 5: Changing Shared File Intake / Dropzone Behaviour

### Steps:
1. Open [`src/components/common/file-dropzone.jsx`](../../src/components/common/file-dropzone.jsx).
2. If changing limits or supported extensions, edit [`src/config/limits.js`](../../src/config/limits.js) first.
3. If changing validation rules, edit `validateBatchQueue` in [`src/utils/file-validator.js`](../../src/utils/file-validator.js).
4. **Regressions to watch for**:
   - Breaking 0-byte file rejection.
   - Allowing duplicate files into merge or Smart Assignment queues.
   - Exceeding the 100 MB combined batch limit.
5. **Tests to Run**:
   - `npm test tests/unit/file-validator.test.js`
   - `npm test tests/unit/smart-assignment-import.test.js`

---

## Guide 6: Changing Tool Cards or Categories

### Steps:
1. Open [`src/config/tools.js`](../../src/config/tools.js).
2. To update category filtering, modify `TOOL_CATEGORIES` (`id` and `label`).
3. To update a tool's card metadata, edit its `name`, `description`, `icon`, or `outputFormat` in `TOOLS_REGISTRY`.
4. Tool cards (`src/components/common/tool-card.jsx`) and directory filters (`src/app/tools/page.jsx`) consume `TOOLS_REGISTRY` dynamically.
5. **Tests to Run**:
   - `npm test tests/unit/registry-and-helpers.test.js`

---

## Guide 7: Updating Smart Assignment to Reuse a New Operation

### Steps:
1. Locate the operation function in [`src/operations/`](../../src/operations/).
2. Import the function into [`src/operations/smart-assignment.js`](../../src/operations/smart-assignment.js).
3. Incorporate the transformation into `compileAssignmentDocument(sessionManifest, options)`:
   - Apply page-level modifications in the page loop.
   - Apply document-level modifications before `pdfDoc.save()`.
4. If exposing user controls in Smart Assignment, update the appropriate stage component (`Details`, `Checks`, or `Organize`) and pass settings via `SmartAssignmentShell`.
5. **Tests to Run**:
   - `npm test tests/unit/smart-assignment-adapter.test.js`
   - `npm test tests/unit/smart-assignment-export.test.js`
   - `npm test tests/unit/smart-assignment-regression.test.js`

---

## Guide 8: Adding a Web Worker Operation

### Steps:
1. Place the standalone worker script in [`public/workers/<worker-name>.js`](../../public/workers/).
2. In the consumer module, initialize the worker:
   ```javascript
   const worker = new Worker('/workers/<worker-name>.js', { type: 'module' });
   ```
3. Use a Promise-based request/response pattern over `worker.postMessage` and `worker.onmessage`.
4. Terminate the worker via `worker.terminate()` when operation finishes or component unmounts.
5. Update CSP and static export headers if necessary.
6. **Tests to Run**:
   - Verify static export (`npm run build`).

---

## Guide 9: Updating Validation and Error Handling

### Steps:
1. Add new diagnostic error codes to [`src/utils/error-model.js`](../../src/utils/error-model.js).
2. Use factory methods:
   - `AppError.validation(userMessage, code)`
   - `AppError.unsupported(userMessage, code)`
   - `AppError.processing(userMessage, code, originalError)`
3. Ensure user-facing messages are calm, clear, and actionable (stating what happened and what to do next).
4. Never expose raw JavaScript stack traces or internal variable names in `userMessage`.
5. **Tests to Run**:
   - `npm test tests/unit/file-validator.test.js`
   - `npm test tests/unit/registry-and-helpers.test.js`

---

## Guide 10: Adding Unit and Integration Tests

### Steps:
1. Create a new test file in [`tests/unit/<subsystem>.test.js`](../../tests/unit/).
2. Import test utilities from `vitest` (`describe`, `it`, `expect`, `beforeEach`).
3. Use programmatic synthetic fixtures (`PDFDocument.create()` or `Uint8Array`). **Never use real student documents.**
4. Test both the happy path and adversarial edge cases:
   - 0-byte input
   - Corrupt xref tables
   - Invalid page numbers (`0`, `-1`, `999`)
   - Cancellation / concurrency rejection
5. Run the suite:
   ```bash
   npx vitest run tests/unit/<subsystem>.test.js
   ```

---

## Guide 11: Changing a Route or Navigation Link

### Steps:
1. To change header/footer navigation, edit `SITE_CONFIG.navigation` in [`src/config/site.js`](../../src/config/site.js).
2. If creating a new top-level page, add a folder under `src/app/<route-name>/page.jsx`.
3. If updating a tool slug, update `slug` and `route` in [`src/config/tools.js`](../../src/config/tools.js) and the matching branch in [`src/app/tools/[tool]/page.jsx`](../../src/app/tools/[tool]/page.jsx).
4. **Regressions to watch for**: Broken internal links, 404s in static export, sitemap omissions (`src/app/sitemap.js`).
5. **Tests to Run**:
   - `npm test`
   - `npm run build`

---

## Guide 12: Updating Global Design Tokens and Copy

### Steps:
1. **Design Tokens**: Open [`src/app/globals.css`](../../src/app/globals.css) and edit CSS variables under `:root` (`--color-primary`, `--color-bg-base`, etc.).
2. **Typography & Layout**: Edit [`src/app/layout.module.css`](../../src/app/layout.module.css) or [`src/app/page.module.css`](../../src/app/page.module.css).
3. **Copywriting Standards**:
   - Use sentence case for headings and buttons.
   - Use "PDF" (capitalized).
   - Prefer "Select PDF" or "Select files" over "Upload".
   - Avoid generic AI marketing hype ("amazing", "seamless", "guaranteed").
   - Maintain honest disclosures on compression, redaction, and unavailable tools.
4. **Tests to Run**:
   - `npm test`
   - `npm run build`
