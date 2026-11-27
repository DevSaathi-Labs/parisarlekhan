/**
 * @fileoverview Central tool registry for ParisarLekhan.
 * All planned tools must be registered here with truthful availability status.
 * Tools are marked 'in-development' or 'unavailable' until their browser-side engines
 * are implemented, tested, and validated.
 */

/**
 * @typedef {'available' | 'in-development' | 'unavailable'} ToolStatus
 */

/**
 * @typedef {Object} ToolDefinition
 * @property {string} id - Unique stable identifier.
 * @property {string} slug - Route path parameter under /tools/[tool].
 * @property {string} name - Display title.
 * @property {string} description - Concise summary of what the tool accomplishes.
 * @property {string} category - Grouping category ('organize', 'convert', 'optimize', 'edit', 'security').
 * @property {string[]} acceptedTypes - Human-readable accepted file types.
 * @property {ToolStatus} status - Implementation readiness status.
 * @property {string} icon - Local SVG icon identifier.
 * @property {string} usageGuidance - Brief instructions for the user.
 */

/**
 * Registry of all 12 planned tools.
 * @type {ReadonlyArray<ToolDefinition>}
 */
export const TOOLS_REGISTRY = Object.freeze([
  {
    id: 'merge-pdf',
    slug: 'merge-pdf',
    name: 'Merge PDF',
    description: 'Combine multiple PDF documents into a single organized file in any desired sequence.',
    category: 'organize',
    acceptedTypes: ['.pdf'],
    status: 'available',
    icon: 'merge',
    usageGuidance: 'Select two or more PDF files, arrange them in your preferred order, and merge them locally.',
  },
  {
    id: 'split-pdf',
    slug: 'split-pdf',
    name: 'Split PDF',
    description: 'Extract specific page ranges or split a multi-page document into independent PDF files.',
    category: 'organize',
    acceptedTypes: ['.pdf'],
    status: 'available',
    icon: 'split',
    usageGuidance: 'Specify page numbers or ranges (e.g. 1-3, 5) to export individual sections.',
  },
  {
    id: 'organize-pdf',
    slug: 'organize-pdf',
    name: 'Organize PDF',
    description: 'Visually sort, reorder, and remove unnecessary pages from your PDF document.',
    category: 'organize',
    acceptedTypes: ['.pdf'],
    status: 'available',
    icon: 'organize',
    usageGuidance: 'View page thumbnails to drag, resequence, or delete pages before saving.',
  },
  {
    id: 'rotate-pdf',
    slug: 'rotate-pdf',
    name: 'Rotate PDF',
    description: 'Rotate all or selected pages by 90, 180, or 270 degrees clockwise.',
    category: 'organize',
    acceptedTypes: ['.pdf'],
    status: 'available',
    icon: 'rotate',
    usageGuidance: 'Correct orientation issues for scanned pages or upside-down documents.',
  },
  {
    id: 'compress-pdf',
    slug: 'compress-pdf',
    name: 'Compress PDF',
    description: 'Reduce PDF file size while checking before-and-after sizes honestly.',
    category: 'optimize',
    acceptedTypes: ['.pdf'],
    status: 'available',
    icon: 'compress',
    usageGuidance: 'Optimizes document streams. Output size is strictly verified before download.',
  },
  {
    id: 'images-to-pdf',
    slug: 'images-to-pdf',
    name: 'Images to PDF',
    description: 'Convert JPG, PNG, and WebP images into a single cohesive PDF document.',
    category: 'convert',
    acceptedTypes: ['.jpg', '.jpeg', '.png', '.webp'],
    status: 'available',
    icon: 'image-to-pdf',
    usageGuidance: 'Upload one or more images, adjust page layout and margins, and generate a PDF.',
  },
  {
    id: 'pdf-to-images',
    slug: 'pdf-to-images',
    name: 'PDF to Images',
    description: 'Convert PDF pages into high-resolution PNG or JPEG images.',
    category: 'convert',
    acceptedTypes: ['.pdf'],
    status: 'available',
    icon: 'pdf-to-image',
    usageGuidance: 'Extract pages as crisp image files, downloaded individually or as a ZIP archive.',
  },
  {
    id: 'resize-pdf',
    slug: 'resize-pdf',
    name: 'Resize PDF',
    description: 'Adjust page canvas dimensions to standard sizes (A4, A3, Letter, Legal).',
    category: 'optimize',
    acceptedTypes: ['.pdf'],
    status: 'available',
    icon: 'resize',
    usageGuidance: 'Select target paper size and scaling behavior (fit, fill, or maintain aspect ratio).',
  },
  {
    id: 'add-overlay',
    slug: 'add-overlay',
    name: 'Add Text & Image Overlay',
    description: 'Place custom text labels or image overlays onto pages without altering underlying text.',
    category: 'edit',
    acceptedTypes: ['.pdf'],
    status: 'available',
    icon: 'overlay',
    usageGuidance: 'Position custom headers, stamps, or logos precisely across designated pages.',
  },
  {
    id: 'add-page-numbers',
    slug: 'add-page-numbers',
    name: 'Add Page Numbers',
    description: 'Insert sequential page numbering with customizable position, font size, and format.',
    category: 'edit',
    acceptedTypes: ['.pdf'],
    status: 'available',
    icon: 'page-numbers',
    usageGuidance: 'Choose placement (header/footer, left/center/right) and numbering style.',
  },
  {
    id: 'add-watermark',
    slug: 'add-watermark',
    name: 'Add Watermark',
    description: 'Apply semi-transparent text or logo watermarks diagonally or centered on pages.',
    category: 'edit',
    acceptedTypes: ['.pdf'],
    status: 'available',
    icon: 'watermark',
    usageGuidance: 'Define watermark text, opacity, angle, and repeat options for document protection.',
  },
  {
    id: 'protect-pdf',
    slug: 'protect-pdf',
    name: 'Protect PDF',
    description: 'Standard-compliant client-side PDF encryption with user password protection.',
    category: 'security',
    acceptedTypes: ['.pdf'],
    status: 'unavailable',
    icon: 'shield',
    usageGuidance: 'Currently unavailable pending an independently verified, browser-native AES-256 implementation.',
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
  { id: 'organize', label: 'Organize & Pages' },
  { id: 'convert', label: 'Convert' },
  { id: 'optimize', label: 'Optimize & Sizing' },
  { id: 'edit', label: 'Edit & Overlays' },
  { id: 'security', label: 'Security' },
]);
