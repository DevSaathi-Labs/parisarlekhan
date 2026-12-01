'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * Converts browser client coordinates (e.g. PointerEvent clientX/clientY) into the
 * canvas container's logical CSS coordinate space, accounting for bounding-rect offsets
 * (scroll + viewport position), CSS display scaling vs logical bounds, and optional zoom.
 *
 * @param {Object} params
 * @param {number} params.clientX
 * @param {number} params.clientY
 * @param {{ left: number, top: number, width: number, height: number }} params.rect
 * @param {{ width: number, height: number }} [params.logicalBounds]
 * @param {number} [params.zoom=1]
 * @returns {{ x: number, y: number }} Logical CSS coordinates.
 */
export function clientPointToLogicalCssPoint({
  clientX,
  clientY,
  rect,
  logicalBounds,
  zoom = 1,
}) {
  const safeZoom = zoom > 0 ? zoom : 1;
  const offsetX = (clientX ?? 0) - (rect?.left ?? 0);
  const offsetY = (clientY ?? 0) - (rect?.top ?? 0);

  const hasRectWidth = rect && rect.width > 0;
  const hasRectHeight = rect && rect.height > 0;
  const hasLogicalWidth = logicalBounds && logicalBounds.width > 0;
  const hasLogicalHeight = logicalBounds && logicalBounds.height > 0;

  const scaleX = hasRectWidth && hasLogicalWidth
    ? logicalBounds.width / rect.width
    : 1 / safeZoom;
  const scaleY = hasRectHeight && hasLogicalHeight
    ? logicalBounds.height / rect.height
    : 1 / safeZoom;

  return {
    x: offsetX * scaleX,
    y: offsetY * scaleY,
  };
}

/**
 * Converts a logical CSS point to canvas backing-store pixels using devicePixelRatio or
 * explicit backing dimensions.
 *
 * @param {Object} params
 * @param {number} params.x
 * @param {number} params.y
 * @param {number} [params.dpr=1]
 * @param {number} [params.logicalWidth]
 * @param {number} [params.logicalHeight]
 * @param {number} [params.backingWidth]
 * @param {number} [params.backingHeight]
 * @returns {{ x: number, y: number }}
 */
export function logicalCssPointToBackingPixels({
  x,
  y,
  dpr = 1,
  logicalWidth,
  logicalHeight,
  backingWidth,
  backingHeight,
}) {
  const safeDpr = dpr > 0 ? dpr : 1;
  const ratioX = backingWidth > 0 && logicalWidth > 0 ? backingWidth / logicalWidth : safeDpr;
  const ratioY = backingHeight > 0 && logicalHeight > 0 ? backingHeight / logicalHeight : safeDpr;

  return {
    x: Math.round(x * ratioX),
    y: Math.round(y * ratioY),
  };
}

/**
 * Clamps a 2D point within [0..bounds.width, 0..bounds.height].
 *
 * @param {{ x: number, y: number, width: number, height: number }} params
 * @returns {{ x: number, y: number }}
 */
export function clampPointToBounds({ x, y, width, height }) {
  const maxW = Math.max(0, Number(width) || 0);
  const maxH = Math.max(0, Number(height) || 0);
  return {
    x: Math.max(0, Math.min(maxW, Number(x) || 0)),
    y: Math.max(0, Math.min(maxH, Number(y) || 0)),
  };
}

/**
 * Normalizes a drag selection between any two points (handles negative/reverse drags)
 * and clamps to canvas logical bounds.
 *
 * @param {Object} params
 * @param {{ x: number, y: number }} params.origin
 * @param {{ x: number, y: number }} params.current
 * @param {{ width: number, height: number }} params.bounds
 * @param {number} [params.minSize=15]
 * @returns {{ rect: { x: number, y: number, width: number, height: number }, isZeroArea: boolean, meetsMinSize: boolean }}
 */
export function normalizeSelectionRect({ origin, current, bounds, minSize = 15 }) {
  const clampedOrigin = clampPointToBounds({
    x: origin?.x ?? 0,
    y: origin?.y ?? 0,
    width: bounds?.width ?? 0,
    height: bounds?.height ?? 0,
  });
  const clampedCurrent = clampPointToBounds({
    x: current?.x ?? 0,
    y: current?.y ?? 0,
    width: bounds?.width ?? 0,
    height: bounds?.height ?? 0,
  });

  const left = Math.min(clampedOrigin.x, clampedCurrent.x);
  const top = Math.min(clampedOrigin.y, clampedCurrent.y);
  const width = Math.abs(clampedCurrent.x - clampedOrigin.x);
  const height = Math.abs(clampedCurrent.y - clampedOrigin.y);

  return {
    rect: {
      x: Math.round(left),
      y: Math.round(top),
      width: Math.round(width),
      height: Math.round(height),
    },
    isZeroArea: width <= 0 || height <= 0,
    meetsMinSize: width > minSize && height > minSize,
  };
}

/**
 * Clamps an arbitrary selection rectangle within canvas logical bounds.
 *
 * @param {Object} params
 * @param {{ x: number, y: number, width: number, height: number }} params.rect
 * @param {{ width: number, height: number }} params.bounds
 * @param {number} [params.minSize=1]
 * @returns {{ x: number, y: number, width: number, height: number }}
 */
export function clampSelectionRect({ rect, bounds, minSize = 1 }) {
  const boundW = Math.max(0, Math.round(Number(bounds?.width) || 0));
  const boundH = Math.max(0, Math.round(Number(bounds?.height) || 0));

  if (boundW === 0 || boundH === 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }

  const safeMinW = Math.min(minSize, boundW);
  const safeMinH = Math.min(minSize, boundH);

  const rawX = Math.round(Number.isFinite(rect?.x) ? rect.x : 0);
  const rawY = Math.round(Number.isFinite(rect?.y) ? rect.y : 0);
  const x = Math.max(0, Math.min(boundW - safeMinW, rawX));
  const y = Math.max(0, Math.min(boundH - safeMinH, rawY));

  const rawW = Math.round(Number.isFinite(rect?.width) ? rect.width : boundW);
  const rawH = Math.round(Number.isFinite(rect?.height) ? rect.height : boundH);
  const width = Math.max(safeMinW, Math.min(boundW - x, rawW));
  const height = Math.max(safeMinH, Math.min(boundH - y, rawH));

  return { x, y, width, height };
}

/**
 * Proportionally rescales a selection rectangle when display bounds change on resize.
 *
 * @param {Object} params
 * @param {{ x: number, y: number, width: number, height: number }} params.rect
 * @param {{ width: number, height: number }} params.fromBounds
 * @param {{ width: number, height: number }} params.toBounds
 * @param {number} [params.minSize=1]
 * @returns {{ x: number, y: number, width: number, height: number }}
 */
export function scaleSelectionRect({ rect, fromBounds, toBounds, minSize = 1 }) {
  if (!fromBounds?.width || !fromBounds?.height || !toBounds?.width || !toBounds?.height) {
    return clampSelectionRect({ rect, bounds: toBounds, minSize });
  }

  const ratioX = toBounds.width / fromBounds.width;
  const ratioY = toBounds.height / fromBounds.height;

  return clampSelectionRect({
    rect: {
      x: rect.x * ratioX,
      y: rect.y * ratioY,
      width: rect.width * ratioX,
      height: rect.height * ratioY,
    },
    bounds: toBounds,
    minSize,
  });
}

/**
 * Computes a default inset selection rectangle inside given bounds.
 *
 * @param {{ width: number, height: number }} bounds
 * @param {number} [insetRatio=0.08]
 * @returns {{ x: number, y: number, width: number, height: number }}
 */
export function createInsetSelectionRect(bounds, insetRatio = 0.08) {
  const width = Number(bounds?.width) || 0;
  const height = Number(bounds?.height) || 0;
  if (width <= 0 || height <= 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }

  const insetX = width * insetRatio;
  const insetY = height * insetRatio;
  return {
    x: Math.round(insetX),
    y: Math.round(insetY),
    width: Math.round(width - insetX * 2),
    height: Math.round(height - insetY * 2),
  };
}

/**
 * Reusable React hook for pointer-based crop/selection box interactions on a scaled canvas container.
 * Uses Pointer Events (touch + mouse + pen) with pointer capture and Strict Mode cleanup.
 *
 * @param {Object} [options]
 * @param {{ width: number, height: number }} [options.bounds={ width: 0, height: 0 }]
 * @param {number} [options.zoom=1]
 * @param {number} [options.minSelectionSize=15]
 * @param {number} [options.defaultInsetRatio=0.08]
 */
export function useCanvasCrop({
  bounds = { width: 0, height: 0 },
  zoom = 1,
  minSelectionSize = 15,
  defaultInsetRatio = 0.08,
} = {}) {
  const boundW = Math.max(0, Number(bounds?.width) || 0);
  const boundH = Math.max(0, Number(bounds?.height) || 0);

  const containerRef = useRef(null);
  const [selection, setSelectionState] = useState({ x: 20, y: 20, width: 300, height: 400 });
  const [isDragging, setIsDragging] = useState(false);

  const activePointerIdRef = useRef(null);
  const dragOriginRef = useRef(null);
  const preDragSelectionRef = useRef(null);
  const selectionRef = useRef(selection);
  const boundsRef = useRef({ width: boundW, height: boundH });
  const prevBoundsRef = useRef({ width: boundW, height: boundH });

  boundsRef.current = { width: boundW, height: boundH };

  useEffect(() => {
    selectionRef.current = selection;
  }, [selection]);

  // Keep selection clamped and proportional when bounds resize between interactions
  useEffect(() => {
    const prev = prevBoundsRef.current;
    prevBoundsRef.current = { width: boundW, height: boundH };

    if (boundW <= 0 || boundH <= 0) return;
    if (prev.width > 0 && prev.height > 0 && (prev.width !== boundW || prev.height !== boundH)) {
      setSelectionState((curr) =>
        scaleSelectionRect({
          rect: curr,
          fromBounds: prev,
          toBounds: { width: boundW, height: boundH },
          minSize: minSelectionSize,
        })
      );
    }
  }, [boundW, boundH, minSelectionSize]);

  const setSelection = useCallback((nextOrUpdater) => {
    setSelectionState((prev) => {
      const candidate = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      const currentBounds = boundsRef.current;
      if (currentBounds.width > 0 && currentBounds.height > 0) {
        return clampSelectionRect({ rect: candidate, bounds: currentBounds, minSize: 1 });
      }
      return candidate;
    });
  }, []);

  const resetToFullBounds = useCallback((targetBounds) => {
    const b = targetBounds || boundsRef.current;
    if (!b?.width || !b?.height) return;
    setSelectionState({
      x: 0,
      y: 0,
      width: Math.round(b.width),
      height: Math.round(b.height),
    });
  }, []);

  const resetToDefaultInset = useCallback(
    (targetBounds) => {
      const b = targetBounds || boundsRef.current;
      if (!b?.width || !b?.height) return;
      setSelectionState(createInsetSelectionRect(b, defaultInsetRatio));
    },
    [defaultInsetRatio]
  );

  const endDragSession = useCallback((restorePrevious = false) => {
    activePointerIdRef.current = null;
    dragOriginRef.current = null;
    setIsDragging(false);

    if (restorePrevious && preDragSelectionRef.current) {
      setSelectionState(preDragSelectionRef.current);
    }
    preDragSelectionRef.current = null;
  }, []);

  // Global pointerup / pointercancel guard active only while dragging
  useEffect(() => {
    if (!isDragging || typeof window === 'undefined') return undefined;

    const handleWindowPointerUp = (e) => {
      if (activePointerIdRef.current === null || e.pointerId === activePointerIdRef.current) {
        endDragSession(false);
      }
    };

    const handleWindowPointerCancel = (e) => {
      if (activePointerIdRef.current === null || e.pointerId === activePointerIdRef.current) {
        endDragSession(true);
      }
    };

    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerCancel);

    return () => {
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerCancel);
    };
  }, [isDragging, endDragSession]);

  // Clean up drag state cleanly on unmount / React Strict Mode teardown
  useEffect(() => {
    return () => {
      activePointerIdRef.current = null;
      dragOriginRef.current = null;
    };
  }, []);

  const getLogicalPointFromEvent = useCallback(
    (e) => {
      if (!containerRef.current) return null;
      const rect = containerRef.current.getBoundingClientRect();
      return clientPointToLogicalCssPoint({
        clientX: e.clientX,
        clientY: e.clientY,
        rect,
        logicalBounds: boundsRef.current,
        zoom,
      });
    },
    [zoom]
  );

  const onPointerDown = useCallback(
    (e) => {
      if (!containerRef.current) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (activePointerIdRef.current !== null) return;

      const point = getLogicalPointFromEvent(e);
      if (!point) return;

      const currentBounds = boundsRef.current;
      activePointerIdRef.current = e.pointerId ?? 'mouse';
      preDragSelectionRef.current = selectionRef.current;
      dragOriginRef.current = clampPointToBounds({
        x: point.x,
        y: point.y,
        width: currentBounds.width,
        height: currentBounds.height,
      });

      if (typeof e.currentTarget?.setPointerCapture === 'function' && e.pointerId !== undefined) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic/unsupported pointer capture errors
        }
      }

      setIsDragging(true);
    },
    [getLogicalPointFromEvent]
  );

  const onPointerMove = useCallback(
    (e) => {
      if (activePointerIdRef.current === null || !dragOriginRef.current) return;
      if (e.pointerId !== undefined && activePointerIdRef.current !== e.pointerId) return;

      const point = getLogicalPointFromEvent(e);
      if (!point) return;

      const normalized = normalizeSelectionRect({
        origin: dragOriginRef.current,
        current: point,
        bounds: boundsRef.current,
        minSize: minSelectionSize,
      });

      if (!normalized.isZeroArea && normalized.meetsMinSize) {
        setSelectionState(normalized.rect);
      }
    },
    [minSelectionSize, getLogicalPointFromEvent]
  );

  const onPointerUp = useCallback(
    (e) => {
      if (activePointerIdRef.current === null) return;
      if (e.pointerId !== undefined && activePointerIdRef.current !== e.pointerId) return;

      if (typeof e.currentTarget?.releasePointerCapture === 'function' && e.pointerId !== undefined) {
        try {
          if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Safe ignore
        }
      }

      endDragSession(false);
    },
    [endDragSession]
  );

  const onPointerCancel = useCallback(
    (e) => {
      if (activePointerIdRef.current === null) return;
      if (e.pointerId !== undefined && activePointerIdRef.current !== e.pointerId) return;
      endDragSession(true);
    },
    [endDragSession]
  );

  const onLostPointerCapture = useCallback(
    (e) => {
      if (activePointerIdRef.current === null) return;
      if (e.pointerId !== undefined && activePointerIdRef.current !== e.pointerId) return;
      endDragSession(false);
    },
    [endDragSession]
  );

  return {
    containerRef,
    selection,
    setSelection,
    isDragging,
    resetToFullBounds,
    resetToDefaultInset,
    cancelDrag: () => endDragSession(true),
    pointerProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onLostPointerCapture,
    },
  };
}
