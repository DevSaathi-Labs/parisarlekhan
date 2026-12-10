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
      'No installation or account needed: open the page and combine files immediately on Windows, macOS, Linux, iOS, or Android.',
      'Preserves original page dimensions and selectable vector text across mixed portrait and landscape inputs.',
    ],
    limitsNote:
      'Supports up to 25 PDF files per merge (maximum 50 MB per file). Password-protected PDFs must be unlocked before merging.',
    faqs: [
      {
        q: 'Is it safe to merge confidential PDFs here?',
        a: 'Yes. All PDF parsing and merging run locally inside your browser using WebAssembly and Web Workers. Your files are never uploaded to any server.',
      },
      {
        q: 'What is the maximum file size and file count?',
        a: 'You can combine up to 25 PDFs at a time, with each individual file up to 50 MB.',
      },
      {
        q: 'Does merging PDFs reduce text or image quality?',
        a: 'No. Pages are copied directly at their original resolution without re-compressing text or embedded images.',
      },
      {
        q: 'Can I merge PDFs on a phone or tablet?',
        a: 'Yes. Merge PDF works in modern mobile browsers on Android and iOS without installing an app.',
      },
    ],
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
      'Complete privacy: your source PDF is read once in local memory and never leaves your computer or phone.',
      'Visual thumbnail grid makes it easy to verify page numbers before splitting.',
      'Copies only the requested pages so large documents export quickly without installing desktop software.',
    ],
    limitsNote:
      'Maximum 50 MB per PDF. At least one page must remain in the exported document.',
    faqs: [
      {
        q: 'Are my PDF pages uploaded while generating thumbnails?',
        a: 'No. Thumbnails and page extraction both run locally in your browser using pdf.js and pdf-lib.',
      },
      {
        q: 'How do I specify non-consecutive pages?',
        a: 'Enter comma-separated numbers and ranges such as 1-3, 5, 8-10 or click individual page thumbnails.',
      },
      {
        q: 'Does splitting affect fonts or clickable links on kept pages?',
        a: 'Kept pages retain their original vector text, fonts, and layout quality.',
      },
      {
        q: 'Is there a sign-up or daily page limit?',
        a: 'No sign-up is required and there is no daily limit; the only limit is the 50 MB browser memory cap per file.',
      },
    ],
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
      'Combine page reordering, deletion, and per-page rotation in a single pass.',
      'Works on laptops, tablets, and smartphones without installing PDF editors.',
    ],
    limitsNote:
      'Supports PDFs up to 50 MB. At least one page must be kept before saving.',
    faqs: [
      {
        q: 'Does organizing pages re-encode my PDF?',
        a: 'No. Pages are copied in your chosen order with rotation metadata updated in place.',
      },
      {
        q: 'What if I accidentally delete a page?',
        a: 'Your original file is never modified; you can reset the workspace or re-select the file at any time.',
      },
      {
        q: 'Is Organize PDF free to use?',
        a: 'Yes, it is completely free with no account or watermark.',
      },
      {
        q: 'Can I use it on mobile Safari or Chrome?',
        a: 'Yes, all modern mobile and desktop browsers are supported.',
      },
    ],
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
      'Fast range-only copy avoids processing pages you did not select.',
      'Works on any modern desktop or mobile browser with zero installation.',
    ],
    limitsNote:
      'Maximum file size is 50 MB. Encrypted PDFs require decryption before extraction.',
    faqs: [
      {
        q: 'Will extracting pages alter my original PDF?',
        a: 'No. The tool reads your file as read-only and creates a brand-new PDF download.',
      },
      {
        q: 'Can I extract a single page?',
        a: 'Yes. Select one thumbnail or type a single page number such as 4.',
      },
      {
        q: 'Is text still selectable in the extracted PDF?',
        a: 'Yes. Vector text, fonts, and embedded images are preserved intact.',
      },
      {
        q: 'Are there file size or device restrictions?',
        a: 'Files up to 50 MB are supported on desktop and mobile browsers.',
      },
    ],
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
      'Fast copy-kept-pages engine preserves original layout and text clarity.',
      'No software download or sign-up required.',
    ],
    limitsNote:
      'Supports PDFs up to 50 MB. You must retain at least one page in the output.',
    faqs: [
      {
        q: 'Are deleted pages permanently gone from the downloaded PDF?',
        a: 'Yes. Only the remaining pages are copied into the newly generated PDF file.',
      },
      {
        q: 'Does this overwrite my original file?',
        a: 'No. Your original file remains untouched; a new file is downloaded.',
      },
      {
        q: 'Does removing pages lower image or text quality?',
        a: 'No. Retained pages are copied verbatim without recompression.',
      },
      {
        q: 'Can I remove pages on my phone?',
        a: 'Yes, it works directly in mobile Chrome, Safari, and Firefox.',
      },
    ],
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
      'In-place dictionary rotation keeps vector text and images at 100% original quality.',
      '100% private: zero files leave your browser.',
      'Works instantly on desktop and mobile without installing Acrobat or desktop apps.',
    ],
    limitsNote:
      'Supports PDFs up to 50 MB. Encrypted PDFs must be unlocked first.',
    faqs: [
      {
        q: 'Does rotating a PDF degrade scan or text quality?',
        a: 'No. Rotation updates the PDF page dictionary without re-rendering or compressing content.',
      },
      {
        q: 'Can I rotate only one or two pages instead of the whole document?',
        a: 'Yes. You can rotate individual pages or enter a custom page range.',
      },
      {
        q: 'Is the rotation permanent when I open the file in another viewer?',
        a: 'Yes. Standard PDF viewers respect the saved page rotation angle.',
      },
      {
        q: 'Do I need an account or app install?',
        a: 'No, Rotate PDF runs free in your browser with no sign-up.',
      },
    ],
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
      'Interactive visual crop box plus numeric controls for exact margins.',
      'Runs in any modern desktop or mobile browser with no software install.',
    ],
    limitsNote:
      'Per the PDF specification, CropBox visually hides outer margins in PDF viewers; underlying binary objects outside the crop box are not permanently erased. Use Edit PDF redactions for permanent removal.',
    faqs: [
      {
        q: 'Does cropping a PDF permanently delete content outside the crop box?',
        a: 'No. Cropping sets the PDF CropBox to hide outer margins visually. If you need permanent removal of sensitive text, use the Redact feature in Edit PDF.',
      },
      {
        q: 'Can I crop just one page differently?',
        a: 'Yes. Select Current Page Only to apply the crop box to the active page.',
      },
      {
        q: 'What is the file size limit?',
        a: 'Files up to 50 MB are supported.',
      },
      {
        q: 'Is my PDF sent to a server for previewing?',
        a: 'No. Page previews and cropping both run locally in your browser.',
      },
    ],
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
      'Keeps vector text sharp instead of rasterizing pages into blurry images.',
      'Complete privacy: files never leave your browser.',
      'Ideal for preparing mixed-size attachments for printing or submission.',
    ],
    limitsNote:
      'Supports PDFs up to 50 MB. Fill mode may crop edges if the target aspect ratio differs from the original page.',
    faqs: [
      {
        q: 'What is the difference between Contain and Fill fit modes?',
        a: 'Contain scales the entire page to fit inside the new size without cropping, whereas Fill scales to cover the new page dimensions edge-to-edge.',
      },
      {
        q: 'Does resizing make text unselectable?',
        a: 'No. Vector text and fonts remain selectable.',
      },
      {
        q: 'Are my documents uploaded anywhere?',
        a: 'No. All resizing runs locally on your device.',
      },
      {
        q: 'Which page sizes are supported?',
        a: 'A4, US Letter, Legal, and A3 in portrait or landscape orientation.',
      },
    ],
  },

  'compress-pdf': {
    metaTitle: 'Compress PDF Online – Reduce Size, No Upload',
    metaDescription:
      'Make PDF files smaller and see the before-and-after size. Runs in your browser, so your files stay on your device.',
    intro:
      'Shrink oversized PDFs for email, portal uploads, and coursework submissions without handing your files to a third-party server. Compress PDF inspects embedded images and PDF structure inside a local Web Worker, recompresses oversized raster images to your chosen quality preset, and reports honest before-and-after file sizes. If a file is already optimal, it tells you rather than inflating the result.',
    steps: [
      'Select or drop a PDF file up to 50 MB.',
      'Choose a compression preset: Low, Recommended, or Extreme.',
      'Click Compress PDF to optimize images and structure locally in your browser.',
      'Review the exact before/after size savings and download the compressed PDF.',
    ],
    whyUse: [
      'Honest savings report: shows exact byte reduction and skips replacement if a file is already optimal.',
      'Text stays selectable because only oversized raster images and structure streams are optimized.',
      'Zero uploads: contracts, IDs, and scanned assignments stay on your device.',
    ],
    limitsNote:
      'Supports PDFs up to 50 MB. Pure text-only PDFs that are already compact may see under 3% reduction, in which case the original file is returned.',
    faqs: [
      {
        q: 'Will Compress PDF make my text blurry?',
        a: 'No. Vector text stays crisp and selectable; only embedded raster images are downscaled and re-encoded according to your selected preset.',
      },
      {
        q: 'Why did my text-only PDF barely shrink?',
        a: 'Text-only PDFs without large embedded images are already compact. When potential savings are under 3%, the tool informs you and preserves the original file.',
      },
      {
        q: 'Is it safe to compress bank statements or IDs?',
        a: 'Yes. Compression runs entirely inside local browser workers with zero server uploads.',
      },
      {
        q: 'Which preset should I choose?',
        a: 'Recommended balances clear screen/print readability with strong size reduction; Low preserves higher DPI (150 DPI), and Extreme targets maximum reduction (72 DPI).',
      },
    ],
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
      'Embeds fonts once per document for fast processing and compact output size.',
      'Flexible formats including 1, Page 1, and Page 1 of N with optional prefix/suffix.',
      'Zero uploads: works locally on desktop and mobile.',
    ],
    limitsNote:
      'Maximum file size is 50 MB. Uses standard Helvetica vector text for universal PDF viewer compatibility.',
    faqs: [
      {
        q: 'Can I skip the title or cover page when numbering?',
        a: 'Yes. You can exclude page 1 or specify custom page ranges and starting numbers.',
      },
      {
        q: 'Does adding page numbers increase the file size noticeably?',
        a: 'No. The font is embedded once per document and object streams keep the output compact.',
      },
      {
        q: 'Are my files uploaded to a server?',
        a: 'No. Numbering runs locally in a Web Worker inside your browser.',
      },
      {
        q: 'Does it work offline?',
        a: 'Yes, once loaded, the app shell and PDF worker run locally without network access.',
      },
    ],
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
      'Full control over opacity, diagonal rotation, color, and page targeting.',
      'Free to use on any desktop or mobile browser with no account.',
    ],
    limitsNote:
      'Supports PDFs up to 50 MB and PNG/JPEG watermark images. Text watermarks are rendered as vector text.',
    faqs: [
      {
        q: 'Can I add a diagonal "CONFIDENTIAL" or "DRAFT" stamp?',
        a: 'Yes. Enter your text and set rotation to 45° with your preferred opacity and color.',
      },
      {
        q: 'Can I watermark with a company logo image?',
        a: 'Yes. Switch to Image Watermark and upload a PNG or JPEG logo.',
      },
      {
        q: 'Are my documents uploaded?',
        a: 'No. All watermarking happens inside your browser.',
      },
      {
        q: 'Will existing text remain selectable?',
        a: 'Yes. Existing document content stays selectable and crisp.',
      },
    ],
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
      'True permanent redaction: covered text is flattened/stripped and cannot be copy-pasted.',
      'Separate annotation canvas and virtualized rendering keep multi-page editing responsive.',
      'Zero uploads: sensitive documents stay strictly on your device.',
    ],
    limitsNote:
      'Supports PDFs up to 50 MB. Pages containing permanent redactions are flattened to prevent any underlying text extraction.',
    faqs: [
      {
        q: 'Are redactions in Edit PDF actually permanent?',
        a: 'Yes. Redacted regions remove underlying text operators / flatten the covered page content so redacted text cannot be selected or copied out.',
      },
      {
        q: 'Can I add both text notes and signatures/images?',
        a: 'Yes. You can combine multiple text overlays, PNG/JPEG images, and redaction boxes in one save.',
      },
      {
        q: 'Does Edit PDF upload my document?',
        a: 'No. Rendering and saving run locally in your browser.',
      },
      {
        q: 'Does it work on mobile devices?',
        a: 'Yes, though a larger screen makes precise placement easier.',
      },
    ],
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
      'Parallel worker rendering converts multi-page PDFs quickly in local memory.',
      'Direct JPG download for single-page files without unnecessary ZIP wrapping.',
      'Zero uploads: private slides, IDs, and receipts stay on your device.',
    ],
    limitsNote:
      'Supports PDFs up to 50 MB. Canvas dimensions are capped at 16 MP per page to prevent mobile browser crashes.',
    faqs: [
      {
        q: 'Does a 1-page PDF download as a ZIP or a JPG?',
        a: 'Single-page PDFs download directly as a JPG file; multi-page PDFs are packaged into a ZIP archive.',
      },
      {
        q: 'What resolution should I pick?',
        a: '2x (about 150 DPI) is ideal for sharp sharing and documents; choose 3x for high-detail diagrams or 1x for smaller file sizes.',
      },
      {
        q: 'Are my PDFs sent to an external server?',
        a: 'No. All rendering and JPEG encoding run locally inside your browser.',
      },
      {
        q: 'Does it work on smartphones?',
        a: 'Yes. A 16 MP per-page canvas cap protects mobile devices with limited RAM.',
      },
    ],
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
      'Lossless PNG encoding preserves sharp text, charts, and line art without JPEG artifacts.',
      'Zero uploads: your files remain strictly inside your browser.',
      'Single-page PDFs download directly as a PNG without extra steps.',
    ],
    limitsNote:
      'Supports PDFs up to 50 MB. Per-page canvas size is capped at 16 MP for mobile stability.',
    faqs: [
      {
        q: 'When should I choose PNG over JPG?',
        a: 'Choose PNG for screenshots, charts, CAD drawings, and text-heavy pages where sharp edges matter more than file size.',
      },
      {
        q: 'Is there any watermark or page limit?',
        a: 'No watermarks and no sign-up; files up to 50 MB are supported.',
      },
      {
        q: 'Are pages uploaded during conversion?',
        a: 'No. Rendering happens locally via pdf.js and OffscreenCanvas.',
      },
      {
        q: 'Can I convert multi-page PDFs?',
        a: 'Yes, all pages are rendered in order and bundled into a single ZIP download.',
      },
    ],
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
      'Direct JPEG embedding avoids quality loss and keeps conversion fast.',
      'Supports mixed image formats (JPG, PNG, WebP) and custom page margins.',
      '100% private: personal photos and IDs never leave your device.',
    ],
    limitsNote:
      'Images wider or taller than 4000 px are automatically downscaled to keep PDF memory usage safe on mobile devices.',
    faqs: [
      {
        q: 'Does JPG to PDF re-compress my JPEG photos?',
        a: 'No, standard JPEGs under 4000 px are embedded directly without re-encoding.',
      },
      {
        q: 'Can I combine PNG and JPG images in the same PDF?',
        a: 'Yes. You can mix JPG, PNG, and WebP images and reorder them before generating.',
      },
      {
        q: 'Are my photos uploaded to any cloud?',
        a: 'No. Image decoding and PDF creation happen locally in your browser.',
      },
      {
        q: 'Does it work on Android and iPhone?',
        a: 'Yes, you can pick photos directly from your mobile gallery.',
      },
    ],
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
      'Worker-based image enhancement keeps the UI smooth without freezing the camera.',
      'Zero server uploads: IDs, bills, and handwritten notes stay on your device.',
      'Produces compact, easy-to-share PDFs ready for email or portals.',
    ],
    limitsNote:
      'Camera capture requires browser camera permission on HTTPS/localhost; image file import works in any browser without camera permissions.',
    faqs: [
      {
        q: 'Can I use Scan to PDF without a webcam by importing photos?',
        a: 'Yes. You can import existing photos from your phone or computer and convert them into a scanned PDF.',
      },
      {
        q: 'Are my scanned documents uploaded to a server?',
        a: 'No. Image enhancement and PDF assembly run 100% locally.',
      },
      {
        q: 'Does it work on mobile phones?',
        a: 'Yes, it works on both Android and iOS browsers.',
      },
      {
        q: 'Is there any watermark on the scanned PDF?',
        a: 'No watermarks and no sign-up required.',
      },
    ],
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
      'Generates genuine editable OpenXML DOCX files (headings, paragraphs, lists, tables) locally.',
      'Optional lazy-loaded Tesseract OCR handles scanned PDFs without leaving your browser.',
      'Zero uploads: resumes, contracts, and research drafts stay private.',
    ],
    limitsNote:
      'For multi-column research papers or intricate magazine layouts, text is extracted sequentially and slight manual column adjustment in Word may be required.',
    faqs: [
      {
        q: 'Can I edit the converted Word document in Microsoft Word and LibreOffice?',
        a: 'Yes. The tool generates a standard OpenXML .docx archive with styles and numbering XML.',
      },
      {
        q: 'What happens if my PDF is a scanned image with no selectable text?',
        a: 'The tool detects scanned PDFs immediately and lets you run client-side OCR (200 DPI) before exporting to Word.',
      },
      {
        q: 'Are my documents uploaded for conversion or OCR?',
        a: 'No. Layout extraction, DOCX packaging, and optional OCR all run inside your browser.',
      },
      {
        q: 'Why might a two-column PDF need light formatting after conversion?',
        a: 'Complex multi-column layouts are extracted sequentially to preserve reading order, which can occasionally require minor column tweaks in Word.',
      },
    ],
  },

  'pdf-to-powerpoint': {
    metaTitle: 'PDF to PowerPoint – Editable PPTX, No Upload',
    metaDescription:
      'Convert PDF pages into editable PowerPoint (.pptx) slides in your browser. Fast or Best layout, zero uploads.',
    intro:
      'Transform PDF decks and handouts into editable PowerPoint (.pptx) presentations directly inside your browser. PDF to PowerPoint extracts slide titles and text boxes into native PowerPoint XML shapes in Fast mode, or pairs editable text boxes with rendered slide backgrounds in Best layout mode. Everything runs locally on your device with no uploads and no account.',
    steps: [
      'Select a PDF file to inspect its pages and text content locally.',
      'Choose Fast (editable text & structure) or Best layout (rendered slide background + text boxes).',
      'Click Convert to PowerPoint (.pptx) to package the presentation in a Web Worker.',
      'Download the PPTX file and open it in PowerPoint, LibreOffice Impress, or Google Slides.',
    ],
    whyUse: [
      'Creates real editable PPTX text shapes rather than only static screenshots.',
      'Offers both Fast and Best layout modes depending on whether you prioritize speed or visual fidelity.',
      'Zero uploads: internal pitch decks and lecture slides stay private.',
    ],
    limitsNote:
      'Multi-column slides or complex vector charts may need minor alignment adjustments after opening in PowerPoint.',
    faqs: [
      {
        q: 'What is the difference between Fast and Best layout mode?',
        a: 'Fast mode exports lightweight editable text shapes; Best layout also renders each PDF page as a slide background with editable text boxes layered on top.',
      },
      {
        q: 'Does the PPTX open in Microsoft PowerPoint and Google Slides?',
        a: 'Yes, it generates a standard OpenXML .pptx package.',
      },
      {
        q: 'Are my presentation slides uploaded anywhere?',
        a: 'No. All parsing and ZIP packaging happen locally in your browser.',
      },
      {
        q: 'What if the PDF is scanned?',
        a: 'You can run the built-in 200 DPI OCR step before converting to PowerPoint.',
      },
    ],
  },

  'pdf-to-excel': {
    metaTitle: 'PDF to Excel Converter – Tables to XLSX, No Upload',
    metaDescription:
      'Extract tables from PDFs into an editable Excel (.xlsx) spreadsheet in your browser. Private, free, zero uploads.',
    intro:
      'Extract tabular data from PDF invoices, schedules, and reports into editable Excel (.xlsx) worksheets without uploading financial records to an online server. PDF to Excel detects shared X/Y column alignment inside a local Web Worker and writes clean spreadsheet XML with shared strings and numeric cell types. Free, private, and works on desktop and mobile.',
    steps: [
      'Select a PDF containing tables to inspect extracted rows and columns locally.',
      'If the PDF is scanned, run the optional OCR step to detect text.',
      'Click Convert to Excel (.xlsx) to build the workbook in a local worker.',
      'Download and open the XLSX file in Excel, LibreOffice Calc, or Google Sheets.',
    ],
    whyUse: [
      'Preserves numeric values as real spreadsheet numbers rather than plain text.',
      'Uses shared strings and direct XML generation for fast, compact XLSX files.',
      'Zero uploads: bank statements and invoices never leave your device.',
    ],
    limitsNote:
      'Borderless or irregular multi-column layouts may require minor column cleanup in Excel.',
    faqs: [
      {
        q: 'Are numbers exported as numeric cells in Excel?',
        a: 'Yes. Numeric cell values are written as spreadsheet numbers while text labels use shared strings.',
      },
      {
        q: 'Is it safe for financial statements and invoices?',
        a: 'Yes. Table extraction and XLSX packaging run 100% locally in your browser.',
      },
      {
        q: 'Can I convert a scanned PDF table?',
        a: 'Yes, use the built-in OCR option when a scanned PDF is detected.',
      },
      {
        q: 'Do I need Excel installed to convert?',
        a: 'No. The browser builds the .xlsx file directly; you can open it in Excel, Calc, or Google Sheets.',
      },
    ],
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
      'Strips scripts and unsafe handlers before rendering inside an isolated sandboxed iframe.',
      'Supports CSS @page print rules and waits for document.fonts.ready and images before printing.',
      'Zero uploads: your HTML source stays on your device.',
    ],
    limitsNote:
      'Direct PDF download renders structured text blocks cleanly in a worker; for complex CSS grids, use Print / Save Vector PDF (Native).',
    faqs: [
      {
        q: 'Which export button should I use for complex CSS layouts?',
        a: 'Use Print / Save Vector PDF (Native) for full browser CSS layout rendering, or Download Direct PDF for fast structured text export.',
      },
      {
        q: 'Is my HTML sanitized before previewing?',
        a: 'Yes. Script tags, inline event handlers, and unsafe URLs are stripped before loading into the sandboxed iframe.',
      },
      {
        q: 'Are external images or web fonts waited for?',
        a: 'Yes. The print pipeline waits for document.fonts.ready and all iframe images before opening the print dialog.',
      },
      {
        q: 'Is any HTML sent to a server?',
        a: 'No. Everything runs locally in your browser.',
      },
    ],
  },
});
