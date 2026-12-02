# ParisarLekhan — Student Pilot Program Plan (15–20 Participants)

**Pilot Window**: Q1 2027  
**Target Audience**: 15–20 University Students (Undergraduate & Postgraduate)  
**Program Objective**: Validate real-world student workflows, usability under tight submission deadlines, and verify zero-upload reliability across student laptops and smartphones.

---

## 1. Pilot Program Structure

### Participant Cohort Breakdown
- **Group A (STEM / Engineering - 7 Students)**: Heavy lab records, mathematical assignments, tabular data, scanned handwritten calculation sheets.
- **Group B (Humanities & Social Sciences - 6 Students)**: Multi-page research essays, citation-heavy PDFs, thesis drafts requiring Word conversion.
- **Group C (Business & Management - 4 Students)**: Slide presentations, spreadsheet reports, invoices, and project packets.

### Device Representation Requirements
- At least 6 students testing on Windows 10/11 laptops (Chrome, Edge).
- At least 5 students testing on macOS laptops (Safari, Chrome).
- At least 4 students testing on mobile smartphones (Android Chrome, iOS Safari).

---

## 2. Structured Student Test Tasks

Students will be provided with synthetic, non-confidential test documents and asked to complete the following five core tasks:

### Task 1: Smart Assignment (Homework Compilation)
- **Scenario**: You have 3 phone photos of handwritten assignment solutions and 1 digital PDF syllabus page.
- **Action**:
  1. Open `/smart-assignment`.
  2. Drop the 3 photos and 1 PDF into the import zone.
  3. Reorder the pages into correct sequence.
  4. Select the "University LMS Submission" profile.
  5. Enter assignment details (Course Code, Assignment Title).
  6. Review pre-submission health checks.
  7. Export and download the final submission PDF.
- **Evaluation Points**: Clarity of page ordering, thumbnail rendering speed, final PDF file size, and cover formatting.

### Task 2: PDF to Word (Lecture Note Revision)
- **Scenario**: You received a 4-page lecture handout in PDF format and need to edit the notes in Microsoft Word.
- **Action**:
  1. Open `/tools/pdf-to-word`.
  2. Select the digital lecture handout.
  3. Observe formatting notice and structural analysis.
  4. Convert and download `.docx`.
  5. Open the downloaded file in Microsoft Word or Google Docs.
  6. Verify that text paragraphs, headings, and bullet points are genuinely editable.
- **Evaluation Points**: Text editability, absence of fake page screenshots, reading order preservation.

### Task 3: PDF to PowerPoint (Presentation Slide Preparation)
- **Scenario**: A professor shared a 6-page seminar summary PDF that you need to present in seminar.
- **Action**:
  1. Open `/tools/pdf-to-powerpoint`.
  2. Select the seminar PDF.
  3. Convert and download `.pptx`.
  4. Open in Microsoft PowerPoint or Google Slides.
  5. Test editing slide titles and bullet points.
- **Evaluation Points**: 1:1 slide count match, 16:9 widescreen layout, text box editability.

### Task 4: PDF to Excel (Lab Data Extraction)
- **Scenario**: You need to analyze a 4-column experimental results table published in a research PDF.
- **Action**:
  1. Open `/tools/pdf-to-excel`.
  2. Select the tabular PDF.
  3. Convert and download `.xlsx`.
  4. Open in Microsoft Excel or Google Sheets.
  5. Write an `=AVERAGE(...)` formula on one of the numeric columns.
- **Evaluation Points**: True numeric cell typing (no formula errors), column boundary alignment.

### Task 5: Quick Utilities (Organize, Merge & Crop)
- **Scenario**: Combine two lab reports, remove an unnecessary blank page, and crop extra scanner margins.
- **Action**:
  1. Use `/tools/merge-pdf` to combine two files.
  2. Use `/tools/remove-pages` to delete the blank page.
  3. Use `/tools/crop-pdf` to adjust margins.
- **Evaluation Points**: Processing speed, ease of use, download responsiveness.

---

## 3. Beta Feedback Collection Workflow

### Feedback Form Specification (`/feedback`)
Located in `src/components/common/feedback-form.jsx`:
- **Tool Used**: Dropdown of all 24 tools + Smart Assignment.
- **Operating Environment**: Auto-detected browser and OS (with manual override).
- **Task Success**: `Yes` / `No` / `Partial`.
- **Quality Ratings (1–5 Stars)**:
  - Output quality.
  - Ease of use.
  - Processing speed.
- **Issue Description & Steps to Reproduce**: Detailed text fields.
- **Privacy Enforcement**:
  - Form explicitly blocks document uploads or attachments.
  - No document contents, passwords, or grades are collected.
  - Student identity is optional (anonymous feedback supported).

---

## 4. Student Pilot Privacy Notice

Every participant receives the following statement:

> **ParisarLekhan Student Privacy Guarantee**  
> ParisarLekhan executes 100% inside your web browser using HTML5 memory. Your files, assignments, and documents are **never uploaded to any server or cloud database**. All testing is performed on your device. We ask that you test using either non-confidential sample files or your own personal study materials. We never collect or inspect your documents.

---

## 5. Triage Protocol & Success Criteria

### Defect Triage S.L.A.
- **P0 / P1 Defects**: Triaged and investigated within 24 hours.
- **P2 / P3 Suggestions**: Logged into `docs/beta/` feedback register for next iteration.

### Pilot Exit Criteria
1. At least 15 completed student feedback reports across tested tools.
2. Zero data loss, zero corrupted downloads, zero crashes.
3. Average ease-of-use rating `>= 4.2 / 5.0`.
4. Average output quality rating `>= 4.0 / 5.0` on supported tools.
