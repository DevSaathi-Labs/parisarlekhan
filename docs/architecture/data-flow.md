# Data Flow and State Management Architecture

This document maps data lifecycles, state retention policies, cross-subsystem interactions, and component communications in ParisarLekhan.

---

## 1. State Management Model

ParisarLekhan intentionally avoids external global state stores (such as Redux, Zustand, or MobX) and React Context for document data. Instead, it relies on **encapsulated local component state** and **pure functional operations**.

```mermaid
graph TD
    subgraph "Ephemeral Browser RAM (React Component Tree)"
        Workspace[Tool Workspace State: files, activePage, settings]
        Manifest[Smart Assignment Session Manifest: sourceFiles, pageDescriptors]
        PreviewCache[Canvas Render Cache & Thumbnails]
    end

    subgraph "Persistent Storage (localStorage)"
        Profiles[(parisarlekhan_submission_profiles_v1)]
        Note1[Stores schema version, subject, roll template, checklist ONLY]
        Profiles --- Note1
    end

    subgraph "Garbage Collection Boundary"
        TabRefresh[Tab Refresh / Navigation / Tab Close]
        TabRefresh -.->|Immediately Purged| Workspace
        TabRefresh -.->|Immediately Purged| Manifest
        TabRefresh -.->|Immediately Purged| PreviewCache
        TabRefresh -.->|Retained| Profiles
    end
```

### 1.1 Where Selected Files Are Held
- Files are held as native browser `File` or `Blob` instances inside local React component state (e.g. `const [files, setFiles] = useState([])`).
- Binary ArrayBuffers (`await file.arrayBuffer()`) are allocated on demand during processing and discarded immediately after compilation, allowing the JavaScript engine to garbage-collect the memory.
- **No document files, ArrayBuffers, or extracted text are ever stored in `localStorage`, `sessionStorage`, `IndexedDB`, or cookies.**

### 1.2 State Movement Between Components
- State flows downward through **standard React props** (`files`, `selectedPages`, `tool`).
- User actions and updates flow upward through **callback functions** (`onFilesChange`, `onPageSelect`, `onReset`).
- No hidden event buses, global listeners, or module-scoped file caches exist outside the component lifecycles.

### 1.3 How Smart Assignment Reuses Shared Operations
Smart Assignment does not replicate or fork operation logic. Instead, `src/operations/smart-assignment.js` directly imports core functional primitives from existing tools:

```mermaid
graph LR
    SA[src/operations/smart-assignment.js] -->|Reuses| Resize[src/operations/resize.js: resizePdfPages]
    SA -->|Reuses| Images[src/operations/images-to-pdf.js: processImageForPdf]
    SA -->|Reuses| Overlays[src/operations/overlays.js: addPageNumbers & addTextOverlay]
    SA -->|Reuses| Validator[src/utils/file-validator.js: validateInputFile]
```

### 1.4 What Is Persisted vs. What Is Lost on Refresh
- **Persisted**: User submission profile templates (roll number pattern, subject, checklist preferences) in `localStorage` under `parisarlekhan_submission_profiles_v1`.
- **Lost on Refresh**: All active input files, page resequencing orders, rotation settings, unexported drafts, and preview canvas buffers.

---

## 2. End-to-End Document Flow Diagram

```mermaid
flowchart TD
    Start([User Drops File]) --> Step1[FileDropzone captures File object]
    Step1 --> Step2[validateBatchQueue in file-validator.js]
    
    Step2 -->|Rejected: 0-byte, format, size, or bad magic bytes| ErrBox[Show StatusAlert error banner]
    Step2 -->|Accepted| Step3[Store File in React Workspace State]
    
    Step3 --> Step4[PdfPreview mounts: calls getPdfjs]
    Step4 --> Step5[pdf.worker.min.mjs renders page thumbnails to Canvas]
    
    Step5 --> Step6[User configures options: ranges, rotation, angles]
    Step6 --> Step7[User clicks Process/Export]
    
    Step7 --> Step8{concurrencyGuard.acquire}
    Step8 -->|Active job running| GuardErr[Reject: 'Another operation in progress']
    Step8 -->|Acquired lock| Step9[Execute Operation in operations/*.js]
    
    Step9 --> Step10[pdf-lib / Canvas / jszip generates output Blob]
    Step10 --> Step11[concurrencyGuard.release in finally block]
    
    Step11 --> Step12[Mount ResultPanel with Blob metadata]
    Step12 --> Step13[User clicks Download]
    
    Step13 --> Step14[triggerBlobDownload in download-helper.js]
    Step14 --> Step15[URL.createObjectURL -> Click <a download> -> URL.revokeObjectURL 200ms]
    Step15 --> End([File saved to User Disk])
```

---

## 3. Smart Assignment Workflow Diagram

```mermaid
stateDiagram-v2
    [*] --> Stage0_Import: User enters /smart-assignment
    
    Stage0_Import --> Stage1_Organize: Files validated & page manifest created
    note right of Stage0_Import
        Accepts mixed PDFs and images
        Max 50 MB / 100 MB batch
    end note
    
    Stage1_Organize --> Stage2_Details: Order confirmed
    note right of Stage1_Organize
        Drag-and-drop resequencing
        Page rotation (0°, 90°, 180°, 270°)
        Page removal
    end note
    
    Stage2_Details --> Stage3_Checks: Student metadata entered
    note right of Stage2_Details
        Roll Number, Name, Subject
        Header/Footer stamp settings
        Loads/Saves college profile
    end note
    
    Stage3_Checks --> Stage4_Preview: Pre-submission health evaluated
    note right of Stage3_Checks
        Verifies page count <= 300
        Flags missing metadata
        Checks aspect ratio uniformity
    end note
    
    Stage4_Preview --> Stage5_Export: Review in-browser PDF embed
    note right of Stage4_Preview
        In-memory vector compilation
        Page number stamping
    end note
    
    Stage5_Export --> [*]: Download finalized assignment PDF
```

---

## 4. Web Worker Communication Architecture

```mermaid
sequenceDiagram
    autonumber
    participant UI as Main UI Thread (React Component)
    participant Loader as pdf-loader.js
    participant Worker as Web Worker (/workers/pdf.worker.min.mjs)

    UI->>Loader: getPdfjs()
    Loader->>Loader: Dynamically imports 'pdfjs-dist'
    Loader->>Loader: Sets GlobalWorkerOptions.workerSrc = '/workers/pdf.worker.min.mjs'
    Loader-->>UI: Configured pdfjs instance
    
    UI->>Worker: pdfjs.getDocument({ data: arrayBuffer }) over MessageChannel
    Worker->>Worker: Parse PDF cross-reference table & font streams off-thread
    Worker-->>UI: PDFDocumentProxy handle
    
    UI->>Worker: doc.getPage(pageNum)
    Worker-->>UI: PDFPageProxy handle
    
    UI->>Worker: page.render({ canvasContext, viewport })
    Worker->>Worker: Rasterize vector primitives to canvas backing store
    Worker-->>UI: RenderTask complete
```
