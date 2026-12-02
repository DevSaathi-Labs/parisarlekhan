'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { PdfPreview } from '@/components/common/pdf-preview.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { addWatermark } from '@/operations/overlays.js';
import { parsePageSelection, formatPageSelection } from '@/utils/page-selection.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './watermark-workspace.module.css';

export function WatermarkWorkspace() {
  const [files, setFiles] = useState([]);
  const [watermarkType, setWatermarkType] = useState('text'); // 'text' | 'image'
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [watermarkImage, setWatermarkImage] = useState(null);
  const [fontSize, setFontSize] = useState(48);
  const [rotationDegrees, setRotationDegrees] = useState(45);
  const [opacity, setOpacity] = useState(0.25);
  const [colorHex, setColorHex] = useState('#64748b');
  const [position, setPosition] = useState('center'); // 'center' | 'top' | 'bottom'

  const [scope, setScope] = useState('all'); // 'all' | 'custom'
  const [selectedPages, setSelectedPages] = useState([]);
  const [rangeInput, setRangeInput] = useState('');
  const [docPageCount, setDocPageCount] = useState(0);

  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const activePdf = files[0] || null;

  const handlePageSelect = (pageNum) => {
    setSelectedPages((prev) => {
      const next = prev.includes(pageNum)
        ? prev.filter((p) => p !== pageNum)
        : [...prev, pageNum].sort((a, b) => a - b);
      setRangeInput(formatPageSelection(next));
      return next;
    });
  };

  const handleApplyWatermark = async () => {
    if (!activePdf || isProcessing) return;
    setError(null);

    try {
      concurrencyGuard.acquire('add-watermark');
    } catch (guardErr) {
      setError(guardErr.userMessage);
      return;
    }

    setIsProcessing(true);

    try {
      let targetPages;
      if (scope === 'custom') {
        if (rangeInput.trim() && docPageCount > 0) {
          targetPages = parsePageSelection(rangeInput, docPageCount);
        } else if (selectedPages.length > 0) {
          targetPages = selectedPages;
        } else {
          throw new Error('Please select at least one page for the watermark.');
        }
      }

      const output = await addWatermark(activePdf, {
        type: watermarkType,
        watermarkText: watermarkType === 'text' ? watermarkText : undefined,
        watermarkImage: watermarkType === 'image' ? watermarkImage : undefined,
        fontSize: Number(fontSize),
        rotationDegrees: Number(rotationDegrees),
        opacity: Number(opacity),
        colorHex,
        position,
        pageNumbers: targetPages,
      });
      setResult(output);
    } catch (err) {
      setError(err.userMessage || err.message || 'Failed to apply watermark.');
    } finally {
      concurrencyGuard.release('add-watermark');
      setIsProcessing(false);
    }
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename={`watermarked_${activePdf?.name || 'document.pdf'}`}
        pageCount={result.pageCount}
        onReset={() => {
          setResult(null);
          setFiles([]);
          setSelectedPages([]);
          setWatermarkImage(null);
          setRangeInput('');
        }}
      />
    );
  }

  // Previews which pages receive watermark
  const pageBadges = {};
  if (docPageCount > 0) {
    let targetSet;
    if (scope === 'custom' && rangeInput.trim()) {
      try {
        targetSet = new Set(parsePageSelection(rangeInput, docPageCount));
      } catch {
        targetSet = new Set(selectedPages);
      }
    } else if (scope === 'custom') {
      targetSet = new Set(selectedPages);
    } else {
      targetSet = new Set(Array.from({ length: docPageCount }, (_, i) => i + 1));
    }

    for (let p = 1; p <= docPageCount; p++) {
      pageBadges[p] = targetSet.has(p) ? 'Watermarked' : 'No Watermark';
    }
  }

  return (
    <div className={styles.container}>
      {!activePdf ? (
        <FileDropzone
          files={files}
          onFilesChange={(newFiles) => {
            setFiles(newFiles);
            setSelectedPages([]);
            setRangeInput('');
          }}
          allowMultiple={false}
          description="Select a PDF to stamp with custom diagonal, horizontal, text, or image watermark."
        />
      ) : (
        <div className={styles.activeArea}>
          <div className={styles.topBar}>
            <span className={styles.docName}>{activePdf.name}</span>
            <button
              type="button"
              className={styles.changeBtn}
              onClick={() => {
                setFiles([]);
                setSelectedPages([]);
                setRangeInput('');
              }}
            >
              Change PDF
            </button>
          </div>

          <PdfPreview
            file={activePdf}
            selectedPages={scope === 'custom' ? selectedPages : []}
            pageBadges={pageBadges}
            onLoadSuccess={setDocPageCount}
            onPageSelect={scope === 'custom' ? handlePageSelect : undefined}
          />

          <div className={styles.controlsGrid}>
            <div className={styles.controlGroup}>
              <span className={styles.groupLabel}>Watermark Type:</span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className={`${styles.radioBtn} ${watermarkType === 'text' ? styles.activeBtn : ''}`}
                  onClick={() => setWatermarkType('text')}
                >
                  Text Watermark
                </button>
                <button
                  type="button"
                  className={`${styles.radioBtn} ${watermarkType === 'image' ? styles.activeBtn : ''}`}
                  onClick={() => setWatermarkType('image')}
                >
                  Image Watermark (Logo)
                </button>
              </div>
            </div>

            {watermarkType === 'text' ? (
              <div className={styles.controlGroup}>
                <label htmlFor="wm-text" className={styles.groupLabel}>
                  Watermark Text:
                </label>
                <input
                  id="wm-text"
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  placeholder="e.g. CONFIDENTIAL, DRAFT, SAMPLE"
                  className={styles.textInput}
                />
              </div>
            ) : (
              <div className={styles.controlGroup}>
                <label htmlFor="wm-img" className={styles.groupLabel}>
                  Select Stamp Image (PNG or JPEG):
                </label>
                <input
                  id="wm-img"
                  type="file"
                  accept="image/png, image/jpeg"
                  onChange={(e) => setWatermarkImage(e.target.files?.[0] || null)}
                  className={styles.textInput}
                />
                {watermarkImage && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                    Selected: {watermarkImage.name}
                  </span>
                )}
              </div>
            )}

            <div className={styles.controlGroup}>
              <span className={styles.groupLabel}>Rotation Angle:</span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {[0, 45, 90, -45].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    className={`${styles.radioBtn} ${rotationDegrees === deg ? styles.activeBtn : ''}`}
                    onClick={() => setRotationDegrees(deg)}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.controlGroup}>
              <label htmlFor="wm-position" className={styles.groupLabel}>
                Position:
              </label>
              <select
                id="wm-position"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                className={styles.select}
              >
                <option value="center">Center of Page (Standard)</option>
                <option value="top">Top Header Area</option>
                <option value="bottom">Bottom Footer Area</option>
              </select>
            </div>

            {watermarkType === 'text' && (
              <>
                <div className={styles.controlGroup}>
                  <label htmlFor="wm-font-size" className={styles.groupLabel}>
                    Font Size ({fontSize} pt):
                  </label>
                  <input
                    id="wm-font-size"
                    type="range"
                    min="18"
                    max="96"
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className={styles.slider}
                  />
                </div>

                <div className={styles.controlGroup}>
                  <label htmlFor="wm-color" className={styles.groupLabel}>
                    Color:
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input
                      id="wm-color"
                      type="color"
                      value={colorHex}
                      onChange={(e) => setColorHex(e.target.value)}
                      style={{ width: '40px', height: '36px', border: '1px solid var(--color-border)', borderRadius: '4px' }}
                    />
                    <input
                      type="text"
                      value={colorHex}
                      onChange={(e) => setColorHex(e.target.value)}
                      style={{ width: '90px', padding: '0.4rem', border: '1px solid var(--color-border)', borderRadius: '4px' }}
                    />
                  </div>
                </div>
              </>
            )}

            <div className={styles.controlGroup}>
              <label htmlFor="wm-opacity" className={styles.groupLabel}>
                Opacity ({Math.round(opacity * 100)}%):
              </label>
              <input
                id="wm-opacity"
                type="range"
                min="0.05"
                max="0.80"
                step="0.05"
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className={styles.slider}
              />
            </div>

            <div className={styles.controlGroup} style={{ gridColumn: '1 / -1' }}>
              <span className={styles.groupLabel}>Page Scope:</span>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.25rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="scope"
                    checked={scope === 'all'}
                    onChange={() => setScope('all')}
                  />
                  All Pages ({docPageCount || '...'})
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="scope"
                    checked={scope === 'custom'}
                    onChange={() => setScope('custom')}
                  />
                  Selected Pages / Range
                </label>
              </div>

              {scope === 'custom' && (
                <div style={{ marginTop: '0.5rem' }}>
                  <input
                    type="text"
                    placeholder="e.g. 1-3, 5, 8 (or click thumbnails above)"
                    value={rangeInput}
                    onChange={(e) => {
                      setRangeInput(e.target.value);
                      if (docPageCount) {
                        try {
                          setSelectedPages(parsePageSelection(e.target.value, docPageCount));
                        } catch {
                          // typing
                        }
                      }
                    }}
                    style={{
                      width: '100%',
                      padding: '0.5rem 0.75rem',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border)',
                      fontSize: '0.875rem',
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleApplyWatermark}
              disabled={isProcessing || (watermarkType === 'image' && !watermarkImage)}
            >
              {isProcessing ? 'Applying Watermark...' : 'Apply Watermark & Export'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
