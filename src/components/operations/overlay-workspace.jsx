'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { PdfPreview } from '@/components/common/pdf-preview.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { addTextOverlay, addImageOverlay } from '@/operations/overlays.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import styles from './overlay-workspace.module.css';

export function OverlayWorkspace() {
  const [files, setFiles] = useState([]);
  const [mode, setMode] = useState('text'); // 'text' | 'image'
  const [overlayText, setOverlayText] = useState('CONFIDENTIAL');
  const [fontSize, setFontSize] = useState(16);
  const [colorHex, setColorHex] = useState('#0284c7');
  const [opacity, setOpacity] = useState(0.9);
  const [xPos, setXPos] = useState(50); // percentage
  const [yPos, setYPos] = useState(90); // percentage (near top by default for header stamp)
  const [alignment, setAlignment] = useState('center');

  // Image overlay state
  const [imageFiles, setImageFiles] = useState([]);
  const [imageScale, setImageScale] = useState(0.25);

  const [selectedPages, setSelectedPages] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const activePdf = files[0] || null;

  const handlePageSelect = (pageNum) => {
    setSelectedPages((prev) => {
      if (prev.includes(pageNum)) {
        return prev.filter((p) => p !== pageNum);
      }
      return [...prev, pageNum].sort((a, b) => a - b);
    });
  };

  const handleApplyOverlay = async () => {
    if (!activePdf || isProcessing) return;
    setError(null);

    try {
      concurrencyGuard.acquire('add-overlay');
    } catch (guardErr) {
      setError(guardErr.userMessage);
      return;
    }

    setIsProcessing(true);

    try {
      let output;
      if (mode === 'text') {
        output = await addTextOverlay(activePdf, {
          text: overlayText,
          fontSize: Number(fontSize),
          colorHex,
          opacity: Number(opacity),
          xPercent: Number(xPos),
          yPercent: Number(yPos),
          alignment,
          pageNumbers: selectedPages.length > 0 ? selectedPages : undefined,
        });
      } else {
        if (imageFiles.length === 0) {
          setError('Please select an image to overlay.');
          setIsProcessing(false);
          concurrencyGuard.release('add-overlay');
          return;
        }
        output = await addImageOverlay(activePdf, imageFiles[0], {
          scale: Number(imageScale),
          opacity: Number(opacity),
          xPercent: Number(xPos),
          yPercent: Number(yPos),
          pageNumbers: selectedPages.length > 0 ? selectedPages : undefined,
        });
      }
      setResult(output);
    } catch (err) {
      setError(err.userMessage || err.message || 'Failed to apply overlay.');
    } finally {
      concurrencyGuard.release('add-overlay');
      setIsProcessing(false);
    }
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename={`overlay_${activePdf?.name || 'document.pdf'}`}
        pageCount={result.pageCount}
        onReset={() => {
          setResult(null);
          setFiles([]);
          setImageFiles([]);
          setSelectedPages([]);
        }}
      />
    );
  }

  return (
    <div className={styles.container}>
      {!activePdf ? (
        <FileDropzone
          files={files}
          onFilesChange={setFiles}
          allowMultiple={false}
          description="Select a PDF to place custom text labels or image overlays onto pages."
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
                setImageFiles([]);
                setSelectedPages([]);
              }}
            >
              Change PDF
            </button>
          </div>

          <div className={styles.noticeBanner}>
            <strong>Note on Overlays:</strong> This tool adds new content on top of existing pages without altering or replacing original embedded document text.
          </div>

          <PdfPreview
            file={activePdf}
            selectedPage={selectedPages[0] || 1}
            onPageSelect={handlePageSelect}
          />

          <div className={styles.configBox}>
            <div className={styles.modeTabs}>
              <button
                type="button"
                className={`${styles.modeTab} ${mode === 'text' ? styles.activeTab : ''}`}
                onClick={() => setMode('text')}
              >
                Add Text Overlay
              </button>
              <button
                type="button"
                className={`${styles.modeTab} ${mode === 'image' ? styles.activeTab : ''}`}
                onClick={() => setMode('image')}
              >
                Add Image Overlay
              </button>
            </div>

            {mode === 'text' ? (
              <div className={styles.controlsGrid}>
                <div className={styles.fullWidth}>
                  <label htmlFor="overlay-text" className={styles.label}>
                    Text Content (Latin/Standard Characters):
                  </label>
                  <input
                    id="overlay-text"
                    type="text"
                    value={overlayText}
                    onChange={(e) => setOverlayText(e.target.value)}
                    className={styles.textInput}
                    placeholder="e.g. APPROVED, CONFIDENTIAL, REVIEW COPY"
                  />
                </div>

                <div className={styles.controlItem}>
                  <label htmlFor="overlay-font-size" className={styles.label}>
                    Font Size: {fontSize} pt
                  </label>
                  <input
                    id="overlay-font-size"
                    type="range"
                    min="10"
                    max="48"
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className={styles.slider}
                  />
                </div>

                <div className={styles.controlItem}>
                  <label htmlFor="overlay-color" className={styles.label}>
                    Text Color:
                  </label>
                  <input
                    id="overlay-color"
                    type="color"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    className={styles.colorPicker}
                  />
                </div>

                <div className={styles.controlItem}>
                  <label htmlFor="overlay-alignment" className={styles.label}>
                    Alignment:
                  </label>
                  <select
                    id="overlay-alignment"
                    value={alignment}
                    onChange={(e) => setAlignment(e.target.value)}
                    className={styles.select}
                  >
                    <option value="center">Center</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </div>

                <div className={styles.controlItem}>
                  <label htmlFor="overlay-opacity" className={styles.label}>
                    Opacity: {Math.round(opacity * 100)}%
                  </label>
                  <input
                    id="overlay-opacity"
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    value={opacity}
                    onChange={(e) => setOpacity(Number(e.target.value))}
                    className={styles.slider}
                  />
                </div>
              </div>
            ) : (
              <div className={styles.controlsGrid}>
                <div className={styles.fullWidth}>
                  <label className={styles.label}>Select Overlay Image (PNG or JPG):</label>
                  <FileDropzone
                    files={imageFiles}
                    onFilesChange={setImageFiles}
                    allowMultiple={false}
                    acceptedExtensions={['.png', '.jpg', '.jpeg']}
                    description="Upload a stamp, logo, or signature image."
                  />
                </div>

                <div className={styles.controlItem}>
                  <label htmlFor="overlay-img-scale" className={styles.label}>
                    Image Size (% of page width): {Math.round(imageScale * 100)}%
                  </label>
                  <input
                    id="overlay-img-scale"
                    type="range"
                    min="0.1"
                    max="0.8"
                    step="0.05"
                    value={imageScale}
                    onChange={(e) => setImageScale(Number(e.target.value))}
                    className={styles.slider}
                  />
                </div>

                <div className={styles.controlItem}>
                  <label htmlFor="overlay-img-opacity" className={styles.label}>
                    Opacity: {Math.round(opacity * 100)}%
                  </label>
                  <input
                    id="overlay-img-opacity"
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    value={opacity}
                    onChange={(e) => setOpacity(Number(e.target.value))}
                    className={styles.slider}
                  />
                </div>
              </div>
            )}

            {/* Placement Coordinates */}
            <div className={styles.placementRow}>
              <div className={styles.controlItem}>
                <label htmlFor="overlay-x-pos" className={styles.label}>
                  Horizontal Position ({xPos}%):
                </label>
                <input
                  id="overlay-x-pos"
                  type="range"
                  min="0"
                  max="100"
                  value={xPos}
                  onChange={(e) => setXPos(Number(e.target.value))}
                  className={styles.slider}
                />
              </div>

              <div className={styles.controlItem}>
                <label htmlFor="overlay-y-pos" className={styles.label}>
                  Vertical Position ({yPos}% from bottom):
                </label>
                <input
                  id="overlay-y-pos"
                  type="range"
                  min="0"
                  max="100"
                  value={yPos}
                  onChange={(e) => setYPos(Number(e.target.value))}
                  className={styles.slider}
                />
              </div>
            </div>

            <div className={styles.pageScope}>
              <span>
                {selectedPages.length === 0
                  ? 'Applying to: All Pages (select thumbnails above to target specific pages)'
                  : `Applying to: ${selectedPages.length} Selected Page(s)`}
              </span>
            </div>
          </div>

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleApplyOverlay}
              disabled={isProcessing || (mode === 'image' && imageFiles.length === 0)}
            >
              {isProcessing ? 'Generating Overlay...' : 'Apply Overlay to Document'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
