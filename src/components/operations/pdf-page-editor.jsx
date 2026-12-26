'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { getPdfjs } from '@/utils/pdf-loader.js';
import { inspectPdfStructure } from '@/utils/file-validator.js';
import { parsePageSelection } from '@/utils/page-selection.js';
import { measureAsync } from '@/utils/perf.js';

const MAX_LRU_PAGES = 10;

class PageBitmapLru {
  constructor(max = MAX_LRU_PAGES) {
    this.max = max;
    this.map = new Map();
  }

  get(pageNumber) {
    if (!this.map.has(pageNumber)) return null;
    const entry = this.map.get(pageNumber);
    this.map.delete(pageNumber);
    this.map.set(pageNumber, entry);
    return entry;
  }

  set(pageNumber, entry) {
    if (this.map.has(pageNumber)) {
      const prev = this.map.get(pageNumber);
      if (prev.bitmap && typeof prev.bitmap.close === 'function' && prev.bitmap !== entry.bitmap) {
        prev.bitmap.close();
      }
      this.map.delete(pageNumber);
    } else if (this.map.size >= this.max) {
      const oldestKey = this.map.keys().next().value;
      const evicted = this.map.get(oldestKey);
      if (evicted?.bitmap && typeof evicted.bitmap.close === 'function') {
        evicted.bitmap.close();
      }
      this.map.delete(oldestKey);
    }
    this.map.set(pageNumber, entry);
  }

  clear() {
    for (const entry of this.map.values()) {
      if (entry?.bitmap && typeof entry.bitmap.close === 'function') {
        entry.bitmap.close();
      }
    }
    this.map.clear();
  }
}

function VirtualizedPageLayers({
  doc,
  pageNumber,
  isInWindow,
  isSelected,
  lruCache,
  pageOverlays,
  selectedOverlayId,
  onSelectPage,
  onUpdateOverlayPosition,
}) {
  const pdfCanvasRef = useRef(null);
  const annCanvasRef = useRef(null);
  const [dims, setDims] = useState({ width: 520, height: 735 });

  // Layer 1: pdf.js page render with LRU bitmap cache (max 10 pages)
  useEffect(() => {
    if (!isInWindow || !doc) return;
    let cancelled = false;
    let renderTask = null;
    let pageRef = null;

    async function paintPdfLayer() {
      const canvas = pdfCanvasRef.current;
      if (!canvas) return;

      const cached = lruCache.get(pageNumber);
      if (cached) {
        canvas.width = cached.width;
        canvas.height = cached.height;
        setDims({ width: cached.width, height: cached.height });
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(cached.bitmap, 0, 0);
        return;
      }

      try {
        pageRef = await doc.getPage(pageNumber);
        if (cancelled) return;
        const baseVp = pageRef.getViewport({ scale: 1 });
        const scale = Math.min(1.5, 560 / baseVp.width);
        const viewport = pageRef.getViewport({ scale });
        const w = Math.max(1, Math.round(viewport.width));
        const h = Math.max(1, Math.round(viewport.height));

        canvas.width = w;
        canvas.height = h;
        setDims({ width: w, height: h });

        const ctx = canvas.getContext('2d');
        renderTask = pageRef.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
        if (cancelled) return;

        let bitmap = null;
        if (typeof createImageBitmap === 'function') {
          bitmap = await createImageBitmap(canvas);
        } else if (typeof document !== 'undefined') {
          const off = document.createElement('canvas');
          off.width = w;
          off.height = h;
          off.getContext('2d')?.drawImage(canvas, 0, 0);
          bitmap = off;
        }
        if (bitmap && !cancelled) {
          lruCache.set(pageNumber, { bitmap, width: w, height: h });
        } else if (bitmap && typeof bitmap.close === 'function') {
          bitmap.close();
        }
      } catch (err) {
        if (!cancelled && err?.name !== 'RenderingCancelledException') {
          // Safe ignore transient cancellation
        }
      } finally {
        pageRef?.cleanup?.();
      }
    }

    paintPdfLayer();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // Ignore
      }
    };
  }, [doc, pageNumber, isInWindow, lruCache]);

  // Layer 2: Separate annotation vector overlay canvas (never re-renders pdf.js)
  useEffect(() => {
    if (!isInWindow) return;
    const canvas = annCanvasRef.current;
    if (!canvas) return;
    canvas.width = dims.width;
    canvas.height = dims.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, dims.width, dims.height);

    for (const ov of pageOverlays) {
      const cx = (dims.width * Math.max(0, Math.min(100, Number(ov.xPercent) ?? 50))) / 100;
      const cy = dims.height * (1 - Math.max(0, Math.min(100, Number(ov.yPercent) ?? 50)) / 100);

      ctx.save();
      ctx.globalAlpha = Math.max(0.05, Math.min(1.0, Number(ov.opacity) ?? 1.0));
      ctx.translate(cx, cy);
      if (ov.rotation) {
        ctx.rotate((-Number(ov.rotation) * Math.PI) / 180);
      }

      if (ov.type === 'redact') {
        const rw = (dims.width * Math.max(1, Math.min(100, Number(ov.widthPercent) || 25))) / 100;
        const rh = (dims.height * Math.max(1, Math.min(100, Number(ov.heightPercent) || 8))) / 100;
        ctx.globalAlpha = 1.0;
        ctx.fillStyle = ov.colorHex || '#000000';
        ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
        ctx.strokeStyle = ov.id === selectedOverlayId ? '#ef4444' : '#ffffff';
        ctx.lineWidth = ov.id === selectedOverlayId ? 2 : 1;
        ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);
      } else if (ov.type === 'text' && ov.text) {
        const fontPx = Math.max(10, Math.round((Number(ov.fontSize) || 16) * (dims.width / 595)));
        ctx.font = `600 ${fontPx}px Helvetica, Arial, sans-serif`;
        ctx.fillStyle = ov.colorHex || '#000000';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ov.text, 0, 0);
      } else if (ov.type === 'image') {
        const rw = dims.width * Math.max(0.05, Math.min(0.9, Number(ov.scale) || 0.25));
        const rh = rw * 0.65;
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);
        ctx.fillStyle = 'rgba(2, 132, 199, 0.12)';
        ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
      }
      ctx.restore();
    }
  }, [isInWindow, dims, pageOverlays, selectedOverlayId]);

  const handleCanvasClick = (e) => {
    onSelectPage(pageNumber);
    if (!selectedOverlayId || !onUpdateOverlayPosition || !annCanvasRef.current) return;
    const rect = annCanvasRef.current.getBoundingClientRect();
    const xPct = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const yPct = Math.round((1 - (e.clientY - rect.top) / rect.height) * 100);
    onUpdateOverlayPosition(selectedOverlayId, Math.max(0, Math.min(100, xPct)), Math.max(0, Math.min(100, yPct)));
  };

  return (
    <div
      data-page-number={pageNumber}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '0.75rem',
        borderRadius: '0.5rem',
        border: isSelected ? '2px solid var(--color-primary, #0284c7)' : '1px solid var(--color-border, #e2e8f0)',
        background: 'var(--color-bg-surface, #ffffff)',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: `${Math.min(dims.width, 520)}px`,
          aspectRatio: `${dims.width} / ${dims.height}`,
          background: '#f8fafc',
          overflow: 'hidden',
          cursor: selectedOverlayId ? 'crosshair' : 'pointer',
        }}
        onClick={handleCanvasClick}
      >
        {isInWindow ? (
          <>
            <canvas
              ref={pdfCanvasRef}
              aria-label={`PDF page ${pageNumber} background`}
              style={{ display: 'block', width: '100%', height: '100%' }}
            />
            <canvas
              ref={annCanvasRef}
              aria-label={`PDF page ${pageNumber} annotation layer`}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'auto',
              }}
            />
          </>
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8',
              fontSize: '0.875rem',
            }}
          >
            Page {pageNumber} (virtualized)
          </div>
        )}
      </div>
      <span style={{ marginTop: '0.35rem', fontSize: '0.75rem', color: 'var(--ds-text-secondary)', fontWeight: isSelected ? 700 : 500 }}>
        Page {pageNumber}
      </span>
    </div>
  );
}

/**
 * Virtualized layered PDF Page Editor:
 * - Separate PDF render canvas and vector annotation overlay canvas
 * - Renders only visible page(s) + 1 neighbour via IntersectionObserver
 * - LRU bitmap cache (max 10 pages)
 */
export function PdfPageEditor({
  file,
  activePageNum,
  overlays,
  scope,
  rangeInput,
  selectedOverlayId,
  onLoadSuccess,
  onPageSelect,
  onUpdateOverlayPosition,
}) {
  const [doc, setDoc] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [error, setError] = useState(null);
  const [visiblePages, setVisiblePages] = useState(() => new Set([1]));
  const containerRef = useRef(null);
  const lruRef = useRef(new PageBitmapLru(MAX_LRU_PAGES));
  const onLoadSuccessRef = useRef(onLoadSuccess);

  useEffect(() => {
    onLoadSuccessRef.current = onLoadSuccess;
  }, [onLoadSuccess]);

  useEffect(() => {
    let cancelled = false;
    let currentDoc = null;
    const lru = lruRef.current;

    async function load() {
      if (!file) return;
      setError(null);
      setDoc(null);
      setPageCount(0);
      lru.clear();

      try {
        const buffer = await measureAsync('edit-pdf-preview', 'file_read', () => file.arrayBuffer(), { sizeBytes: file.size });
        if (cancelled) return;
        const pdfjs = await getPdfjs();
        if (cancelled) return;
        const inspection = await inspectPdfStructure(buffer, pdfjs);
        if (cancelled) {
          await inspection.doc?.destroy();
          return;
        }
        if (!inspection.isValid) {
          setError(inspection.error || 'Unable to inspect PDF.');
          return;
        }
        currentDoc = inspection.doc;
        setDoc(inspection.doc);
        setPageCount(inspection.pageCount);
        setVisiblePages(new Set([1]));
        onLoadSuccessRef.current?.(inspection.pageCount);
      } catch {
        if (!cancelled) setError('Failed to load PDF preview.');
      }
    }

    load();
    return () => {
      cancelled = true;
      lru.clear();
      currentDoc?.destroy?.();
    };
  }, [file]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || pageCount === 0 || typeof IntersectionObserver === 'undefined') return;

    const visibleSet = new Set([1]);
    const observer = new IntersectionObserver(
      (entries) => {
        let changed = false;
        for (const entry of entries) {
          const p = Number(entry.target.getAttribute('data-page-number'));
          if (!p) continue;
          if (entry.isIntersecting) {
            if (!visibleSet.has(p)) {
              visibleSet.add(p);
              changed = true;
            }
          } else if (visibleSet.has(p)) {
            visibleSet.delete(p);
            changed = true;
          }
        }
        if (changed) {
          setVisiblePages(new Set(visibleSet));
        }
      },
      { root: container, rootMargin: '120px 0px' }
    );

    const nodes = container.querySelectorAll('[data-page-number]');
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, [pageCount]);

  // Compute visible + 1 neighbour window
  const windowSet = useMemo(() => {
    const set = new Set();
    const addWithNeighbour = (p) => {
      if (p >= 1 && p <= pageCount) set.add(p);
      if (p - 1 >= 1) set.add(p - 1);
      if (p + 1 <= pageCount) set.add(p + 1);
    };
    for (const p of visiblePages) addWithNeighbour(p);
    addWithNeighbour(activePageNum);
    return set;
  }, [visiblePages, activePageNum, pageCount]);

  const targetPageSet = useMemo(() => {
    if (scope === 'current') return new Set([activePageNum]);
    if (scope === 'custom' && rangeInput.trim() && pageCount > 0) {
      try {
        return new Set(parsePageSelection(rangeInput, pageCount));
      } catch {
        return new Set();
      }
    }
    return null; // 'all'
  }, [scope, activePageNum, rangeInput, pageCount]);

  if (error) {
    return <div role="alert" style={{ color: 'var(--color-error)', padding: '1rem' }}>{error}</div>;
  }

  if (!doc) {
    return <div style={{ padding: '1rem', color: 'var(--ds-text-secondary)' }}>Loading layered page editor...</div>;
  }

  return (
    <div
      ref={containerRef}
      aria-label="Virtualized PDF Page Editor"
      style={{
        maxHeight: '540px',
        overflowY: 'auto',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
        gap: '1rem',
        padding: '0.75rem',
        background: '#f1f5f9',
        borderRadius: '0.5rem',
        border: '1px solid var(--color-border, #e2e8f0)',
      }}
    >
      {Array.from({ length: pageCount }, (_, i) => i + 1).map((pageNum) => {
        const pageOverlays = targetPageSet === null || targetPageSet.has(pageNum) ? overlays : [];
        return (
          <VirtualizedPageLayers
            key={pageNum}
            doc={doc}
            pageNumber={pageNum}
            isInWindow={windowSet.has(pageNum)}
            isSelected={pageNum === activePageNum}
            lruCache={lruRef.current}
            pageOverlays={pageOverlays}
            selectedOverlayId={selectedOverlayId}
            onSelectPage={onPageSelect}
            onUpdateOverlayPosition={onUpdateOverlayPosition}
          />
        );
      })}
    </div>
  );
}
