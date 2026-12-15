/**
 * @fileoverview Pure browser-safe XLSX spreadsheet generator.
 * Writes sheet XML directly with xl/sharedStrings.xml deduplication and streaming fflate ZIP.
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

export function buildXlsxEntries(sheets) {
  const now = new Date().toISOString();
  const entries = [];
  const sheetOverrides = [];
  const sheetsXml = [];
  const workbookRels = [];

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

  for (let i = 1; i <= sheets.length; i++) {
    sheetOverrides.push(`\n  <Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
    const rawName = (sheets[i - 1].name || `Sheet${i}`).replace(/[[\]:*?/\\]/g, '_').slice(0, 31);
    const sheetName = escapeXml(rawName || `Sheet${i}`);
    sheetsXml.push(`\n    <sheet name="${sheetName}" sheetId="${i}" r:id="rIdSheet${i}"/>`);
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
  <dc:title>Extracted Table Data</dc:title>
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
  <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>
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

  for (let sIdx = 1; sIdx <= sheets.length; sIdx++) {
    const sheet = sheets[sIdx - 1];
    const rowChunks = [];
    for (let rIdx = 0; rIdx < sheet.rows.length; rIdx++) {
      const rowNum = rIdx + 1;
      const row = sheet.rows[rIdx];
      const cellChunks = [];
      for (let cIdx = 0; cIdx < row.length; cIdx++) {
        const val = row[cIdx];
        const cellRef = `${getExcelColumnLetter(cIdx)}${rowNum}`;
        if (typeof val === 'number' && !isNaN(val)) {
          cellChunks.push(`<c r="${cellRef}"><v>${val}</v></c>`);
        } else {
          const text = sanitizeXmlString(String(val ?? ''));
          const isNumeric = text !== '' && !isNaN(Number(text.replace(/,/g, '')));
          if (isNumeric && text.trim() !== '') {
            cellChunks.push(`<c r="${cellRef}"><v>${Number(text.replace(/,/g, ''))}</v></c>`);
          } else {
            const sIndex = internString(text);
            cellChunks.push(`<c r="${cellRef}" t="s"><v>${sIndex}</v></c>`);
          }
        }
      }
      rowChunks.push(`<row r="${rowNum}">${cellChunks.join('')}</row>`);
    }

    entries.push({
      name: `xl/worksheets/sheet${sIdx}.xml`,
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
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

export async function buildXlsxBytes(sheets) {
  return buildStreamingZipBytes(buildXlsxEntries(sheets));
}

export async function buildXlsxPackage(sheets) {
  const bytes = await buildXlsxBytes(sheets);
  return new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
