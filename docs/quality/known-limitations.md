# ParisarLekhan — Known Technical Limitations & Operational Boundaries

**Documentation Date**: November 29, 2026  
**Audience**: Engineering Team, QA Reviewers, Student Pilot Participants  
**Core Principle**: Radical technical honesty. We clearly report what client-side execution can and cannot do. We never fake capabilities, invent mock progress bars, or disguise limitations.

---

## 1. Document Types Outside Client-Side Scope

The following file structures are intentionally outside the operational scope of browser-native execution:

1. **Adobe XML Forms Architecture (XFA Forms)**
   - Dynamic XFA forms contain XML datasets rendered by proprietary Adobe Acrobat display engines.
   - *Limitation*: While static field values can sometimes be read, dynamic reflowing XFA forms cannot be flattened or edited purely in browser JavaScript.
   - *User Guidance*: Use Adobe Acrobat Reader or print to standard static PDF before processing in ParisarLekhan.

2. **Password-Protected & Encrypted PDFs**
   - Documents with active user or owner passwords cannot be decrypted without the password key.
   - *Limitation*: ParisarLekhan detects encrypted documents immediately during intake and rejects them with an actionable message. We do not attempt brute-force password cracking in browser memory.
   - *User Guidance*: Enter the password in an authorized PDF viewer and "Print to PDF" or export an unlocked copy before importing.

3. **3D Interactive PDFs & Embedded PRC/U3D Data**
   - Specialized engineering PDFs containing 3D mesh representations (ISO 14739-1).
   - *Limitation*: Client PDF rendering extracts 2D vector and image fallbacks only; interactive 3D viewports are not simulated.

---

## 2. Scanned Documents & Optical Character Recognition (OCR)

### The Core Boundary
- Digital PDFs contain structured text streams (`BT ... ET` operators with character codes and font mapping tables).
- Scanned PDFs contain only raw raster image bitmaps (JPEG/JBIG2/CCITT Fax) with **zero character data**.

### ParisarLekhan's Policy on Scanned PDFs
1. **Never Fake Editability**: Many competitor sites create a `.docx` or `.pptx` containing full-page screenshots of each scanned page, giving the false illusion of conversion while the text remains completely uneditable. ParisarLekhan rejects this dishonest practice.
2. **Transparent Interception**:
   - In **PDF to Word**, **PDF to PowerPoint**, and **PDF to Excel**, documents with 0 digital text streams are flagged immediately.
   - The workspace informs the student:
     > *"This document contains only scanned raster images and no extractable digital text. Client-side OCR is currently required to extract text from scanned documents."*
3. **Student Workaround**:
   - For scanned handwritten assignments or textbook pages, students should use **Smart Assignment** or **Scan to PDF** to clean, enhance contrast, reorder, and compile pages into a clean submission PDF.

---

## 3. Office-to-PDF Conversion Boundary

### Why Word, PowerPoint, and Excel to PDF Are Currently Disabled
- **Word to PDF (`word-to-pdf`)**
- **PowerPoint to PDF (`powerpoint-to-pdf`)**
- **Excel to PDF (`excel-to-pdf`)**

#### Architectural Constraint
Converting arbitrary `.docx`, `.pptx`, or `.xlsx` files into standard-compliant, paginated PDFs with accurate line wrapping, font rendering, chart rendering, and multi-sheet page breaks requires a full layout engine (such as Microsoft Office or LibreOffice).

Executing this in the browser requires either:
1. **Uploading the student's files to a cloud server running LibreOffice** — which violates ParisarLekhan's zero-upload privacy guarantee.
2. **Bundling a 60–100 MB LibreOffice WebAssembly core** — which would severely compromise page load speeds and exhaust mobile browser memory.

#### Honest Advisory
ParisarLekhan marks these tools as **Unavailable** and provides clear guidance:
- Use Microsoft Word, Excel, or PowerPoint's native **"Save As PDF"** / **"Export to PDF"** menu options, or use desktop LibreOffice. This yields 100% typographic fidelity while keeping files private on the student's computer.

---

## 4. PDF Password Encryption (`protect-pdf`)

### Why AES-256 PDF Encryption Is Disabled
- Standard PDF password security requires **ISO 32000 Standard AES-256 encryption** with specific object stream encryption dictionaries and key derivation functions (Algorithm 3.8 / 3.9).
- There is currently no mature, verified, pure client-side JavaScript engine that implements this encryption standard reliably across all independent PDF viewers (like Adobe Reader, Apple Preview, and mobile PDF viewers).
- Many online tools fake encryption by setting viewer permission bits without true cipher encryption, leaving files vulnerable to instant extraction.
- **Our Policy**: ParisarLekhan does not ship pseudo-security. The tool displays an educational advisory on how to encrypt PDFs using verified desktop tools.

---

## 5. Browser Memory & Device Boundaries

1. **Recommended File Size Limit**: **50 MB**
   - Browser tabs operate under process memory limits (typically 1–2 GB of virtual heap).
   - Extremely large files (>100 MB or >500 pages) can trigger browser tab discarding on budget mobile devices.
2. **Mobile Canvas Constraints**:
   - iOS Safari limits individual HTML5 Canvas dimensions to 4096 x 4096 pixels.
   - When converting PDFs to high-DPI images, ParisarLekhan clamps resolution to 200 DPI on mobile screens to prevent canvas allocation crashes.
3. **Camera Access**:
   - `Scan to PDF` requires user permission and an HTTPS or localhost origin. A clean file upload fallback is provided when camera hardware is unavailable.

---

## 6. Formatting Nuances in PDF to Office Conversions

When converting digital text PDFs to Word (`.docx`), PowerPoint (`.pptx`), or Excel (`.xlsx`):
1. **Mathematical Equations**: Complex LaTeX or MathML equations encoded as drawn vector curves are extracted as visual text fragments rather than native Word OMML equation objects.
2. **Proprietary Fonts**: If a PDF uses specialized embedded fonts without system equivalents, Word and PowerPoint will substitute standard system fonts (Calibri/Arial).
3. **Multi-Column Brochures**: Complex magazine-style flowing columns may require manual tab adjustments in Word.
