'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { OperationProgress } from '@/components/common/operation-progress.jsx';
import { processScannedFrameInWorker } from '@/operations/scanner.js';
import { imagesToPdf } from '@/operations/images-to-pdf.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './scan-workspace.module.css';

export function ScanWorkspace() {
  const [capturedPages, setCapturedPages] = useState([]); // Array<{ id, file, url, rotation }>
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);

  // Enhancement options
  const [filterMode, setFilterMode] = useState('color'); // 'color' | 'grayscale' | 'bw'
  const [brightness, setBrightness] = useState(0); // -50 to 50
  const [contrast, setContrast] = useState(0); // -50 to 50
  const [pageSize, setPageSize] = useState('A4'); // 'A4' | 'Letter' | 'Fit'

  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const abortRef = useRef(null);
  const capturedPagesRef = useRef([]);

  useEffect(() => {
    capturedPagesRef.current = capturedPages;
  }, [capturedPages]);

  // Clean up media streams and object URLs on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      capturedPagesRef.current.forEach((p) => {
        if (p.url) URL.revokeObjectURL(p.url);
      });
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    setError(null);

    if (!navigator?.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported by your browser. Select image files below.');
      return;
    }

    try {
      const constraints = {
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      const name = err?.name;
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError('Camera permission was denied. Allow camera access in your browser settings or select photos directly.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('No camera found on this device. Select image files below.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setCameraError('Camera is already in use by another application or browser tab. Close it or import photos directly.');
      } else if (name === 'OverconstrainedError') {
        setCameraError('Camera does not support the requested resolution or mode. Import photos directly below.');
      } else {
        setCameraError('Unable to start camera. Select image files below.');
      }
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const captureFrame = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;

    // Run edge detection preview & JPEG 0.75 encoding off main thread to keep capture UI at 60 fps
    const { file } = await processScannedFrameInWorker(video, {
      fileName: `scan_page_${capturedPages.length + 1}.jpg`,
      brightness,
      contrast,
      filterMode,
      rotation: 0,
      quality: 0.75,
      op: 'analyze-preview',
    });
    const url = URL.createObjectURL(file);

    setCapturedPages((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        file,
        url,
        rotation: 0,
      },
    ]);
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const newPages = files.map((file, idx) => ({
      id: String(Date.now() + idx),
      file,
      url: URL.createObjectURL(file),
      rotation: 0,
    }));

    setCapturedPages((prev) => [...prev, ...newPages]);
  };

  const movePage = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= capturedPages.length) return;
    setCapturedPages((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const rotatePage = (id) => {
    setCapturedPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
    );
  };

  const deletePage = (id) => {
    setCapturedPages((prev) => {
      const page = prev.find((p) => p.id === id);
      if (page?.url) URL.revokeObjectURL(page.url);
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleCompile = async () => {
    if (capturedPages.length === 0 || isProcessing) return;
    setError(null);

    try {
      concurrencyGuard.acquire('images-to-pdf');
    } catch (guardErr) {
      setError(guardErr.userMessage);
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      // Apply any per-page rotations in the scanner worker (JPEG quality 0.75)
      const finalFiles = await Promise.all(
        capturedPages.map(async (p) => {
          if (p.rotation !== 0) {
            const res = await processScannedFrameInWorker(p.file, {
              fileName: p.file.name,
              rotation: p.rotation,
              quality: 0.75,
              signal: controller.signal,
            });
            return res.file;
          }
          return p.file;
        })
      );

      const output = await imagesToPdf(finalFiles, {
        pageSize,
        orientation: 'portrait',
        margin: 15,
        signal: controller.signal,
        onProgress: (p) => setProgress(p?.percent ?? 0),
      });

      stopCamera();
      setResult(output);
    } catch (err) {
      setError(err.userMessage || err.message || 'Failed to compile scanned PDF.');
    } finally {
      abortRef.current = null;
      concurrencyGuard.release('images-to-pdf');
      setIsProcessing(false);
    }
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename="scanned_document.pdf"
        pageCount={result.pageCount}
        onReset={() => {
          stopCamera();
          capturedPages.forEach((p) => p.url && URL.revokeObjectURL(p.url));
          setCapturedPages([]);
          setResult(null);
        }}
      />
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.activeArea}>
        {/* Camera Viewport & Capture Section */}
        <div className={styles.cameraSection}>
          <div className={styles.videoWrapper}>
            <video
              ref={videoRef}
              className={styles.video}
              playsInline
              muted
              style={{ display: cameraActive ? 'block' : 'none' }}
            />
            {!cameraActive && (
              <div
                style={{
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#94a3b8',
                  padding: '1.5rem',
                  textAlign: 'center',
                  fontSize: '0.875rem',
                }}
              >
                Camera is off. Click &quot;Start Camera&quot; to capture assignment pages, or select saved photos below.
              </div>
            )}
          </div>

          <div className={styles.cameraControls}>
            {!cameraActive ? (
              <Button variant="primary" onClick={startCamera}>
                📷 Start Camera
              </Button>
            ) : (
              <>
                <button
                  type="button"
                  className={styles.captureBtn}
                  onClick={captureFrame}
                  title="Capture Page Photo"
                  aria-label="Capture Page Photo"
                >
                  📸
                </button>
                <Button variant="secondary" size="sm" onClick={stopCamera}>
                  Turn Off Camera
                </Button>
              </>
            )}

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '0.5rem 1rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid rgba(255, 255, 255, 0.24)',
                background: 'var(--ds-black)',
                color: 'var(--ds-white)',
                fontSize: '0.875rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              📁 Select Photos
              <input
                type="file"
                multiple
                accept="image/png, image/jpeg, image/webp"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />
            </label>
          </div>

          {cameraError && (
            <div style={{ color: '#f87171', fontSize: '0.8125rem', textAlign: 'center' }}>
              {cameraError}
            </div>
          )}
        </div>

        {/* Captured Pages Queue */}
        <div>
          <span style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--color-text-main)', display: 'block', marginBottom: '0.5rem' }}>
            Scanned Document Pages ({capturedPages.length})
          </span>

          {capturedPages.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', border: '1px dashed var(--color-border)', borderRadius: 'var(--radius-md)', color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
              No pages captured yet. Take photos using the camera above or select images from your device.
            </div>
          ) : (
            <div className={styles.pagesGrid}>
              {capturedPages.map((page, idx) => (
                <div key={page.id} className={styles.pageCard}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-primary)' }}>
                    Page #{idx + 1}
                  </span>

                  {/* Local blob URL preview cannot use Next.js image optimization */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={page.url}
                    alt={`Scanned page ${idx + 1}`}
                    className={styles.pageThumb}
                    style={{
                      transform: page.rotation ? `rotate(${page.rotation}deg)` : undefined,
                      transition: 'transform 0.2s ease',
                    }}
                  />

                  <div className={styles.cardControls}>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => movePage(idx, -1)}
                      disabled={idx === 0}
                      title="Move left"
                    >
                      ◀
                    </button>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => rotatePage(page.id)}
                      title="Rotate 90°"
                    >
                      ↻
                    </button>
                    <button
                      type="button"
                      className={styles.deleteBtn}
                      onClick={() => deletePage(page.id)}
                      title="Delete page"
                    >
                      ✕
                    </button>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => movePage(idx, 1)}
                      disabled={idx === capturedPages.length - 1}
                      title="Move right"
                    >
                      ▶
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Scanner Enhancement Settings */}
        <div className={styles.settingsPanel}>
          <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-main)' }}>
            Document Enhancement & Export Settings
          </span>

          <div className={styles.settingsGrid}>
            <div className={styles.settingField}>
              <label className={styles.label} htmlFor="scan-mode-filter">Scan Mode Filter:</label>
              <select
                id="scan-mode-filter"
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value)}
                className={styles.select}
              >
                <option value="color">Original Color</option>
                <option value="grayscale">Grayscale Enhancement</option>
                <option value="bw">High-Contrast B&amp;W Document</option>
              </select>
            </div>

            <div className={styles.settingField}>
              <label className={styles.label} htmlFor="scan-paper-size">Paper Size Preset:</label>
              <select
                id="scan-paper-size"
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value)}
                className={styles.select}
              >
                <option value="A4">Standard A4 (Portrait)</option>
                <option value="Letter">US Letter</option>
                <option value="Fit">Fit to Image Size</option>
              </select>
            </div>

            <div className={styles.settingField}>
              <label className={styles.label} htmlFor="scan-brightness">Brightness ({brightness}):</label>
              <input
                id="scan-brightness"
                type="range"
                min="-50"
                max="50"
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className={styles.slider}
              />
            </div>

            <div className={styles.settingField}>
              <label className={styles.label} htmlFor="scan-contrast">Contrast ({contrast}):</label>
              <input
                id="scan-contrast"
                type="range"
                min="-50"
                max="50"
                value={contrast}
                onChange={(e) => setContrast(Number(e.target.value))}
                className={styles.slider}
              />
            </div>
          </div>
        </div>

        {isProcessing && (
          <OperationProgress percent={progress} label="Compiling Scanned PDF..." onCancel={() => abortRef.current?.abort()} />
        )}

        {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

        <div className={styles.actionRow}>
          <Button
            variant="primary"
            size="lg"
            onClick={handleCompile}
            disabled={isProcessing || capturedPages.length === 0}
          >
            {isProcessing
              ? 'Compiling Scanned PDF...'
              : `Create PDF (${capturedPages.length} ${capturedPages.length === 1 ? 'Page' : 'Pages'})`}
          </Button>
        </div>
      </div>
    </div>
  );
}
