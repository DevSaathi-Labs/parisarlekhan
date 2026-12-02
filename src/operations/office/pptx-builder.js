/**
 * @fileoverview Pure browser-safe PPTX generator.
 * Builds valid Microsoft PowerPoint (.pptx) packages with genuine editable text shapes.
 */

import { escapeXml, sanitizeXmlString } from './xml-helpers.js';
import { createBudgetedZip } from '@/utils/zip-budget.js';

/**
 * Builds a valid Microsoft PowerPoint (.pptx) package from structured document pages.
 *
 * @param {Array<{ pageNumber: number, blocks: Array<any> }>} pages
 * @param {Object} [options]
 * @param {string} [options.title='Converted Presentation']
 * @returns {Promise<Blob>}
 */
export async function buildPptxPackage(pages, options = {}) {
  const { title = 'Converted Presentation' } = options;
  const archive = createBudgetedZip({ context: 'pptx-builder' });

  // 1. [Content_Types].xml
  let contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>`;

  for (let i = 1; i <= pages.length; i++) {
    contentTypesXml += `\n  <Override PartName="/ppt/slides/slide${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`;
  }
  contentTypesXml += `\n</Types>`;
  archive.addEntry('[Content_Types].xml', contentTypesXml);

  // 2. _rels/.rels
  archive.addEntry(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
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
  <dc:title>${escapeXml(title)}</dc:title>
  <dc:creator>ParisarLekhan Document Converter</dc:creator>
  <cp:lastModifiedBy>ParisarLekhan</cp:lastModifiedBy>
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
  <Slides>${pages.length}</Slides>
</Properties>`
  );

  // 5. ppt/slideMasters/slideMaster1.xml
  archive.addEntry(
    'ppt/slideMasters/slideMaster1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`
  );

  // 6. ppt/slideMasters/_rels/slideMaster1.xml.rels
  archive.addEntry(
    'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`
  );

  // 7. ppt/slideLayouts/slideLayout1.xml
  archive.addEntry(
    'ppt/slideLayouts/slideLayout1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`
  );

  // 8. ppt/slideLayouts/_rels/slideLayout1.xml.rels
  archive.addEntry(
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`
  );

  // 9. ppt/presentation.xml & ppt/_rels/presentation.xml.rels
  let sldIdLst = '';
  let presRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdMaster1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>`;

  for (let i = 1; i <= pages.length; i++) {
    const rId = `rIdSlide${i}`;
    sldIdLst += `<p:sldId id="${255 + i}" r:id="${rId}"/>`;
    presRels += `\n  <Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i}.xml"/>`;
  }
  presRels += `\n</Relationships>`;

  archive.addEntry(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rIdMaster1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIdLst}</p:sldIdLst>
  <p:sldSz cx="9144000" cy="5143500" type="screen16x9"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
  );
  archive.addEntry('ppt/_rels/presentation.xml.rels', presRels);

  // 10. Generate individual slide files: ppt/slides/slide{i}.xml and their rels
  for (let i = 1; i <= pages.length; i++) {
    const page = pages[i - 1];
    let shapesXml = '';
    let shapeId = 2;

    // Slide rels to layout
    archive.addEntry(
      `ppt/slides/_rels/slide${i}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdLayout1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`
    );

    // Compute layout: title at top, content below
    let titleText = '';
    const contentParagraphs = [];

    for (const block of page.blocks) {
      if (block.type === 'heading' && !titleText) {
        titleText = block.text;
      } else if (block.type === 'heading') {
        contentParagraphs.push({ text: block.text, isHeading: true });
      } else if (block.type === 'list_item') {
        contentParagraphs.push({ text: `• ${block.text}`, isList: true });
      } else if (block.type === 'paragraph') {
        contentParagraphs.push({ text: block.text });
      } else if (block.type === 'table' && Array.isArray(block.rows)) {
        for (const row of block.rows) {
          contentParagraphs.push({ text: row.join('  |  ') });
        }
      }
    }

    if (!titleText && contentParagraphs.length > 0) {
      titleText = contentParagraphs.shift().text;
    }

    // Title Shape
    if (titleText) {
      shapesXml += `
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="${shapeId++}" name="Title"/>
          <p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="685800" y="457200"/><a:ext cx="7772400" cy="914400"/></a:xfrm>
        </p:spPr>
        <p:txBody>
          <a:bodyPr/>
          <a:lstStyle/>
          <a:p>
            <a:r>
              <a:rPr lang="en-US" sz="3200" b="1">
                <a:solidFill><a:srgbClr val="1F2937"/></a:solidFill>
              </a:rPr>
              <a:t>${escapeXml(sanitizeXmlString(titleText))}</a:t>
            </a:r>
          </a:p>
        </p:txBody>
      </p:sp>`;
    }

    // Body Text Shape
    if (contentParagraphs.length > 0) {
      let pTags = '';
      for (const cp of contentParagraphs) {
        const isBold = cp.isHeading ? 'b="1"' : '';
        const sz = cp.isHeading ? '2000' : '1600';
        pTags += `
          <a:p>
            <a:pPr marL="0" indent="0"/>
            <a:r>
              <a:rPr lang="en-US" sz="${sz}" ${isBold}>
                <a:solidFill><a:srgbClr val="374151"/></a:solidFill>
              </a:rPr>
              <a:t>${escapeXml(sanitizeXmlString(cp.text))}</a:t>
            </a:r>
          </a:p>`;
      }

      shapesXml += `
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="${shapeId++}" name="Content"/>
          <p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="685800" y="1524000"/><a:ext cx="7772400" cy="3200400"/></a:xfrm>
        </p:spPr>
        <p:txBody>
          <a:bodyPr/>
          <a:lstStyle/>
          ${pTags}
        </p:txBody>
      </p:sp>`;
    }

    // Slide XML
    archive.addEntry(
      `ppt/slides/slide${i}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      ${shapesXml}
    </p:spTree>
  </p:cSld>
</p:sld>`
    );
  }

  const uint8 = await archive.generate({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return new Blob([uint8], {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}
