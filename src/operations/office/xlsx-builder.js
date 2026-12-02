/**
 * @fileoverview Pure browser-safe XLSX spreadsheet generator.
 * Builds valid Microsoft Excel (.xlsx) packages preserving numeric values and table grids.
 */

import { escapeXml, sanitizeXmlString } from './xml-helpers.js';
import { createBudgetedZip } from '@/utils/zip-budget.js';

/**
 * Converts a column index (0-based) to an Excel column letter (0 -> A, 27 -> AB).
 * @param {number} colIndex
 * @returns {string}
 */
export function getExcelColumnLetter(colIndex) {
  let letter = '';
  let temp = colIndex;
  while (temp >= 0) {
    letter = String.fromCharCode((temp % 26) + 65) + letter;
    temp = Math.floor(temp / 26) - 1;
  }
  return letter;
}

/**
 * Builds a valid Microsoft Excel (.xlsx) package from structured worksheets.
 *
 * @param {Array<{ name: string, rows: Array<Array<string | number>> }>} sheets
 * @returns {Promise<Blob>}
 */
export async function buildXlsxPackage(sheets) {
  const archive = createBudgetedZip({ context: 'xlsx-builder' });

  // 1. [Content_Types].xml
  let sheetOverrides = '';
  for (let i = 1; i <= sheets.length; i++) {
    sheetOverrides += `\n  <Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`;
  }

  archive.addEntry(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheetOverrides}
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`
  );

  // 2. _rels/.rels
  archive.addEntry(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`
  );

  // 3. docProps/core.xml
  const now = new Date().toISOString();
  archive.addEntry(
    'docProps/core.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>Extracted Table Data</dc:title>
  <dc:creator>ParisarLekhan Document Converter</dc:creator>
  <dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`
  );

  // 4. docProps/app.xml
  archive.addEntry(
    'docProps/app.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>ParisarLekhan Document Converter</Application>
</Properties>`
  );

  // 5. xl/styles.xml
  archive.addEntry(
    'xl/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>
  </fonts>
  <fills count="2">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
  </cellXfs>
</styleSheet>`
  );

  // 6. xl/workbook.xml & xl/_rels/workbook.xml.rels
  let sheetsXml = '';
  let workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`;

  for (let i = 1; i <= sheets.length; i++) {
    const sheetName = escapeXml(sheets[i - 1].name || `Sheet${i}`);
    sheetsXml += `\n    <sheet name="${sheetName}" sheetId="${i}" r:id="rIdSheet${i}"/>`;
    workbookRelsXml += `\n  <Relationship Id="rIdSheet${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i}.xml"/>`;
  }
  workbookRelsXml += `\n</Relationships>`;

  archive.addEntry(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${sheetsXml}
  </sheets>
</workbook>`
  );
  archive.addEntry('xl/_rels/workbook.xml.rels', workbookRelsXml);

  // 7. Individual worksheets
  for (let sIdx = 1; sIdx <= sheets.length; sIdx++) {
    const sheet = sheets[sIdx - 1];
    let sheetDataXml = '';

    for (let rIdx = 0; rIdx < sheet.rows.length; rIdx++) {
      const rowNum = rIdx + 1;
      const row = sheet.rows[rIdx];
      let rowCellsXml = '';

      for (let cIdx = 0; cIdx < row.length; cIdx++) {
        const val = row[cIdx];
        const cellRef = `${getExcelColumnLetter(cIdx)}${rowNum}`;

        if (typeof val === 'number' && !isNaN(val)) {
          // Numeric cell
          rowCellsXml += `<c r="${cellRef}"><v>${val}</v></c>`;
        } else {
          // String cell (inline string)
          const text = sanitizeXmlString(String(val ?? ''));
          const isNumeric = text !== '' && !isNaN(Number(text.replace(/,/g, '')));
          if (isNumeric && text.trim() !== '') {
            // Convert clean numeric string to number
            rowCellsXml += `<c r="${cellRef}"><v>${Number(text.replace(/,/g, ''))}</v></c>`;
          } else {
            rowCellsXml += `<c r="${cellRef}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`;
          }
        }
      }

      sheetDataXml += `<row r="${rowNum}">${rowCellsXml}</row>`;
    }

    archive.addEntry(
      `xl/worksheets/sheet${sIdx}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetData>
    ${sheetDataXml}
  </sheetData>
</worksheet>`
    );
  }

  const uint8 = await archive.generate({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return new Blob([uint8], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
