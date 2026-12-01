/**
 * @fileoverview Central tool registry for ParisarLekhan.
 * Truthful registry of all 24 tools across:
 * - PDF TOOLS (13 tools)
 * - CONVERT TO PDF (6 tools)
 * - CONVERT FROM PDF (5 tools)
 *
 * All planned tools are registered with truthful availability status.
 * Tools are marked 'available' only when their local browser-side engine is implemented and verified.
 * Pilot-excluded tools (e.g. Office to PDF without server uploads or AES-256 PDF encryption) are marked
 * 'in-development' with clear advisories.
 */

/**
 * @typedef {'available' | 'in-development' | 'unavailable'} ToolStatus
 */

/**
 * @typedef {'pdf-tools' | 'convert-to-pdf' | 'convert-from-pdf'} ToolCategory
 */

/**
 * @typedef {Object} ToolDefinition
 * @property {string} id - Unique stable identifier.
 * @property {string} slug - Route path parameter under /tools/[tool].
 * @property {string} name - Display title.
 * @property {string} description - Concise summary of what the tool accomplishes.
 * @property {ToolCategory} category - Primary group: 'pdf-tools' | 'convert-to-pdf' | 'convert-from-pdf'.
 * @property {string} route - Canonical route path.
 * @property {string[]} acceptedTypes - Human-readable accepted file types.
 * @property {string} outputFormat - Output file format / extension.
 * @property {ToolStatus} status - Implementation readiness status.
 * @property {string} processingCapability - Architecture summary (e.g. '100% Client-Side Web API').
 * @property {string} icon - Local SVG icon identifier.
 * @property {string} usageGuidance - Brief instructions for the user.
 */

/**
 * Complete registry of all 24 tools.
 * @type {ReadonlyArray<ToolDefinition>}
 */
export const TOOLS_REGISTRY = Object.freeze([
  // ==========================================
  // 1. PDF TOOLS (13 tools)
  // ==========================================
  {
    id: 'merge-pdf',
    slug: 'merge-pdf',
    name: 'Merge PDF',
    description: 'Combine multiple PDF documents into a single organized file in any desired sequence.',
    category: 'pdf-tools',
    route: '/tools/merge-pdf',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (pdf-lib)',
    icon: 'merge',
    usageGuidance: 'Select two or more PDF files, arrange them in your preferred order, and merge them locally.',
  },
  {
    id: 'split-pdf',
    slug: 'split-pdf',
    name: 'Split PDF',
    description: 'Extract specific page ranges or split a multi-page document into independent PDF files.',
    category: 'pdf-tools',
    route: '/tools/split-pdf',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (pdf-lib)',
    icon: 'split',
    usageGuidance: 'Specify page numbers or ranges (e.g. 1-3, 5) to export individual sections.',
  },
  {
    id: 'organize-pdf',
    slug: 'organize-pdf',
    name: 'Organize PDF',
    description: 'Visually sort, reorder, and remove unnecessary pages from your PDF document.',
    category: 'pdf-tools',
    route: '/tools/organize-pdf',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (pdf-lib & pdf.js)',
    icon: 'organize',
    usageGuidance: 'View page thumbnails to drag, resequence, or delete pages before saving.',
  },
  {
    id: 'rotate-pdf',
    slug: 'rotate-pdf',
    name: 'Rotate PDF',
    description: 'Rotate all or selected pages by 90, 180, or 270 degrees clockwise or counterclockwise.',
    category: 'pdf-tools',
    route: '/tools/rotate-pdf',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (pdf-lib)',
    icon: 'rotate',
    usageGuidance: 'Correct orientation issues for scanned pages or upside-down documents.',
  },
  {
    id: 'compress-pdf',
    slug: 'compress-pdf',
    name: 'Compress PDF',
    description: 'Reduce PDF file size while checking before-and-after sizes honestly.',
    category: 'pdf-tools',
    route: '/tools/compress-pdf',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (pdf-lib)',
    icon: 'compress',
    usageGuidance: 'Optimizes document streams. Output size is strictly verified before download.',
  },
  {
    id: 'resize-pdf',
    slug: 'resize-pdf',
    name: 'Resize PDF',
    description: 'Rescale PDF page dimensions to standard sizes like A4 or US Letter.',
    category: 'pdf-tools',
    route: '/tools/resize-pdf',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (pdf-lib)',
    icon: 'resize',
    usageGuidance: 'Choose standard dimensions or custom scale factors to standardize your pages.',
  },
  {
    id: 'crop-pdf',
    slug: 'crop-pdf',
    name: 'Crop PDF',
    description: 'Trim margins and adjust visual crop boxes on selected or all pages.',
    category: 'pdf-tools',
    route: '/tools/crop-pdf',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (pdf-lib CropBox)',
    icon: 'resize',
    usageGuidance: 'Drag crop handles on the interactive preview to adjust visible page boundaries.',
  },
  {
    id: 'edit-pdf',
    slug: 'edit-pdf',
    name: 'Edit PDF',
    description: 'Add annotations, drawings, callouts, and permanent redaction boxes.',
    category: 'pdf-tools',
    route: '/tools/edit-pdf',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (Canvas & pdf-lib)',
    icon: 'overlay',
    usageGuidance: 'Annotate or blackout sensitive sections directly on the document canvas.',
  },
  {
    id: 'add-page-numbers',
    slug: 'add-page-numbers',
    name: 'Add Page Numbers',
    description: 'Insert sequential page numbers with custom positioning, offsets, and formats.',
    category: 'pdf-tools',
    route: '/tools/add-page-numbers',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (pdf-lib vector text)',
    icon: 'page-numbers',
    usageGuidance: 'Choose placement, starting number, and prefix or suffix formatting.',
  },
  {
    id: 'add-watermark',
    slug: 'add-watermark',
    name: 'Add Watermark',
    description: 'Stamp custom diagonal text or confidentiality notices across document pages.',
    category: 'pdf-tools',
    route: '/tools/add-watermark',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (pdf-lib)',
    icon: 'watermark',
    usageGuidance: 'Configure watermark text, rotation angle, opacity, and target pages.',
  },
  {
    id: 'protect-pdf',
    slug: 'protect-pdf',
    name: 'Protect PDF',
    description: 'Standard-compliant client-side PDF encryption with user password protection.',
    category: 'pdf-tools',
    route: '/tools/protect-pdf',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PDF',
    status: 'in-development',
    processingCapability: 'Under development (Requires verified AES-256 without cloud upload)',
    icon: 'shield',
    usageGuidance: 'This tool is under development and is not available in the pilot.',
  },
  {
    id: 'extract-pages',
    slug: 'extract-pages',
    name: 'Extract Pages',
    description: 'Select and export individual pages into a separate standalone PDF document.',
    category: 'pdf-tools',
    route: '/tools/extract-pages',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (pdf-lib)',
    icon: 'split',
    usageGuidance: 'Choose specific page numbers or ranges to extract into a new document.',
  },
  {
    id: 'remove-pages',
    slug: 'remove-pages',
    name: 'Remove Pages',
    description: 'Delete unwanted or blank pages from your PDF file cleanly and locally.',
    category: 'pdf-tools',
    route: '/tools/remove-pages',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (pdf-lib)',
    icon: 'organize',
    usageGuidance: 'Select pages to delete and save a clean PDF without the removed pages.',
  },

  // ==========================================
  // 2. CONVERT TO PDF (6 tools)
  // ==========================================
  {
    id: 'jpg-to-pdf',
    slug: 'jpg-to-pdf',
    name: 'JPG to PDF',
    description: 'Convert JPG, JPEG, and PNG images into a clean, standardized PDF file.',
    category: 'convert-to-pdf',
    route: '/tools/jpg-to-pdf',
    acceptedTypes: ['.jpg', '.jpeg', '.png', '.webp'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (Canvas & pdf-lib)',
    icon: 'image-to-pdf',
    usageGuidance: 'Select JPG photos, adjust page margins and orientation, and generate your PDF.',
  },
  {
    id: 'word-to-pdf',
    slug: 'word-to-pdf',
    name: 'Word to PDF',
    description: 'Convert Microsoft Word (.docx) documents into standard PDF files.',
    category: 'convert-to-pdf',
    route: '/tools/word-to-pdf',
    acceptedTypes: ['.docx', '.doc'],
    outputFormat: 'PDF',
    status: 'in-development',
    processingCapability: 'Under development (Requires browser-safe Word layout engine)',
    icon: 'convert',
    usageGuidance: 'This tool is under development. For now, export your document to PDF using the Save As or Export option in your desktop Office application.',
  },
  {
    id: 'powerpoint-to-pdf',
    slug: 'powerpoint-to-pdf',
    name: 'PowerPoint to PDF',
    description: 'Convert Microsoft PowerPoint (.pptx) presentation slides into PDF pages.',
    category: 'convert-to-pdf',
    route: '/tools/powerpoint-to-pdf',
    acceptedTypes: ['.pptx', '.ppt'],
    outputFormat: 'PDF',
    status: 'in-development',
    processingCapability: 'Under development (Requires browser-safe presentation layout engine)',
    icon: 'convert',
    usageGuidance: 'This tool is under development. For now, export your document to PDF using the Save As or Export option in your desktop Office application.',
  },
  {
    id: 'excel-to-pdf',
    slug: 'excel-to-pdf',
    name: 'Excel to PDF',
    description: 'Convert Microsoft Excel (.xlsx) spreadsheets into printable PDF documents.',
    category: 'convert-to-pdf',
    route: '/tools/excel-to-pdf',
    acceptedTypes: ['.xlsx', '.xls'],
    outputFormat: 'PDF',
    status: 'in-development',
    processingCapability: 'Under development (Requires browser-safe spreadsheet layout engine)',
    icon: 'convert',
    usageGuidance: 'This tool is under development. For now, export your document to PDF using the Save As or Export option in your desktop Office application.',
  },
  {
    id: 'html-to-pdf',
    slug: 'html-to-pdf',
    name: 'HTML to PDF',
    description: 'Convert HTML files or direct code into a formatted PDF document with print CSS.',
    category: 'convert-to-pdf',
    route: '/tools/html-to-pdf',
    acceptedTypes: ['.html', '.htm'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (Sandboxed iframe & vector compilation)',
    icon: 'image-to-pdf',
    usageGuidance: 'Select an HTML file or paste code directly to render and export as PDF.',
  },
  {
    id: 'scan-to-pdf',
    slug: 'scan-to-pdf',
    name: 'Scan to PDF',
    description: 'Capture documents using your camera and compile into high-contrast PDF pages.',
    category: 'convert-to-pdf',
    route: '/tools/scan-to-pdf',
    acceptedTypes: ['Camera Stream', '.jpg', '.png'],
    outputFormat: 'PDF',
    status: 'available',
    processingCapability: '100% Client-Side (MediaDevices & Canvas)',
    icon: 'image-to-pdf',
    usageGuidance: 'Snap photos of assignment pages, apply document filters, and compile to PDF.',
  },

  // ==========================================
  // 3. CONVERT FROM PDF (5 tools)
  // ==========================================
  {
    id: 'pdf-to-jpg',
    slug: 'pdf-to-jpg',
    name: 'PDF to JPG',
    description: 'Extract PDF pages as compressed, high-quality JPG image files or ZIP archive.',
    category: 'convert-from-pdf',
    route: '/tools/pdf-to-jpg',
    acceptedTypes: ['.pdf'],
    outputFormat: 'JPG / ZIP',
    status: 'available',
    processingCapability: '100% Client-Side (pdf.js & Canvas)',
    icon: 'pdf-to-image',
    usageGuidance: 'Extract pages as JPG images with custom resolution and compression quality.',
  },
  {
    id: 'pdf-to-png',
    slug: 'pdf-to-png',
    name: 'PDF to PNG',
    description: 'Extract PDF pages as lossless, crisp PNG image files or ZIP archive.',
    category: 'convert-from-pdf',
    route: '/tools/pdf-to-png',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PNG / ZIP',
    status: 'available',
    processingCapability: '100% Client-Side (pdf.js & Canvas)',
    icon: 'pdf-to-image',
    usageGuidance: 'Extract pages as crisp PNG images preserving sharp text and transparent backgrounds.',
  },
  {
    id: 'pdf-to-word',
    slug: 'pdf-to-word',
    name: 'PDF to Word',
    description: 'Convert PDF documents into editable Microsoft Word (.docx) files preserving headings and paragraphs.',
    category: 'convert-from-pdf',
    route: '/tools/pdf-to-word',
    acceptedTypes: ['.pdf'],
    outputFormat: 'DOCX',
    status: 'available',
    processingCapability: '100% Client-Side (pdf.js layout analysis & OpenXML)',
    icon: 'convert',
    usageGuidance: 'Extract digital text, headings, and lists into an editable DOCX document without server uploads.',
  },
  {
    id: 'pdf-to-powerpoint',
    slug: 'pdf-to-powerpoint',
    name: 'PDF to PowerPoint',
    description: 'Convert PDF pages into editable PowerPoint (.pptx) presentation slides.',
    category: 'convert-from-pdf',
    route: '/tools/pdf-to-powerpoint',
    acceptedTypes: ['.pdf'],
    outputFormat: 'PPTX',
    status: 'available',
    processingCapability: '100% Client-Side (pdf.js layout analysis & OpenXML)',
    icon: 'convert',
    usageGuidance: 'Reconstruct slides with editable title and content text frames without screenshot hacks.',
  },
  {
    id: 'pdf-to-excel',
    slug: 'pdf-to-excel',
    name: 'PDF to Excel',
    description: 'Extract tables, rows, and numeric values from PDF documents into Excel (.xlsx) spreadsheets.',
    category: 'convert-from-pdf',
    route: '/tools/pdf-to-excel',
    acceptedTypes: ['.pdf'],
    outputFormat: 'XLSX',
    status: 'available',
    processingCapability: '100% Client-Side (pdf.js table heuristics & OpenXML)',
    icon: 'convert',
    usageGuidance: 'Extract tabular data and numeric cells into structured Excel worksheets with data inspection.',
  },
]);

/**
 * Retrieve a tool definition by slug.
 * @param {string} slug
 * @returns {ToolDefinition | undefined}
 */
export function getToolBySlug(slug) {
  return TOOLS_REGISTRY.find((tool) => tool.slug === slug);
}

/**
 * Category metadata for directory filtering.
 */
export const TOOL_CATEGORIES = Object.freeze([
  { id: 'all', label: 'All Tools' },
  { id: 'pdf-tools', label: 'PDF Tools' },
  { id: 'convert-to-pdf', label: 'Convert to PDF' },
  { id: 'convert-from-pdf', label: 'Convert from PDF' },
]);
