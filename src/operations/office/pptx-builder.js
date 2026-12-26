/**
 * @fileoverview Pure browser-safe PPTX generator.
 * Builds valid ISO/IEC 29500 Microsoft PowerPoint (.pptx) packages:
 * - Includes theme1.xml, slideMaster1.xml, and slideLayout1.xml for repair-free opening
 *   in PowerPoint, LibreOffice Impress, Keynote, and Google Slides
 * - Matches slide dimensions (<p:sldSz>) to source PDF aspect ratio instead of stretching
 * - Fast mode: pure editable native shapes (headings, bullet/ordered lists, real <a:tbl> tables)
 * - Best layout mode: crisp aspect-ratio-preserved JPEG slide image (stored at level 0, zero
 *   doubled overlapping text) + extracted editable text attached as Speaker Notes
 */

import { escapeXml, sanitizeXmlString } from './xml-helpers.js';
import { buildStreamingZipBlob, buildStreamingZipBytes } from '@/utils/streaming-zip.js';

const EMU_PER_PT = 12700;
const DEFAULT_SLIDE_W = 9144000; // 10 in (16:9 widescreen width)
const DEFAULT_SLIDE_H = 5143500; // 5.625 in (16:9 widescreen height)
const MAX_SLIDE_DIM = 12192000; // 13.333 in (standard wide 16:9 max)
const MIN_SLIDE_DIM = 3657600; // 4 in

const THEME_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="ParisarLekhan">
  <a:themeElements>
    <a:clrScheme name="ParisarLekhan">
      <a:dk1><a:srgbClr val="111827"/></a:dk1>
      <a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="1F2937"/></a:dk2>
      <a:lt2><a:srgbClr val="F5F7FA"/></a:lt2>
      <a:accent1><a:srgbClr val="0042FF"/></a:accent1>
      <a:accent2><a:srgbClr val="FA500F"/></a:accent2>
      <a:accent3><a:srgbClr val="DE7356"/></a:accent3>
      <a:accent4><a:srgbClr val="475569"/></a:accent4>
      <a:accent5><a:srgbClr val="0EA5E9"/></a:accent5>
      <a:accent6><a:srgbClr val="10B981"/></a:accent6>
      <a:hlink><a:srgbClr val="0042FF"/></a:hlink>
      <a:folHlink><a:srgbClr val="4338CA"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="ParisarLekhan">
      <a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="ParisarLekhan">
      <a:fillStyleLst>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
      </a:fillStyleLst>
      <a:lnStyleLst>
        <a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>
        <a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>
        <a:ln w="25400"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>
      </a:lnStyleLst>
      <a:effectStyleLst>
        <a:effectStyle><a:effectLst/></a:effectStyle>
        <a:effectStyle><a:effectLst/></a:effectStyle>
        <a:effectStyle><a:effectLst/></a:effectStyle>
      </a:effectStyleLst>
      <a:bgFillStyleLst>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
        <a:solidFill><a:schemeClr val="phClr"/></a:solidFill>
      </a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>`;

function resolveSlideSize(pages) {
  const first = Array.isArray(pages) && pages.length > 0 ? pages[0] : null;
  const ptW = first?.width;
  const ptH = first?.height;
  if (!Number.isFinite(ptW) || !Number.isFinite(ptH) || ptW <= 0 || ptH <= 0) {
    return { cx: DEFAULT_SLIDE_W, cy: DEFAULT_SLIDE_H, typeAttr: ' type="screen16x9"' };
  }

  let cx = Math.round(ptW * EMU_PER_PT);
  let cy = Math.round(ptH * EMU_PER_PT);
  const longest = Math.max(cx, cy);
  if (longest > MAX_SLIDE_DIM) {
    const scale = MAX_SLIDE_DIM / longest;
    cx = Math.round(cx * scale);
    cy = Math.round(cy * scale);
  }
  const shortest = Math.min(cx, cy);
  if (shortest < MIN_SLIDE_DIM && shortest > 0) {
    const scale = MIN_SLIDE_DIM / shortest;
    cx = Math.round(cx * scale);
    cy = Math.round(cy * scale);
    if (Math.max(cx, cy) > MAX_SLIDE_DIM) {
      const cap = MAX_SLIDE_DIM / Math.max(cx, cy);
      cx = Math.round(cx * cap);
      cy = Math.round(cy * cap);
    }
  }

  return { cx, cy, typeAttr: '' };
}

function normalizeSlideImage(entry) {
  if (!entry) return null;
  if (entry instanceof Uint8Array) {
    return { bytes: entry, width: 0, height: 0 };
  }
  if (entry && entry.bytes instanceof Uint8Array) {
    return {
      bytes: entry.bytes,
      width: Number(entry.width) || 0,
      height: Number(entry.height) || 0,
    };
  }
  return null;
}

function computeContainRect(imgW, imgH, slideW, slideH) {
  if (!imgW || !imgH || imgW <= 0 || imgH <= 0) {
    return { x: 0, y: 0, cx: slideW, cy: slideH };
  }
  const scale = Math.min(slideW / imgW, slideH / imgH);
  const cx = Math.max(1, Math.round(imgW * scale));
  const cy = Math.max(1, Math.round(imgH * scale));
  const x = Math.round((slideW - cx) / 2);
  const y = Math.round((slideH - cy) / 2);
  return { x, y, cx, cy };
}

function buildNativeTableShape(rows, shapeId, x, y, width, height) {
  let maxCols = 1;
  for (const row of rows) {
    if (Array.isArray(row) && row.length > maxCols) maxCols = row.length;
  }
  const colW = Math.floor(width / maxCols);
  const rowH = Math.max(240000, Math.min(420000, Math.floor(height / Math.max(1, rows.length))));

  const gridCols = new Array(maxCols).fill(`<a:gridCol w="${colW}"/>`).join('');
  const rowXmls = rows.map((row, rIdx) => {
    const isHeader = rIdx === 0;
    const cells = Array.isArray(row) ? row : [];
    const tcXmls = [];
    for (let c = 0; c < maxCols; c++) {
      const val = escapeXml(sanitizeXmlString(String(cells[c] ?? '')));
      const fill = isHeader
        ? '<a:solidFill><a:srgbClr val="EEF3FF"/></a:solidFill>'
        : rIdx % 2 === 0
          ? '<a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill>'
          : '<a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>';
      tcXmls.push(
        `<a:tc><a:txBody><a:bodyPr wrap="square"/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="1100"${isHeader ? ' b="1"' : ''}><a:solidFill><a:srgbClr val="111827"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${val}</a:t></a:r></a:p></a:txBody><a:tcPr marL="76200" marR="76200" marT="45720" marB="45720"><a:lnL w="6350"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:lnL><a:lnR w="6350"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:lnR><a:lnT w="6350"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:lnT><a:lnB w="6350"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:lnB>${fill}</a:tcPr></a:tc>`
      );
    }
    return `<a:tr h="${rowH}">${tcXmls.join('')}</a:tr>`;
  });

  const totalH = Math.min(height, rowH * rows.length);
  return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${shapeId}" name="Table"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${width}" cy="${totalH}"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1" bandRow="1"/><a:tblGrid>${gridCols}</a:tblGrid>${rowXmls.join('')}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
}

function extractPlainTextLines(blocks) {
  if (!Array.isArray(blocks)) return [];
  const lines = [];
  let orderedIdx = 0;
  for (const block of blocks) {
    if (block.type === 'list_item') {
      if (block.listType === 'ordered') {
        orderedIdx++;
        lines.push(`${orderedIdx}. ${block.text}`);
      } else {
        orderedIdx = 0;
        lines.push(`• ${block.text}`);
      }
      continue;
    }
    orderedIdx = 0;
    if (block.type === 'table' && Array.isArray(block.rows)) {
      for (const row of block.rows) {
        if (Array.isArray(row)) lines.push(row.join(' | '));
      }
    } else if (block.text) {
      lines.push(block.text);
    }
  }
  return lines;
}

function buildNotesSlideXml(lines, slideNum) {
  const paragraphs = lines.length > 0
    ? lines
        .map(
          (line) =>
            `<a:p><a:r><a:rPr lang="en-US" sz="1200"><a:latin typeface="Calibri"/></a:rPr><a:t>${escapeXml(sanitizeXmlString(line))}</a:t></a:r></a:p>`
        )
        .join('')
    : '<a:p/>';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder"/><p:cNvSpPr/><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr>
        <p:spPr/>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder"/><p:cNvSpPr/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr>
        <p:spPr/>
        <p:txBody><a:bodyPr/><a:lstStyle/>${paragraphs}</p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="4" name="Slide Number"/><p:cNvSpPr/><p:nvPr><p:ph type="sldNum" sz="quarter" idx="5"/></p:nvPr></p:nvSpPr>
        <p:spPr/>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>${slideNum}</a:t></a:r></a:p></p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:notes>`;
}

export function buildPptxEntries(pages, options = {}) {
  const { title = 'Converted Presentation', slideImages = null } = options;
  const safePages = Array.isArray(pages) && pages.length > 0 ? pages : [{ pageNumber: 1, blocks: [] }];
  const safeTitle = escapeXml(sanitizeXmlString(title));
  const normalizedImages = Array.isArray(slideImages) ? slideImages.map(normalizeSlideImage) : [];
  const hasImages = normalizedImages.some(Boolean);
  const slideSize = resolveSlideSize(safePages);
  const now = new Date().toISOString();
  const entries = [];

  const ctSlides = [];
  const ctNotes = [];
  const sldIds = [];
  const presRels = [];
  for (let i = 1; i <= safePages.length; i++) {
    ctSlides.push(`\n  <Override PartName="/ppt/slides/slide${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`);
    if (normalizedImages[i - 1]) {
      ctNotes.push(`\n  <Override PartName="/ppt/notesSlides/notesSlide${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`);
    }
    sldIds.push(`<p:sldId id="${255 + i}" r:id="rIdSlide${i}"/>`);
    presRels.push(`\n  <Relationship Id="rIdSlide${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i}.xml"/>`);
  }

  entries.push({
    name: '[Content_Types].xml',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>${hasImages ? '\n  <Default Extension="jpg" ContentType="image/jpeg"/>' : ''}
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>${ctSlides.join('')}${ctNotes.join('')}
</Types>`,
  });
  entries.push({
    name: '_rels/.rels',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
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
  <cp:lastModifiedBy>ParisarLekhan</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`,
  });
  entries.push({
    name: 'docProps/app.xml',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>ParisarLekhan Document Converter</Application>
  <Slides>${safePages.length}</Slides>
</Properties>`,
  });
  entries.push({ name: 'ppt/theme/theme1.xml', data: THEME_XML });
  entries.push({
    name: 'ppt/slideMasters/slideMaster1.xml',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`,
  });
  entries.push({
    name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rIdTheme" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`,
  });
  entries.push({
    name: 'ppt/slideLayouts/slideLayout1.xml',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`,
  });
  entries.push({
    name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`,
  });
  entries.push({
    name: 'ppt/presentation.xml',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rIdMaster1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIds.join('')}</p:sldIdLst>
  <p:sldSz cx="${slideSize.cx}" cy="${slideSize.cy}"${slideSize.typeAttr}/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`,
  });
  entries.push({
    name: 'ppt/_rels/presentation.xml.rels',
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdMaster1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>${presRels.join('')}
</Relationships>`,
  });

  const padX = Math.round(slideSize.cx * 0.065);
  const contentW = slideSize.cx - padX * 2;
  const titleY = Math.round(slideSize.cy * 0.08);
  const titleH = Math.round(slideSize.cy * 0.16);
  const bodyTop = titleY + titleH + Math.round(slideSize.cy * 0.03);
  const bodyBottom = slideSize.cy - Math.round(slideSize.cy * 0.07);
  const bodyAvailH = Math.max(914400, bodyBottom - bodyTop);

  for (let i = 1; i <= safePages.length; i++) {
    const page = safePages[i - 1];
    const blocks = Array.isArray(page?.blocks) ? page.blocks : [];
    const bgImg = normalizedImages[i - 1] || null;
    const shapesChunks = [];
    let shapeId = 2;

    if (bgImg) {
      // Best layout mode: crisp aspect-ratio-preserved slide image with zero doubled text overlays.
      // Extracted editable text is attached cleanly in PowerPoint Speaker Notes instead.
      entries.push({ name: `ppt/media/slide${i}.jpg`, data: bgImg.bytes, level: 0 });
      entries.push({
        name: `ppt/notesSlides/notesSlide${i}.xml`,
        data: buildNotesSlideXml(extractPlainTextLines(blocks), i),
      });
      entries.push({
        name: `ppt/notesSlides/_rels/notesSlide${i}.xml.rels`,
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdSlide" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="../slides/slide${i}.xml"/>
</Relationships>`,
      });
      entries.push({
        name: `ppt/slides/_rels/slide${i}.xml.rels`,
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdLayout1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rIdBg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/slide${i}.jpg"/>
  <Relationship Id="rIdNotes" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide${i}.xml"/>
</Relationships>`,
      });

      const rect = computeContainRect(bgImg.width, bgImg.height, slideSize.cx, slideSize.cy);
      shapesChunks.push(
        `<p:pic><p:nvPicPr><p:cNvPr id="${shapeId++}" name="Slide Image ${i}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rIdBg"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${rect.x}" y="${rect.y}"/><a:ext cx="${rect.cx}" cy="${rect.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`
      );
    } else {
      // Fast mode: 100% pure native editable shapes & tables (zero <a:blipFill>)
      entries.push({
        name: `ppt/slides/_rels/slide${i}.xml.rels`,
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdLayout1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`,
      });

      let titleText = '';
      const contentParagraphs = [];
      const tables = [];
      let orderedIdx = 0;

      for (const block of blocks) {
        if (block.type === 'heading' && !titleText) {
          titleText = block.text;
          orderedIdx = 0;
        } else if (block.type === 'heading') {
          orderedIdx = 0;
          contentParagraphs.push({ text: block.text, isHeading: true });
        } else if (block.type === 'list_item') {
          if (block.listType === 'ordered') {
            orderedIdx++;
            contentParagraphs.push({ text: `${orderedIdx}. ${block.text}`, isList: true });
          } else {
            orderedIdx = 0;
            contentParagraphs.push({ text: `• ${block.text}`, isList: true });
          }
        } else if (block.type === 'paragraph') {
          orderedIdx = 0;
          contentParagraphs.push({ text: block.text });
        } else if (block.type === 'table' && Array.isArray(block.rows) && block.rows.length > 0) {
          orderedIdx = 0;
          tables.push(block.rows);
        }
      }

      if (!titleText && contentParagraphs.length > 0) {
        titleText = contentParagraphs.shift().text;
      }

      if (titleText) {
        const titleFontSz = titleText.length > 60 ? 2200 : 2800;
        shapesChunks.push(
          `<p:sp><p:nvSpPr><p:cNvPr id="${shapeId++}" name="Title"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${padX}" y="${titleY}"/><a:ext cx="${contentW}" cy="${titleH}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="square" anchor="b"/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="${titleFontSz}" b="1"><a:solidFill><a:srgbClr val="111827"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${escapeXml(sanitizeXmlString(titleText))}</a:t></a:r></a:p></p:txBody></p:sp>`
        );
      }

      const hasTables = tables.length > 0;
      const textBoxH = hasTables ? Math.round(bodyAvailH * 0.45) : bodyAvailH;
      if (contentParagraphs.length > 0) {
        const pTags = contentParagraphs.map((cp) => {
          const boldAttr = cp.isHeading ? ' b="1"' : '';
          const sz = cp.isHeading ? '1700' : '1400';
          const spcBef = cp.isHeading ? '<a:spcBef><a:spcPts val="800"/></a:spcBef>' : '';
          const color = cp.isHeading ? '111827' : '374151';
          return `<a:p><a:pPr marL="0" indent="0">${spcBef}<a:spcAft><a:spcPts val="400"/></a:spcAft></a:pPr><a:r><a:rPr lang="en-US" sz="${sz}"${boldAttr}><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${escapeXml(sanitizeXmlString(cp.text))}</a:t></a:r></a:p>`;
        });
        shapesChunks.push(
          `<p:sp><p:nvSpPr><p:cNvPr id="${shapeId++}" name="Content"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${padX}" y="${bodyTop}"/><a:ext cx="${contentW}" cy="${textBoxH}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="square" anchor="t"/><a:lstStyle/>${pTags.join('')}</p:txBody></p:sp>`
        );
      }

      if (hasTables) {
        const tableTop = contentParagraphs.length > 0
          ? bodyTop + textBoxH + Math.round(slideSize.cy * 0.03)
          : bodyTop;
        const tableAvailH = Math.max(400000, bodyBottom - tableTop);
        const slotH = Math.floor(tableAvailH / tables.length);
        for (let t = 0; t < tables.length; t++) {
          shapesChunks.push(
            buildNativeTableShape(
              tables[t],
              shapeId++,
              padX,
              tableTop + t * slotH,
              contentW,
              Math.max(300000, slotH - 100000)
            )
          );
        }
      }
    }

    entries.push({
      name: `ppt/slides/slide${i}.xml`,
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shapesChunks.join('')}</p:spTree></p:cSld>
</p:sld>`,
    });
  }

  return entries;
}

export async function buildPptxBytes(pages, options = {}) {
  return buildStreamingZipBytes(buildPptxEntries(pages, options));
}

export async function buildPptxPackage(pages, options = {}) {
  const bytes = await buildPptxBytes(pages, options);
  return new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}
