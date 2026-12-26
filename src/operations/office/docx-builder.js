/**
 * @fileoverview Pure browser-safe DOCX generator.
 * Builds valid ISO/IEC 29500 (OpenXML) .docx packages with incremental string chunks,
 * shared styles.xml + numbering.xml, and streaming fflate ZIP.
 */

import { escapeXml, sanitizeXmlString } from './xml-helpers.js';
import { buildStreamingZipBlob, buildStreamingZipBytes } from '@/utils/streaming-zip.js';

const NUMBERING_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:abstractNum w:abstractNumId="0">
    <w:lvl w:ilvl="0">
      <w:start w:val="1"/>
      <w:numFmt w:val="bullet"/>
      <w:lvlText w:val="&#x2022;"/>
      <w:lvlJc w:val="left"/>
      <w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr>
    </w:lvl>
  </w:abstractNum>
  <w:abstractNum w:abstractNumId="1">
    <w:lvl w:ilvl="0">
      <w:start w:val="1"/>
      <w:numFmt w:val="decimal"/>
      <w:lvlText w:val="%1."/>
      <w:lvlJc w:val="left"/>
      <w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr>
    </w:lvl>
  </w:abstractNum>
  <w:num w:numId="1">
    <w:abstractNumId w:val="0"/>
  </w:num>
  <w:num w:numId="2">
    <w:abstractNumId w:val="1"/>
  </w:num>
</w:numbering>`;

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="22"/>
        <w:szCs w:val="22"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:pPr>
      <w:spacing w:before="240" w:after="120"/>
      <w:pBdr><w:bottom w:val="single" w:sz="4" w:space="4" w:color="E5E7EB"/></w:pBdr>
    </w:pPr>
    <w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="1F2937"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:pPr><w:spacing w:before="180" w:after="80"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="26"/><w:color w:val="374151"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="ListParagraph">
    <w:name w:val="List Paragraph"/>
    <w:pPr><w:ind w:left="720"/><w:spacing w:after="80"/></w:pPr>
  </w:style>
</w:styles>`;

const DEFAULT_PAGE_W_TWIPS = 11906; // A4 portrait width
const DEFAULT_PAGE_H_TWIPS = 16838; // A4 portrait height

function ptToTwips(pt, fallback) {
  if (!Number.isFinite(pt) || pt <= 0) return fallback;
  return Math.max(1440, Math.min(31680, Math.round(pt * 20)));
}

function getPageDimensions(page, conversionMode) {
  if (conversionMode === 'fast') {
    return { w: DEFAULT_PAGE_W_TWIPS, h: DEFAULT_PAGE_H_TWIPS, orient: null };
  }
  const w = ptToTwips(page?.width, DEFAULT_PAGE_W_TWIPS);
  const h = ptToTwips(page?.height, DEFAULT_PAGE_H_TWIPS);
  const orient = w > h ? 'landscape' : 'portrait';
  return { w, h, orient };
}

function buildSectPrXml(dims, marginTwips = 1080) {
  const orientAttr = dims.orient === 'landscape' ? ' w:orient="landscape"' : '';
  return `<w:sectPr><w:pgSz w:w="${dims.w}" w:h="${dims.h}"${orientAttr}/><w:pgMar w:top="${marginTwips}" w:right="${marginTwips}" w:bottom="${marginTwips}" w:left="${marginTwips}" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>`;
}

export function buildDocxEntries(pages, options = {}) {
  const { title = 'Converted Document', conversionMode = 'fast' } = options;
  const safeTitle = escapeXml(sanitizeXmlString(title));
  const now = new Date().toISOString();
  const bodyChunks = [];
  const marginTwips = conversionMode === 'best' ? 1080 : 1440;
  let paragraphCount = 0;

  const safePages = Array.isArray(pages) && pages.length > 0 ? pages : [{ pageNumber: 1, blocks: [] }];
  let currentDims = getPageDimensions(safePages[0], conversionMode);

  for (let pIdx = 0; pIdx < safePages.length; pIdx++) {
    const page = safePages[pIdx];
    const pageDims = getPageDimensions(page, conversionMode);

    if (pIdx > 0) {
      if (pageDims.w !== currentDims.w || pageDims.h !== currentDims.h) {
        bodyChunks.push(`<w:p><w:pPr>${buildSectPrXml(currentDims, marginTwips)}</w:pPr></w:p>`);
        currentDims = pageDims;
      } else {
        bodyChunks.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
      }
      paragraphCount++;
    }

    const contentWidthTwips = Math.max(2880, currentDims.w - marginTwips * 2);
    const blocks = Array.isArray(page?.blocks) ? page.blocks : [];

    if (blocks.length === 0) {
      bodyChunks.push('<w:p/>');
      paragraphCount++;
      continue;
    }

    for (const block of blocks) {
      if (block.type === 'heading') {
        const styleId = block.level === 1 ? 'Heading1' : 'Heading2';
        bodyChunks.push(
          `<w:p><w:pPr><w:pStyle w:val="${styleId}"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(sanitizeXmlString(block.text))}</w:t></w:r></w:p>`
        );
        paragraphCount++;
      } else if (block.type === 'list_item') {
        const numId = block.listType === 'ordered' ? '2' : '1';
        bodyChunks.push(
          `<w:p><w:pPr><w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="${numId}"/></w:numPr></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(sanitizeXmlString(block.text))}</w:t></w:r></w:p>`
        );
        paragraphCount++;
      } else if (block.type === 'table' && Array.isArray(block.rows) && block.rows.length > 0) {
        let maxCols = 1;
        for (const row of block.rows) {
          if (Array.isArray(row) && row.length > maxCols) maxCols = row.length;
        }
        const colWidthTwips = Math.floor(contentWidthTwips / maxCols);
        const gridCols = new Array(maxCols)
          .fill(`<w:gridCol w:w="${colWidthTwips}"/>`)
          .join('');

        bodyChunks.push(
          `<w:tbl><w:tblPr><w:tblW w:w="${contentWidthTwips}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="CCCCCC"/><w:left w:val="single" w:sz="4" w:space="0" w:color="E5E7EB"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="CCCCCC"/><w:right w:val="single" w:sz="4" w:space="0" w:color="E5E7EB"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="EEEEEE"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="EEEEEE"/></w:tblBorders><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${gridCols}</w:tblGrid>`
        );
        for (const row of block.rows) {
          bodyChunks.push('<w:tr>');
          const cells = Array.isArray(row) ? row : [];
          for (let c = 0; c < maxCols; c++) {
            const cellText = cells[c] ?? '';
            bodyChunks.push(
              `<w:tc><w:tcPr><w:tcW w:w="${colWidthTwips}" w:type="dxa"/></w:tcPr><w:p><w:r><w:t xml:space="preserve">${escapeXml(sanitizeXmlString(String(cellText)))}</w:t></w:r></w:p></w:tc>`
            );
          }
          bodyChunks.push('</w:tr>');
        }
        bodyChunks.push('</w:tbl>');
        paragraphCount += block.rows.length;
      } else {
        const spacingAfter = conversionMode === 'best' ? '120' : '160';
        bodyChunks.push(
          `<w:p><w:pPr><w:spacing w:after="${spacingAfter}"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(sanitizeXmlString(block.text))}</w:t></w:r></w:p>`
        );
        paragraphCount++;
      }
    }
  }
  bodyChunks.push(buildSectPrXml(currentDims, marginTwips));

  return [
    {
      name: '[Content_Types].xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`,
    },
    {
      name: '_rels/.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`,
    },
    {
      name: 'docProps/core.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${safeTitle}</dc:title>
  <dc:creator>ParisarLekhan Document Converter</dc:creator>
  <cp:lastModifiedBy>ParisarLekhan</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`,
    },
    {
      name: 'docProps/app.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>ParisarLekhan Document Converter</Application>
  <DocSecurity>0</DocSecurity>
  <Pages>${safePages.length}</Pages>
  <Lines>${Math.max(1, paragraphCount)}</Lines>
  <Paragraphs>${Math.max(1, paragraphCount)}</Paragraphs>
</Properties>`,
    },
    { name: 'word/styles.xml', data: STYLES_XML },
    { name: 'word/numbering.xml', data: NUMBERING_XML },
    {
      name: 'word/_rels/document.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rIdNumbering" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>
</Relationships>`,
    },
    {
      name: 'word/document.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${bodyChunks.join('')}
  </w:body>
</w:document>`,
    },
  ];
}

export async function buildDocxBytes(pages, options = {}) {
  return buildStreamingZipBytes(buildDocxEntries(pages, options));
}

export async function buildDocxPackage(pages, options = {}) {
  const bytes = await buildDocxBytes(pages, options);
  return new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}
