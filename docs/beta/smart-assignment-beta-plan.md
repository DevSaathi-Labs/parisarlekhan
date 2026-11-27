# Smart Assignment: Student Beta Testing Plan

> **Document Status**: Ready for Product Owner Review  
> **Scope**: ParisarLekhan Smart Assignment Limited Private Beta  
> **Target Group**: 15–20 Volunteer Students across multiple academic years and disciplines  
> **Version**: 1.0 (Pre-Release)  

---

## 1. Purpose & Scope

The purpose of this limited private beta is to evaluate the usability, stability, and document-handling fidelity of the **Smart Assignment** guided workflow under real-world student conditions.

### In Scope
- Testing client-side multi-file intake (PDFs and smartphone camera scans).
- Page rearrangement, individual 90° rotation, and image fine-tuning (crop, brightness, contrast).
- Creating, editing, and using personal submission profiles.
- Automated pre-flight health checks (file size ceiling, sheet dimensions, orientation, filename patterns).
- In-browser final PDF preview and client-side download.
- Measuring student task completion and identifying confusing terminology.

### Out of Scope
- Automated OCR or handwriting legibility analysis.
- Academic evaluation or assignment grading.
- Guaranteed portal acceptance by any university or LMS.
- Server-side document storage, cloud accounts, or remote synchronization.
- Testing with confidential exam papers, official ID cards, or sensitive documents.

---

## 2. Participant Profile

To ensure representative feedback, recruit approximately **15 to 20 volunteer students** matching this matrix:
- **Academic Disciplines**: A mix of Engineering/CS, Basic Sciences, Commerce/Management, and Humanities.
- **Academic Levels**: 1st Year (fresh intake), 2nd/3rd Year (regular lab/coursework), and Final Year (project reports).
- **Device Hardware**:
  - ~50% Smartphone testers (Android Chrome, iOS Safari).
  - ~50% Laptop/Desktop testers (Windows, macOS, Linux with Chrome, Firefox, or Edge).

Participation is **strictly voluntary** and does not require registration, payment, or academic credit.

---

## 3. Test Duration & Tasks

- **Duration**: 5–7 days total testing window.
- **Time Commitment**: Approximately 10–15 minutes per participant.
- **Core Tasks**:
  1. Intake 3–5 sample assignment page photographs or sample PDF sheets.
  2. Reorder pages and rotate at least one sideways photograph.
  3. Create or apply a personal submission profile (e.g., standard A4, 10 MB ceiling).
  4. Inspect the automated document checks in Step 5.
  5. Preview the compiled PDF and trigger a client-side download.

---

## 4. Supported Devices & Browsers

Smart Assignment runs entirely inside modern web browsers using standard WebAssembly and HTML5 Canvas APIs:

| Platform | Supported Browsers | Minimum Tested Version |
| :--- | :--- | :--- |
| **Android** | Google Chrome, Brave, Samsung Internet | Chrome 110+ |
| **iOS / iPadOS** | Apple Safari, Google Chrome | iOS 16.4+ |
| **Windows** | Google Chrome, Mozilla Firefox, Microsoft Edge | Evergreen / Recent |
| **macOS** | Apple Safari, Google Chrome, Mozilla Firefox | Safari 16+, Chrome 110+ |
| **Linux** | Mozilla Firefox, Google Chrome | Recent Stable |

*Note: Legacy Internet Explorer and non-standard in-app webviews (e.g. built-in Instagram browser) are not supported.*

---

## 5. Safety, Privacy & Security Rules

1. **Synthetic / Non-Sensitive Documents Only**:
   - Participants **must not** upload government IDs, college identification cards, financial records, passwords, or confidential exam papers.
   - Volunteers should use blank handwritten notes, practice homework sheets, public textbook excerpts, or sample photos.
2. **Zero Server Uploads**:
   - All processing occurs 100% locally in browser memory. No documents are uploaded to any backend.
3. **Immutability of Original Files**:
   - Source images and PDFs on the student's device are never modified or deleted.
4. **No Personal Data Harvesting**:
   - Feedback forms and bug reports must never request student roll numbers, passwords, or document contents.

---

## 6. Bug Reporting & Feedback Process

- **Reporting Route**: Volunteers report unexpected behaviors using the standard template in `docs/beta/bug-report-template.md`.
- **Submission**: Volunteers email bug reports or paste them into the designated feedback form.
- **Screenshots**: Screenshots are optional and participants must ensure no personal details, names, or roll numbers are visible.

---

## 7. Stop Conditions (Critical Failure Thresholds)

Testing with students must be **immediately halted** if any of the following occur:
1. **Document Corruption / Page Loss**: Compiled PDFs lose pages or become unreadable.
2. **File Overwrite / Data Loss**: An original student file is modified, damaged, or deleted.
3. **Data Leakage / Network Exposure**: Document bytes, text, or filenames are detected in external network requests or analytics sinks.
4. **Reproducible Mobile Freeze / Crash**: The browser tab crashes or freezes permanently during normal 3–5 page operations.
5. **Cross-User Exposure**: Any defect allowing one user's session data to be visible to another student.
