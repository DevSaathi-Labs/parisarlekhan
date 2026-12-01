import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import {
  clientPointToLogicalCssPoint,
  logicalCssPointToBackingPixels,
  clampPointToBounds,
  normalizeSelectionRect,
  clampSelectionRect,
  scaleSelectionRect,
  createInsetSelectionRect,
  useCanvasCrop,
} from '@/hooks/use-canvas-crop.js';
import { mapPreviewToPdfCoordinates } from '@/operations/crop.js';
import { CropWorkspace } from '@/components/operations/crop-workspace.jsx';
import { EditWorkspace } from '@/components/operations/edit-workspace.jsx';

globalThis.React = React;

describe('useCanvasCrop Pure Coordinate & Selection Geometry', () => {
  it('maps client coordinates accurately when CSS size equals backing-store size (1x DPR, origin 0,0)', () => {
    const point = clientPointToLogicalCssPoint({
      clientX: 120,
      clientY: 240,
      rect: { left: 0, top: 0, width: 450, height: 636 },
      logicalBounds: { width: 450, height: 636 },
    });

    expect(point).toEqual({ x: 120, y: 240 });

    const backing = logicalCssPointToBackingPixels({
      x: point.x,
      y: point.y,
      dpr: 1,
      logicalWidth: 450,
      logicalHeight: 636,
      backingWidth: 450,
      backingHeight: 636,
    });
    expect(backing).toEqual({ x: 120, y: 240 });
  });

  it('keeps logical CSS crop coordinates separate from high-DPI canvas backing-store pixels', () => {
    // Container is 400x600 CSS px, canvas backing store is 800x1200 (dpr = 2)
    const logicalPoint = clientPointToLogicalCssPoint({
      clientX: 250,
      clientY: 350,
      rect: { left: 50, top: 50, width: 400, height: 600 },
      logicalBounds: { width: 400, height: 600 },
    });
    expect(logicalPoint).toEqual({ x: 200, y: 300 });

    const backingPoint = logicalCssPointToBackingPixels({
      x: logicalPoint.x,
      y: logicalPoint.y,
      dpr: 2,
      logicalWidth: 400,
      logicalHeight: 600,
      backingWidth: 800,
      backingHeight: 1200,
    });
    expect(backingPoint).toEqual({ x: 400, y: 600 });

    // Verify downstream PDF point mapping still uses logical CSS viewport dims, NOT backing-store DPR pixels
    const pdfRect = mapPreviewToPdfCoordinates(
      { x: 200, y: 300, width: 100, height: 150 },
      { previewWidth: 400, previewHeight: 600, pdfWidth: 595, pdfHeight: 842 }
    );
    expect(pdfRect.x).toBeCloseTo(297.5, 2);
  });

  it('accounts for canvas bounding rectangle offsets (scroll and layout margins)', () => {
    const point = clientPointToLogicalCssPoint({
      clientX: 310,
      clientY: 520,
      rect: { left: 160, top: 220, width: 450, height: 636 },
      logicalBounds: { width: 450, height: 636 },
    });

    expect(point).toEqual({ x: 150, y: 300 });
  });

  it('handles CSS zoom / display scaling relative to logical surface dimensions', () => {
    // Logical canvas surface is 400x600, displayed zoomed 1.5x to 600x900 CSS rect
    const fromRectRatio = clientPointToLogicalCssPoint({
      clientX: 350,
      clientY: 500,
      rect: { left: 50, top: 50, width: 600, height: 900 },
      logicalBounds: { width: 400, height: 600 },
    });
    expect(fromRectRatio).toEqual({ x: 200, y: 300 });

    // Explicit zoom factor fallback when logicalBounds omitted
    const fromZoom = clientPointToLogicalCssPoint({
      clientX: 350,
      clientY: 500,
      rect: { left: 50, top: 50, width: 0, height: 0 },
      zoom: 1.5,
    });
    expect(fromZoom).toEqual({ x: 200, y: 300 });
  });

  it('normalizes drags from top-left to bottom-right', () => {
    const res = normalizeSelectionRect({
      origin: { x: 40, y: 60 },
      current: { x: 240, y: 360 },
      bounds: { width: 450, height: 600 },
      minSize: 15,
    });

    expect(res.isZeroArea).toBe(false);
    expect(res.meetsMinSize).toBe(true);
    expect(res.rect).toEqual({ x: 40, y: 60, width: 200, height: 300 });
  });

  it('normalizes drags from bottom-right to top-left (negative direction)', () => {
    const res = normalizeSelectionRect({
      origin: { x: 300, y: 400 },
      current: { x: 50, y: 100 },
      bounds: { width: 450, height: 600 },
      minSize: 15,
    });

    expect(res.isZeroArea).toBe(false);
    expect(res.meetsMinSize).toBe(true);
    expect(res.rect).toEqual({ x: 50, y: 100, width: 250, height: 300 });
  });

  it('clamps drags and points that extend outside canvas bounds', () => {
    expect(
      clampPointToBounds({ x: -35, y: 750, width: 450, height: 600 })
    ).toEqual({ x: 0, y: 600 });

    const res = normalizeSelectionRect({
      origin: { x: 100, y: 100 },
      current: { x: -50, y: 900 },
      bounds: { width: 450, height: 600 },
      minSize: 15,
    });

    expect(res.rect).toEqual({ x: 0, y: 100, width: 100, height: 500 });
  });

  it('detects zero-area and tiny accidental selections cleanly', () => {
    const zeroWidth = normalizeSelectionRect({
      origin: { x: 120, y: 100 },
      current: { x: 120, y: 250 },
      bounds: { width: 450, height: 600 },
      minSize: 15,
    });
    expect(zeroWidth.isZeroArea).toBe(true);
    expect(zeroWidth.meetsMinSize).toBe(false);

    const tooSmall = normalizeSelectionRect({
      origin: { x: 120, y: 100 },
      current: { x: 128, y: 108 },
      bounds: { width: 450, height: 600 },
      minSize: 15,
    });
    expect(tooSmall.isZeroArea).toBe(false);
    expect(tooSmall.meetsMinSize).toBe(false);
  });

  it('clamps and rescales selection rectangles cleanly on viewport resize during or between interactions', () => {
    const scaled = scaleSelectionRect({
      rect: { x: 40, y: 80, width: 200, height: 300 },
      fromBounds: { width: 400, height: 600 },
      toBounds: { width: 300, height: 450 },
      minSize: 15,
    });
    expect(scaled).toEqual({ x: 30, y: 60, width: 150, height: 225 });

    const clampedManual = clampSelectionRect({
      rect: { x: 380, y: -10, width: 200, height: 999 },
      bounds: { width: 400, height: 600 },
      minSize: 15,
    });
    expect(clampedManual).toEqual({ x: 380, y: 0, width: 20, height: 600 });

    const inset = createInsetSelectionRect({ width: 500, height: 500 }, 0.1);
    expect(inset).toEqual({ x: 50, y: 50, width: 400, height: 400 });
  });
});

describe('useCanvasCrop Hook Contract & Workspace Scope Separation', () => {
  it('exposes Pointer Events lifecycle props and crop actions without side effects', () => {
    let hookApi = null;
    function Probe() {
      hookApi = useCanvasCrop({ bounds: { width: 450, height: 636 } });
      return null;
    }

    renderToStaticMarkup(React.createElement(Probe));

    expect(hookApi).toBeDefined();
    expect(hookApi.containerRef).toBeDefined();
    expect(hookApi.isDragging).toBe(false);
    expect(typeof hookApi.setSelection).toBe('function');
    expect(typeof hookApi.resetToFullBounds).toBe('function');
    expect(typeof hookApi.resetToDefaultInset).toBe('function');
    expect(typeof hookApi.cancelDrag).toBe('function');
    expect(typeof hookApi.pointerProps.onPointerDown).toBe('function');
    expect(typeof hookApi.pointerProps.onPointerMove).toBe('function');
    expect(typeof hookApi.pointerProps.onPointerUp).toBe('function');
    expect(typeof hookApi.pointerProps.onPointerCancel).toBe('function');
    expect(typeof hookApi.pointerProps.onLostPointerCapture).toBe('function');

    // Pointer cancel / lost pointer capture can safely run even with no active drag
    expect(() => hookApi.pointerProps.onPointerCancel({ pointerId: 1 })).not.toThrow();
    expect(() => hookApi.pointerProps.onLostPointerCapture({ pointerId: 1 })).not.toThrow();
    expect(() => hookApi.cancelDrag()).not.toThrow();
  });

  it('renders CropWorkspace and preserves intentionally separate slider-based EditWorkspace', () => {
    const cropHtml = renderToStaticMarkup(React.createElement(CropWorkspace));
    expect(cropHtml).toContain('Select a PDF to adjust visual page crop boundaries with touch or mouse.');

    const editHtml = renderToStaticMarkup(React.createElement(EditWorkspace));
    expect(editHtml).toContain('Select a PDF to add text labels, stamps, notes, or images onto pages.');
  });
});
