/**
 * @fileoverview Worker-safe PDF resource analyzer and image stream recompressor.
 * Inspects indirect /Subtype /Image and /Type /Font objects, decodes /DCTDecode and
 * /FlateDecode (RGB/Gray, with PNG predictor support) streams, downscales to target DPI
 * via OffscreenCanvas, re-encodes as JPEG, and replaces streams in-place only when smaller.
 * Preserves 100% of selectable text, vector paths, annotations, and hyperlinks.
 */

import { PDFName, PDFRawStream, PDFNumber, PDFDict } from 'pdf-lib';
import { unzlibSync } from 'fflate';

export const COMPRESS_PRESETS = Object.freeze({
  low: { key: 'low', label: 'Low Compression (High Quality)', targetDpi: 150, quality: 0.8 },
  recommended: { key: 'recommended', label: 'Recommended (Balanced)', targetDpi: 110, quality: 0.65 },
  extreme: { key: 'extreme', label: 'Extreme Compression (Smallest Size)', targetDpi: 72, quality: 0.5 },
});

const MIN_RECOMPRESS_DIM = 64;
const MIN_RECOMPRESS_BYTES = 4096;

function getNum(dict, key) {
  const val = dict.get(PDFName.of(key));
  if (val && typeof val.asNumber === 'function') return val.asNumber();
  if (val && typeof val.value === 'function') return Number(val.value());
  return null;
}

function getNameStr(val) {
  if (!val) return '';
  if (typeof val.decodeText === 'function') return `/${val.decodeText()}`;
  return String(val);
}

function resolveFilterName(dict) {
  const f = dict.get(PDFName.of('Filter'));
  if (!f) return '';
  if (typeof f.asArray === 'function') {
    const arr = f.asArray();
    return arr.length === 1 ? getNameStr(arr[0]) : arr.map(getNameStr).join('+');
  }
  return getNameStr(f);
}

function resolveColorSpace(dict) {
  const cs = dict.get(PDFName.of('ColorSpace'));
  if (!cs) return '';
  if (typeof cs.asArray === 'function') {
    const arr = cs.asArray();
    return arr.length > 0 ? getNameStr(arr[0]) : '';
  }
  return getNameStr(cs);
}

/**
 * Unfilters PNG-predicted scanlines (Predictors 10-15) into raw RGB/Gray bytes.
 */
function unfilterPngRows(raw, width, height, channels) {
  const rowBytes = width * channels;
  const stride = rowBytes + 1;
  if (raw.length < stride * height) return raw;

  const out = new Uint8Array(rowBytes * height);
  for (let y = 0; y < height; y++) {
    const srcStart = y * stride;
    const dstStart = y * rowBytes;
    const filterType = raw[srcStart];

    for (let x = 0; x < rowBytes; x++) {
      const val = raw[srcStart + 1 + x];
      const a = x >= channels ? out[dstStart + x - channels] : 0;
      const b = y > 0 ? out[dstStart - rowBytes + x] : 0;
      const c = y > 0 && x >= channels ? out[dstStart - rowBytes + x - channels] : 0;

      let recon = val;
      if (filterType === 1) {
        recon = (val + a) & 0xff;
      } else if (filterType === 2) {
        recon = (val + b) & 0xff;
      } else if (filterType === 3) {
        recon = (val + ((a + b) >> 1)) & 0xff;
      } else if (filterType === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        recon = (val + pr) & 0xff;
      }
      out[dstStart + x] = recon;
    }
  }
  return out;
}

/**
 * Analyzes embedded images and fonts in a loaded PDFDocument.
 * @param {import('pdf-lib').PDFDocument} pdfDoc
 */
export function analyzePdfResources(pdfDoc) {
  const images = [];
  let fontCount = 0;
  let totalImageBytes = 0;

  for (const [ref, obj] of pdfDoc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFDict) {
      const type = getNameStr(obj.get(PDFName.of('Type')));
      if (type === '/Font') {
        fontCount++;
      }
      continue;
    }

    if (obj instanceof PDFRawStream) {
      const subtype = getNameStr(obj.dict.get(PDFName.of('Subtype')));
      if (subtype !== '/Image') continue;

      const width = getNum(obj.dict, 'Width') || 0;
      const height = getNum(obj.dict, 'Height') || 0;
      const bitsPerComponent = getNum(obj.dict, 'BitsPerComponent') || 8;
      const filter = resolveFilterName(obj.dict);
      const colorSpace = resolveColorSpace(obj.dict);
      const hasMask = Boolean(
        obj.dict.get(PDFName.of('SMask')) ||
          obj.dict.get(PDFName.of('Mask')) ||
          obj.dict.get(PDFName.of('ImageMask'))
      );
      const byteLength = obj.contents.byteLength;
      totalImageBytes += byteLength;

      const isSupportedFilter =
        filter === '/DCTDecode' ||
        (filter === '/FlateDecode' &&
          bitsPerComponent === 8 &&
          (colorSpace === '/DeviceRGB' || colorSpace === '/DeviceGray'));

      const isCompressible =
        !hasMask &&
        width >= MIN_RECOMPRESS_DIM &&
        height >= MIN_RECOMPRESS_DIM &&
        byteLength >= MIN_RECOMPRESS_BYTES &&
        isSupportedFilter;

      images.push({
        ref,
        stream: obj,
        width,
        height,
        bitsPerComponent,
        filter,
        colorSpace,
        hasMask,
        byteLength,
        isCompressible,
      });
    }
  }

  return {
    imageCount: images.length,
    fontCount,
    totalImageBytes,
    compressibleCount: images.filter((i) => i.isCompressible).length,
    images,
  };
}

async function decodeImageToBitmap(imgInfo) {
  const { stream, filter, width, height, colorSpace } = imgInfo;

  if (filter === '/DCTDecode') {
    const blob = new Blob([stream.contents], { type: 'image/jpeg' });
    return createImageBitmap(blob);
  }

  if (filter === '/FlateDecode') {
    let decompressed = unzlibSync(stream.contents);
    const channels = colorSpace === '/DeviceGray' ? 1 : 3;

    const decodeParms = stream.dict.get(PDFName.of('DecodeParms'));
    if (decodeParms && typeof decodeParms.get === 'function') {
      const predictor = getNum(decodeParms, 'Predictor') || 1;
      if (predictor >= 10) {
        decompressed = unfilterPngRows(decompressed, width, height, channels);
      }
    }

    const expectedLen = width * height * channels;
    if (decompressed.length < expectedLen) {
      return null;
    }

    const rgba = new Uint8ClampedArray(width * height * 4);
    if (channels === 3) {
      for (let i = 0, j = 0; i < width * height; i++, j += 3) {
        const dst = i * 4;
        rgba[dst] = decompressed[j];
        rgba[dst + 1] = decompressed[j + 1];
        rgba[dst + 2] = decompressed[j + 2];
        rgba[dst + 3] = 255;
      }
    } else {
      for (let i = 0; i < width * height; i++) {
        const g = decompressed[i];
        const dst = i * 4;
        rgba[dst] = g;
        rgba[dst + 1] = g;
        rgba[dst + 2] = g;
        rgba[dst + 3] = 255;
      }
    }

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    ctx.putImageData(new ImageData(rgba, width, height), 0, 0);
    return canvas;
  }

  return null;
}

async function recompressSingleImage(imgInfo, targetDpi, quality) {
  if (!imgInfo.isCompressible || typeof OffscreenCanvas === 'undefined') {
    return { replaced: false, savedBytes: 0 };
  }

  let source = null;
  try {
    source = await decodeImageToBitmap(imgInfo);
    if (!source) return { replaced: false, savedBytes: 0 };

    // Map target DPI against 11-inch letter page (792 pt) max edge
    const maxEdge = Math.round((targetDpi / 72) * 792);
    const scale = Math.min(1, maxEdge / Math.max(imgInfo.width, imgInfo.height));
    const targetW = Math.max(1, Math.round(imgInfo.width * scale));
    const targetH = Math.max(1, Math.round(imgInfo.height * scale));

    const outCanvas = new OffscreenCanvas(targetW, targetH);
    const ctx = outCanvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(source, 0, 0, targetW, targetH);

    const blob = await outCanvas.convertToBlob({ type: 'image/jpeg', quality });
    outCanvas.width = 0;
    outCanvas.height = 0;

    if (!blob || blob.size >= imgInfo.byteLength) {
      return { replaced: false, savedBytes: 0 };
    }

    const jpegBytes = new Uint8Array(await blob.arrayBuffer());
    const { stream } = imgInfo;
    stream.contents = jpegBytes;
    stream.dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
    stream.dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
    stream.dict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
    stream.dict.set(PDFName.of('Width'), PDFNumber.of(targetW));
    stream.dict.set(PDFName.of('Height'), PDFNumber.of(targetH));
    stream.dict.set(PDFName.of('Length'), PDFNumber.of(jpegBytes.byteLength));
    stream.dict.delete(PDFName.of('DecodeParms'));

    return { replaced: true, savedBytes: imgInfo.byteLength - jpegBytes.byteLength };
  } catch {
    return { replaced: false, savedBytes: 0 };
  } finally {
    if (source && typeof source.close === 'function') {
      try { source.close(); } catch { /* ignore */ }
    } else if (source && 'width' in source) {
      source.width = 0;
      source.height = 0;
    }
  }
}

/**
 * Strips document metadata and page thumbnails if requested.
 * @param {import('pdf-lib').PDFDocument} pdfDoc
 */
export function stripMetadataAndThumbnails(pdfDoc) {
  pdfDoc.setTitle('');
  pdfDoc.setAuthor('');
  pdfDoc.setSubject('');
  pdfDoc.setKeywords([]);
  pdfDoc.setCreator('');
  pdfDoc.setProducer('');
  pdfDoc.catalog?.delete(PDFName.of('Metadata'));
  if (pdfDoc.context?.trailerInfo?.Info) {
    delete pdfDoc.context.trailerInfo.Info;
  }
  for (const page of pdfDoc.getPages()) {
    page.node.delete(PDFName.of('Thumb'));
  }
}

/**
 * Recompresses eligible embedded images in parallel batches.
 */
export async function recompressPdfImages(pdfDoc, analysis, options = {}) {
  const { targetDpi = 110, quality = 0.65, concurrency = 4, onProgress } = options;
  const targets = analysis.images.filter((img) => img.isCompressible);

  let replacedCount = 0;
  let savedImageBytes = 0;

  for (let i = 0; i < targets.length; i += concurrency) {
    const batch = targets.slice(i, i + concurrency);
    const results = await Promise.all(
      batch.map((img) => recompressSingleImage(img, targetDpi, quality))
    );
    for (const r of results) {
      if (r.replaced) {
        replacedCount++;
        savedImageBytes += r.savedBytes;
      }
    }
    if (typeof onProgress === 'function') {
      onProgress(Math.min(targets.length, i + batch.length), targets.length);
    }
  }

  return { replacedCount, savedImageBytes };
}
