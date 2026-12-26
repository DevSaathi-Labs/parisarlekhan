/**
 * @fileoverview Pure browser-safe XLSX spreadsheet generator.
 * Writes valid ISO/IEC 29500 sheet XML directly with:
 * - xl/sharedStrings.xml deduplication
 * - Deduplicated 31-character worksheet names (prevents Excel repair prompts)
 * - Safe numeric parsing (preserves leading zeros on ZIP/roll/phone codes and >15-digit IDs)
 * - Auto-sized <cols> widths, <dimension ref="..."/>, and bold header rows (s="1")
 * - Streaming fflate ZIP packaging
 */

import { escapeXml, sanitizeXmlString } from './xml-helpers.js';
import { buildStreamingZipBlob, buildStreamingZipBytes } from '@/utils/streaming-zip.js';

export function getExcelColumnLetter(colIndex) {
  let letter = '';
  let temp = colIndex;
  while (temp >= 0) {
    letter = String.fromCharCode((temp % 26) + 65) + letter;
    temp = Math.floor(temp / 26) - 1;
  }
  return letter;
}

function makeUniqueSheetName(raw, fallbackIndex, usedNames) {
  const cleaned = sanitizeXmlString(String(raw || `Sheet${fallbackIndex}`))
    .replace(/[[\]:*?/\\]/g, '_')
    .trim()
    .slice(0, 31);
  const base = cleaned || `Sheet${fallbackIndex}`;
  if (!usedNames.has(base.toLowerCase())) {
    usedNames.add(base.toLowerCase());
    return base;
  }
  let suffix = 2;
  while (suffix < 1000) {
    const tag = `_${suffix}`;
    const candidate = `${base.slice(0, 31 - tag.length)}${tag}`;
    if (!usedNames.has(candidate.toLowerCase())) {
      usedNames.add(candidate.toLowerCase());
      return candidate;
    }
    suffix++;
  }
  return `Sheet${fallbackIndex}`;
}

/**
 * Parses a cell string as a safe Excel numeric value only when it does not
 * carry meaningful leading zeros (e.g. "00123") or exceed JS safe integer precision.
 */
function parseSafeExcelNumber(text) {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(/,/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  // Preserve leading zeros (ZIP codes, roll numbers, phone numbers) as strings
  const unsigned = normalized.startsWith('-') ? normalized.slice(1) : normalized;
  if (unsigned.length > 1 && unsigned.startsWith('0') && !unsigned.startsWith('0.')) {
    return null;
  }
  // Preserve very long numeric identifiers (>15 significant digits) as strings
  const digitsOnly = unsigned.replace('.', '');
  if (digitsOnly.length > 15) return null;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

export function buildXlsxEntries(sheets, options = {}) {
  const { title = 'Extracted Table Data' } = options;
  const safeSheets = Array.isArray(sheets) && sheets.length > 0
    ? sheets
    : [{ name: 'Sheet1', rows: [['No data extracted']] }];
  const safeTitle = escapeXml(sanitizeXmlString(title));
  const now = new Date().toISOString();
  const entries = [];
  const sheetOverrides = [];
  const sheetsXml = [];
  const workbookRels = [];
  const usedNames = new Set();

  const sharedStringsMap = new Map();
  const sharedStringsList = [];
  let totalStringRefs = 0;

  function internString(str) {
    totalStringRefs++;
    let idx = sharedStringsMap.get(str);
    if (idx === undefined) {
      idx = sharedStringsList.length;
      sharedStringsMap.set(str, idx);
      sharedStringsList.push(str);
    }
    return idx;
  }

  for (let i = 1; i <= safeSheets.length; i++) {
    sheetOverrides.push(`\n  <Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
    const uniqueName = makeUniqueSheetName(safeSheets[i - 1].name, i, usedNames);
    sheetsXml.push(`\n    <sheet name="${escapeXml(uniqueName)}" sheetId="${i}" r:id="rIdSheet${i}"/>`);
    workbookRels.push(`\n  <Relationship Id="rIdSheet${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i}.xml"/>`);
  }

  entries.push({
    name: '[Content_Types].xml',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>${sheetOverrides.join('')}
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`,
  });
  entries.push({
    name: '_rels/.rels',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`,
  });
  entries.push({
    name: 'docProps/core.xml',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${safeTitle}</dc:title>
  <dc:creator>ParisarLekhan Document Converter</dc:creator>
  <dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`,
  });
  entries.push({
    name: 'docProps/app.xml',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>ParisarLekhan Document Converter</Application>
</Properties>`,
  });
  entries.push({
    name: 'xl/styles.xml',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts>
  <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF3FF"/><bgColor indexed="64"/></patternFill></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>
</styleSheet>`,
  });
  entries.push({
    name: 'xl/workbook.xml',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${sheetsXml.join('')}</sheets>
</workbook>`,
  });
  entries.push({
    name: 'xl/_rels/workbook.xml.rels',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rIdSharedStrings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>${workbookRels.join('')}
</Relationships>`,
  });

  for (let sIdx = 1; sIdx <= safeSheets.length; sIdx++) {
    const sheet = safeSheets[sIdx - 1];
    const rows = Array.isArray(sheet.rows) && sheet.rows.length > 0 ? sheet.rows : [['No data extracted']];
    const colWidths = [];
    const rowChunks = [];
    let maxCols = 1;

    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const rowNum = rIdx + 1;
      const isHeader = rIdx === 0 && rows.length > 1;
      const row = Array.isArray(rows[rIdx]) ? rows[rIdx] : [rows[rIdx]];
      if (row.length > maxCols) maxCols = row.length;
      const cellChunks = [];

      for (let cIdx = 0; cIdx < row.length; cIdx++) {
        const val = row[cIdx];
        const cellRef = `${getExcelColumnLetter(cIdx)}${rowNum}`;
        const styleAttr = isHeader ? ' s="1"' : '';
        const textLen = String(val ?? '').length;
        if (!colWidths[cIdx] || textLen > colWidths[cIdx]) {
          colWidths[cIdx] = textLen;
        }

        if (typeof val === 'number' && Number.isFinite(val)) {
          cellChunks.push(`<c r="${cellRef}"${styleAttr}><v>${val}</v></c>`);
        } else {
          const text = sanitizeXmlString(String(val ?? ''));
          const safeNum = parseSafeExcelNumber(text);
          if (safeNum !== null) {
            cellChunks.push(`<c r="${cellRef}"${styleAttr}><v>${safeNum}</v></c>`);
          } else {
            const sIndex = internString(text);
            cellChunks.push(`<c r="${cellRef}" t="s"${styleAttr}><v>${sIndex}</v></c>`);
          }
        }
      }
      rowChunks.push(`<row r="${rowNum}">${cellChunks.join('')}</row>`);
    }

    const lastColLetter = getExcelColumnLetter(Math.max(0, maxCols - 1));
    const dimensionXml = `<dimension ref="A1:${lastColLetter}${rows.length}"/>`;
    const colsXml = colWidths.length > 0
      ? `<cols>${colWidths.map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${Math.max(10, Math.min(48, w + 4))}" customWidth="1"/>`).join('')}</cols>`
      : '';

    entries.push({
      name: `xl/worksheets/sheet${sIdx}.xml`,
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  ${dimensionXml}
  ${colsXml}
  <sheetData>${rowChunks.join('')}</sheetData>
</worksheet>`,
    });
  }

  const sstChunks = sharedStringsList.map(
    (str) => `<si><t xml:space="preserve">${escapeXml(str)}</t></si>`
  );
  entries.push({
    name: 'xl/sharedStrings.xml',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${totalStringRefs}" uniqueCount="${sharedStringsList.length}">${sstChunks.join('')}</sst>`,
  });

  return entries;
}

export async function buildXlsxBytes(sheets, options = {}) {
  return buildStreamingZipBytes(buildXlsxEntries(sheets, options));
}

export async function buildXlsxPackage(sheets, options = {}) {
  const bytes = await buildXlsxBytes(sheets, options);
  return new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
