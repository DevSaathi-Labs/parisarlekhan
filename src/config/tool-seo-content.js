/**
 * @fileoverview Server-only SEO metadata and below-the-fold educational content
 * for each of the 20 live tools. Never imported by client components.
 */

export const TOOL_SEO_CONTENT = Object.freeze({
  'merge-pdf': {
    metaTitle: 'Merge PDF Online – Combine PDFs Free',
    metaDescription:
      'Combine multiple PDF files into one in your browser. Reorder files, no upload, no sign-up. Your documents never leave your device.',
    intro:
      'Combine two or more PDF documents into a single, neatly ordered file without sending anything to a remote server. Merge PDF runs directly inside your browser using a dedicated Web Worker, so sensitive contracts, lecture notes, and scanned forms stay on your device from start to finish. It is free to use with no sign-up required, preserves vector text and bookmarks where supported, and works across desktop and mobile browsers.',
    steps: [
      'Select or drag and drop two or more PDF files into the upload area (up to 25 files).',
      'Use the Move Up or Move Down controls to arrange the documents in the exact order you want.',
      'Click Merge PDFs to combine the files locally inside your browser.',
      'Click Download to save the merged PDF document to your device.',
    ],
    whyUse: [
      'Zero uploads: PDF bytes stay in local browser memory and are never transmitted over the network.',
      'No account needed: open the page and combine files immediately on desktop or mobile.',
      'Sharp vector quality: preserves original page dimensions and selectable text across mixed orientations.',
    ],
    limitsNote:
      'Supports up to 25 PDF files per merge (maximum 150 MB per file). Password-protected PDFs must be unlocked before merging.',
  },

  'split-pdf': {
    metaTitle: 'Split PDF by Pages – Free & Private',
    metaDescription:
      'Split a PDF into separate files or extract page ranges right in your browser. Nothing is uploaded.',
    intro:
      'Separate a multi-page PDF into smaller documents or pull out only the pages you need without uploading your file anywhere. Split PDF inspects page thumbnails locally in your browser, lets you pick individual pages or comma-separated ranges, and builds the output file on your device. It is free, requires no registration, and keeps private statements, assignments, and reports strictly on your own machine.',
    steps: [
      'Drop or choose a PDF document to load its page thumbnails locally.',
      'Choose Extract Pages or Remove Pages mode, then click thumbnails or type a range such as 1-3, 5.',
      'Click the primary action button to build the new PDF in your browser worker.',
      'Download the resulting PDF directly to your device.',
    ],
    whyUse: [
      'Complete privacy: your source PDF is read once in local memory and never leaves your device.',
      'Visual preview: thumbnail grid makes it easy to verify page numbers before splitting.',
      'Selective export: copies only requested pages so large documents export fast without desktop software.',
    ],
    limitsNote:
      'Maximum 150 MB per PDF. At least one page must remain in the exported document.',
  },

  'organize-pdf': {
    metaTitle: 'Organize PDF Pages – Reorder & Delete Free',
    metaDescription:
      'Reorder, rotate, or delete PDF pages visually in your browser. Free, no sign-up, and zero file uploads.',
    intro:
      'Rearrange pages, fix orientation, or drop unwanted sheets from any PDF right inside your browser. Organize PDF renders lightweight page thumbnails locally so you can reorder pages in sequence, rotate individual pages, or remove blank sheets before saving a clean document. Because all processing happens on your device with no sign-up, your drafts and personal records remain completely private.',
    steps: [
      'Upload a PDF file from your computer or phone to view all page thumbnails.',
      'Move pages forward or backward, rotate individual pages, or delete pages you do not need.',
      'Click Save Document to assemble the updated page order in a background worker.',
      'Download your reorganized PDF immediately.',
    ],
    whyUse: [
      '100% browser-based: files stay on your device with zero server uploads.',
      'Single-pass editing: combine reordering, deletion, and per-page rotation in one step.',
      'Works everywhere: runs on laptops, tablets, and phones without installing PDF editors.',
    ],
    limitsNote:
      'Supports PDFs up to 150 MB. At least one page must be kept before saving.',
  },

  'extract-pages': {
    metaTitle: 'Extract PDF Pages Online – Private & Free',
    metaDescription:
      'Extract specific pages or ranges from a PDF into a new document in your browser. Free, no sign-up, zero uploads.',
    intro:
      'Pull out a single chapter, invoice, or signature page from a larger PDF into its own clean file without uploading anything online. Extract Pages runs locally in your browser, displaying page thumbnails so you can select exact pages or type ranges and export a standalone PDF in seconds. No account or installation is required, and your original document stays untouched on your device.',
    steps: [
      'Choose a PDF file to preview its pages locally.',
      'Click the pages you want to keep or type page ranges like 2-5, 9 in the range box.',
      'Click Extract Selected Pages to generate the new PDF in a local Web Worker.',
      'Download the extracted PDF to your device.',
    ],
    whyUse: [
      'Private by design: no file bytes ever leave your browser.',
      'Fast range copy: extracts only selected pages without processing the rest.',
      'Zero install: works on any modern desktop or mobile browser.',
    ],
    limitsNote:
      'Maximum file size is 150 MB. Encrypted PDFs require decryption before extraction.',
  },

  'remove-pages': {
    metaTitle: 'Remove PDF Pages Online – Delete Pages Free',
    metaDescription:
      'Delete unwanted or blank pages from a PDF directly in your browser. Free, no sign-up, and no server uploads.',
    intro:
      'Strip out cover sheets, blank scans, or sensitive appendices from a PDF without sending your document to an external server. Remove Pages loads your file locally in browser memory, lets you mark unwanted pages for deletion, and writes a clean PDF containing only the pages you want to keep. It is free, works without registration, and runs across desktop and mobile devices.',
    steps: [
      'Select or drop the PDF file you want to trim.',
      'Delete unwanted pages from the visual page list while keeping at least one page.',
      'Click Save Document to build the trimmed PDF locally.',
      'Download the updated PDF file.',
    ],
    whyUse: [
      'Zero server uploads: confidential documents stay strictly on your device.',
      'Clean extraction: copy-kept-pages engine preserves original layout and text clarity.',
      'No sign-up needed: remove pages immediately with no software download.',
    ],
    limitsNote:
      'Supports PDFs up to 150 MB. You must retain at least one page in the output.',
  },

  'rotate-pdf': {
    metaTitle: 'Rotate PDF Pages Online – Free & Private',
    metaDescription:
      'Rotate all or selected PDF pages by 90, 180 or 270 degrees in your browser. No upload, no sign-up.',
    intro:
      'Fix sideways or upside-down scans in seconds without uploading your documents anywhere. Rotate PDF lets you turn all pages or only selected pages by 90, 180, or 270 degrees right inside your browser. It updates page rotation dictionaries in place inside a local Web Worker, keeping text crisp and files private on your device with no sign-up or installation.',
    steps: [
      'Drop or choose a PDF file to inspect its page orientation.',
      'Choose 90°, 180°, or 270° rotation and apply to all pages, custom ranges, or individual thumbnails.',
      'Click Rotate PDF to update page orientations locally.',
      'Download the properly oriented PDF.',
    ],
    whyUse: [
      'Lossless rotation: in-place dictionary updates keep vector text and images crisp.',
      '100% private: zero files leave your browser.',
      'Cross-device: rotate pages instantly on desktop or mobile without desktop apps.',
    ],
    limitsNote:
      'Supports PDFs up to 150 MB. Encrypted PDFs must be unlocked first.',
  },

  'crop-pdf': {
    metaTitle: 'Crop PDF Pages Online – Trim Margins Free',
    metaDescription:
      'Crop white margins or select a custom area on PDF pages in your browser. Free, private, zero uploads.',
    intro:
      'Trim excess white margins or isolate a specific region on PDF pages directly inside your browser. Crop PDF lets you preview a page, adjust the crop box visually or by exact dimensions, and apply the new CropBox to all pages or just the current page. Everything executes locally on your device with no uploads and no sign-up.',
    steps: [
      'Select a PDF file to load the interactive page crop canvas.',
      'Drag the crop frame or enter exact X, Y, Width, and Height values.',
      'Choose whether to apply the crop to all pages or only the current page.',
      'Click Crop and export, then download the cropped PDF.',
    ],
    whyUse: [
      'Zero uploads: architectural drawings, receipts, and forms stay on your device.',
      'Precise margins: interactive visual crop box plus numeric controls.',
      'No install needed: works in any modern desktop or mobile browser.',
    ],
    limitsNote:
      'Per the PDF specification, CropBox visually hides outer margins in PDF viewers; underlying binary objects outside the crop box are not permanently erased. Use Edit PDF redactions for permanent removal.',
  },

  'resize-pdf': {
    metaTitle: 'Resize PDF Pages – A4, Letter & Custom Free',
    metaDescription:
      'Change PDF page size to A4, US Letter, or custom dimensions in your browser. Private, free, no uploads.',
    intro:
      'Standardize mixed-size documents to A4, US Letter, Legal, or A3 dimensions without uploading files to an online service. Resize PDF runs locally in your browser worker, scaling or fitting content cleanly into your target page size and orientation while preserving selectable vector text. It is free, needs no sign-up, and works across desktop and mobile devices.',
    steps: [
      'Upload a PDF file to inspect its current page count and dimensions.',
      'Pick a target preset (A4, Letter, Legal, A3), orientation, and fit mode (Contain or Fill).',
      'Click Resize PDF to update all pages in a local Web Worker.',
      'Download the standardized PDF document.',
    ],
    whyUse: [
      'Sharp vector text: keeps pages crisp instead of rasterizing into blurry images.',
      'Complete privacy: files never leave your browser.',
      'Print-ready sizing: standardizes mixed-size attachments for portals or printing.',
    ],
    limitsNote:
      'Supports PDFs up to 150 MB. Fill mode may crop edges if the target aspect ratio differs from the original page.',
  },

  'compress-pdf': {
    metaTitle: 'Compress PDF Online – Reduce Size, No Upload',
    metaDescription:
      'Make PDF files smaller and see the before-and-after size. Runs in your browser, so your files stay on your device.',
    intro:
      'Shrink oversized PDFs for email, portal uploads, and coursework submissions without handing your files to a third-party server. Compress PDF inspects embedded images and PDF structure inside a local Web Worker, recompresses oversized raster images to your chosen quality preset, and reports honest before-and-after file sizes. If a file is already optimal, it tells you rather than inflating the result.',
    steps: [
      'Select or drop a PDF file up to 150 MB.',
      'Choose a compression preset: Low, Recommended, or Extreme.',
      'Click Compress PDF to optimize images and structure locally in your browser.',
      'Review the exact before/after size savings and download the compressed PDF.',
    ],
    whyUse: [
      'Honest savings report: shows exact byte reduction and skips replacement if a file is already optimal.',
      'Selectable text kept: optimizes oversized raster images and structure streams without flattening text.',
      'Zero uploads: contracts, IDs, and scanned assignments stay on your device.',
    ],
    limitsNote:
      'Supports PDFs up to 150 MB. Pure text-only PDFs that are already compact may see under 3% reduction, in which case the original file is returned.',
  },

  'add-page-numbers': {
    metaTitle: 'Add Page Numbers to PDF – Free, No Upload',
    metaDescription:
      'Insert custom page numbers on all or selected PDF pages in your browser. Free, no sign-up, zero uploads.',
    intro:
      'Number reports, theses, and legal packets cleanly without installing desktop software or uploading files online. Add Page Numbers embeds a single lightweight font once per document inside a local Web Worker and stamps consistent numbering in your chosen corner, format, and starting number. It is free, requires no account, and keeps your documents private on your device.',
    steps: [
      'Drop or select a PDF document.',
      'Choose position (top or bottom, left, center, or right), numbering format, and starting number.',
      'Optionally exclude cover pages or enter a custom page range.',
      'Click Add Page Numbers and download the numbered PDF.',
    ],
    whyUse: [
      'Compact output: embeds fonts once per document for fast processing and lean files.',
      'Flexible numbering: supports 1, Page 1, and Page 1 of N with optional prefix or suffix.',
      'Zero uploads: runs locally on desktop and mobile with no account.',
    ],
    limitsNote:
      'Maximum file size is 150 MB. Uses standard Helvetica vector text for universal PDF viewer compatibility.',
  },

  'add-watermark': {
    metaTitle: 'Add Watermark to PDF – Text Stamp, No Upload',
    metaDescription:
      'Stamp custom text or image watermarks across your PDF pages in the browser. Private: files never leave your device.',
    intro:
      'Protect drafts and mark confidential documents with custom text or image watermarks directly in your browser. Add Watermark lets you configure watermark text or upload a PNG/JPEG stamp, set opacity, rotation angle, position, and target pages, and apply it in one pass inside a local Web Worker. Your documents never leave your device, and no sign-up is required.',
    steps: [
      'Select a source PDF file.',
      'Choose a Text or Image watermark and customize text, color, opacity, angle, and position.',
      'Select all pages or specific page ranges.',
      'Click Add Watermark and download the stamped PDF.',
    ],
    whyUse: [
      '100% client-side: confidential drafts are never sent to external servers.',
      'Precise styling: control opacity, diagonal rotation, color, and page ranges.',
      'No account needed: free on desktop and mobile browsers.',
    ],
    limitsNote:
      'Supports PDFs up to 150 MB and PNG/JPEG watermark images. Text watermarks are rendered as vector text.',
  },

  'edit-pdf': {
    metaTitle: 'Edit PDF Online – Annotate & Redact, No Upload',
    metaDescription:
      'Add text, images, and permanent redactions to PDF pages in your browser. Free, no sign-up, zero uploads.',
    intro:
      'Add text notes, place images, or permanently redact sensitive details from a PDF right in your browser. Edit PDF uses a layered, virtualized canvas so you can position annotations smoothly across multi-page documents and apply all edits in a single worker pass on save. Permanent redactions strip or flatten covered content so redacted text cannot be copied out.',
    steps: [
      'Open a PDF file to view the layered page editor.',
      'Use + Add Text, + Add Image, or + Add Redaction and click on a page to position each item.',
      'Adjust font size, color, opacity, rotation, or redaction box dimensions as needed.',
      'Click Apply & Save to generate and download the edited PDF.',
    ],
    whyUse: [
      'True permanent redaction: covered text is flattened or stripped and cannot be copy-pasted.',
      'Smooth multi-page canvas: separate annotation layer and virtualized rendering keep editing responsive.',
      'Zero uploads: sensitive documents stay strictly on your device.',
    ],
    limitsNote:
      'Supports PDFs up to 150 MB. Pages containing permanent redactions are flattened to prevent any underlying text extraction.',
  },

  'pdf-to-jpg': {
    metaTitle: 'PDF to JPG – Convert PDF Pages to Images',
    metaDescription:
      'Export PDF pages as JPG images or a ZIP, right in your browser. No upload, no sign-up.',
    intro:
      'Turn any PDF document into crisp JPG images directly in your browser without uploading files to a cloud converter. PDF to JPG renders pages in parallel across local Web Workers at your chosen resolution (1x, 2x, or 3x) and streams multi-page exports into a fast, store-only ZIP archive. Single-page PDFs download directly as a standalone JPG file.',
    steps: [
      'Select or drop a PDF file to begin.',
      'Choose your preferred render scale (1x, 2x / 150 DPI default, or 3x).',
      'Click Convert to JPG to render pages locally across worker threads.',
      'Download the JPG image (for 1 page) or the streamed ZIP archive (for multiple pages).',
    ],
    whyUse: [
      'Fast local export: renders multi-page PDFs smoothly in parallel inside your browser.',
      'Clean single-page output: downloads JPG directly without unnecessary ZIP wrapping.',
      'Zero uploads: private slides, IDs, and receipts stay on your device.',
    ],
    limitsNote:
      'Supports PDFs up to 150 MB. Canvas dimensions are capped at 16 MP per page to prevent mobile browser crashes.',
  },

  'pdf-to-png': {
    metaTitle: 'PDF to PNG – Lossless Page Images, No Upload',
    metaDescription:
      'Convert PDF pages to lossless PNG images or a ZIP archive directly in your browser. Free, no sign-up, zero uploads.',
    intro:
      'Export PDF pages as lossless PNG images for sharp diagrams, UI mockups, and text graphics without uploading your document. PDF to PNG renders each page inside parallel browser workers with crisp anti-aliased edges and packages multi-page outputs into a streaming ZIP file. Single-page PDFs download directly as a PNG file with no sign-up required.',
    steps: [
      'Choose or drag a PDF file into the workspace.',
      'Select PNG output quality scale (1x, 2x, or 3x).',
      'Click Convert to PNG to render pages locally.',
      'Download the PNG file or multi-page ZIP archive.',
    ],
    whyUse: [
      'Lossless clarity: PNG encoding preserves sharp text, charts, and line art with no JPEG artifacts.',
      'Direct single-page save: downloads straight as PNG when only one page is exported.',
      'Zero uploads: your files remain strictly inside your browser.',
    ],
    limitsNote:
      'Supports PDFs up to 150 MB. Per-page canvas size is capped at 16 MP for mobile stability.',
  },

  'jpg-to-pdf': {
    metaTitle: 'JPG to PDF Converter – Images to PDF, No Upload',
    metaDescription:
      'Turn JPG, JPEG and PNG images into one PDF in your browser. Fast, private, nothing uploaded.',
    intro:
      'Combine photos, scanned receipts, and PNG graphics into a single PDF document right inside your browser. JPG to PDF decodes images in parallel, embeds JPEGs directly without unnecessary re-encoding, and lets you reorder pages or pick A4, Letter, or Fit-to-Image sizing. Everything stays on your device with zero uploads and no sign-up.',
    steps: [
      'Select or drag JPG, JPEG, PNG, or WebP images into the workspace.',
      'Reorder images and choose page size (A4, Letter, or Fit), orientation, and fit mode.',
      'Click Generate PDF to assemble your document in a local worker.',
      'Download the finished PDF file.',
    ],
    whyUse: [
      'No quality loss: embeds JPEGs directly without unnecessary re-encoding.',
      'Flexible layouts: supports JPG, PNG, and WebP with custom page sizes and margins.',
      '100% private: personal photos and IDs never leave your device.',
    ],
    limitsNote:
      'Images wider or taller than 4000 px are automatically downscaled to keep PDF memory usage safe on mobile devices.',
  },

  'scan-to-pdf': {
    metaTitle: 'Scan to PDF – Camera & Document Scan, No Upload',
    metaDescription:
      'Capture document photos or import scans, enhance contrast, and save a clean PDF in your browser. Zero uploads.',
    intro:
      'Turn document photos or camera captures into clean, readable PDFs without sending sensitive paperwork to a cloud app. Scan to PDF runs edge and contrast enhancement inside a dedicated image worker, keeps the live camera preview responsive, and compresses frames efficiently before embedding into a multi-page PDF. Free, private, and works on phones and laptops.',
    steps: [
      'Import document images or start your device camera to capture pages.',
      'Preview and apply contrast/greyscale enhancement processed in a background worker.',
      'Reorder or remove captured pages as needed.',
      'Click Save PDF to generate and download your scanned PDF locally.',
    ],
    whyUse: [
      'Smooth capture UI: image enhancement runs off the main thread without freezing your camera.',
      'Zero server uploads: IDs, bills, and handwritten notes stay on your device.',
      'Compact PDFs: outputs crisp, portal-ready scans ideal for email or submission.',
    ],
    limitsNote:
      'Camera capture requires browser camera permission on HTTPS/localhost; image file import works in any browser without camera permissions.',
  },

  'pdf-to-word': {
    metaTitle: 'PDF to Word Converter – Editable DOCX, No Upload',
    metaDescription:
      'Convert PDF to an editable Word document in your browser. Headings, lists and basic tables are kept. Private, no upload.',
    intro:
      'Turn digital PDFs into editable Microsoft Word (.docx) files directly in your browser without uploading private documents. PDF to Word analyzes text layout, headings, bullet lists, and tables inside a Web Worker and builds a clean OpenXML DOCX package locally. For scanned PDFs with no text layer, an optional client-side OCR engine can be loaded on demand.',
    steps: [
      'Select or drop a PDF document to analyze its text streams locally.',
      'If the PDF is scanned, choose an OCR language and run 200 DPI OCR to extract text.',
      'Choose Fast or Best layout mode.',
      'Click Convert to Word (.docx) to generate and download your editable DOCX file.',
    ],
    whyUse: [
      'Editable OpenXML output: builds genuine DOCX headings, paragraphs, lists, and tables locally.',
      'Built-in OCR option: lazy-loads 200 DPI OCR on demand for scanned PDFs.',
      'Zero uploads: resumes, contracts, and research drafts stay private.',
    ],
    limitsNote:
      'Two-column pages are automatically ordered column by column. Highly complex magazine or multi-figure layouts may still benefit from a quick touch-up in Word.',
  },

  'pdf-to-powerpoint': {
    metaTitle: 'PDF to PowerPoint – Editable PPTX, No Upload',
    metaDescription:
      'Convert PDF pages into editable PowerPoint (.pptx) slides in your browser. Fast or Best layout, zero uploads.',
    intro:
      'Transform PDF decks and handouts into PowerPoint (.pptx) presentations directly inside your browser. Choose Fast mode for native editable titles, bullet lists, and tables, or Best layout mode for aspect-ratio-accurate slide visuals with extracted text placed cleanly in speaker notes. Everything runs locally on your device with zero uploads.',
    steps: [
      'Select a PDF file to inspect its pages and text content locally.',
      'Choose Best layout (exact visual slides + speaker notes) or Fast (native editable text & tables).',
      'Click Convert to PowerPoint (.pptx) to generate the presentation locally.',
      'Download the PPTX file and open it in PowerPoint, LibreOffice Impress, or Google Slides.',
    ],
    whyUse: [
      'True aspect ratio: keeps each PDF’s native slide dimensions instead of stretching to 16:9.',
      'Two export modes: native editable shapes/tables (Fast) or visual slides with speaker notes (Best layout).',
      'Zero uploads: internal pitch decks and lecture slides stay private.',
    ],
    limitsNote:
      'Visual graphics inside Best layout slides are rendered images; use Fast mode when you need every heading, list, and table cell editable directly on the slide.',
  },

  'pdf-to-excel': {
    metaTitle: 'PDF to Excel Converter – Tables to XLSX, No Upload',
    metaDescription:
      'Extract tables from PDFs into an editable Excel (.xlsx) spreadsheet in your browser. Private, free, zero uploads.',
    intro:
      'Extract tabular data from PDF invoices, schedules, and reports into editable Excel (.xlsx) worksheets without uploading financial records. PDF to Excel detects shared column alignment locally and exports clean spreadsheet XML with auto-sized columns, bold headers, and preserved IDs and leading zeros. Free, private, and works on desktop and mobile.',
    steps: [
      'Select a PDF containing tables to inspect extracted rows and columns locally.',
      'If the PDF is scanned, run the optional OCR step to detect text.',
      'Click Convert to Excel (.xlsx) to generate your workbook locally.',
      'Download and open the XLSX file in Excel, LibreOffice Calc, or Google Sheets.',
    ],
    whyUse: [
      'Accurate cell types: keeps real numbers while preserving leading zeros and long ID codes as text.',
      'Clean formatting: auto-sizes column widths, bolds headers, and deduplicates sheet names.',
      'Zero uploads: bank statements and invoices never leave your device.',
    ],
    limitsNote:
      'Borderless or irregular multi-column layouts may require minor column cleanup in Excel.',
  },

  'html-to-pdf': {
    metaTitle: 'HTML to PDF Converter – Sanitized & No Upload',
    metaDescription:
      'Convert HTML code or .html files to a clean vector PDF in your browser. Isolated preview, print CSS, zero uploads.',
    intro:
      'Turn HTML snippets or local `.html` files into clean, selectable vector PDFs inside your browser without sending markup to any external rendering service. HTML to PDF strips unsafe scripts, renders a live sandboxed iframe preview with `@page` print CSS, waits for fonts and images to load, and lets you export via native browser print or direct worker-based PDF generation.',
    steps: [
      'Paste HTML markup or select an .html / .htm file from your device.',
      'Choose page size (A4 or US Letter), orientation, and print margins.',
      'Inspect the sanitized sandboxed live preview.',
      'Click Print / Save Vector PDF (Native) or Download Direct PDF.',
    ],
    whyUse: [
      'Isolated sandbox: strips scripts and unsafe handlers before rendering inside a strict iframe.',
      'Print-ready CSS: supports @page rules and waits for fonts and images before printing.',
      'Zero uploads: your HTML source stays strictly on your device.',
    ],
    limitsNote:
      'Direct PDF download renders structured text blocks cleanly in a worker; for complex CSS grids, use Print / Save Vector PDF (Native).',
  },
});
