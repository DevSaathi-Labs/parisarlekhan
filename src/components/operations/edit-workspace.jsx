'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { PdfPageEditor } from '@/components/operations/pdf-page-editor.jsx';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { OperationProgress } from '@/components/common/operation-progress.jsx';
import { useOperationRunner } from '@/hooks/use-operation-runner.js';
import { applyMultipleAnnotationsToPdf } from '@/operations/overlays.js';
import { parsePageSelection } from '@/utils/page-selection.js';
import styles from './edit-workspace.module.css';

export function EditWorkspace() {
  const [files, setFiles] = useState([]);
  const [docPageCount, setDocPageCount] = useState(0);
  const [activePageNum, setActivePageNum] = useState(1);

  // Overlay list state
  const [overlays, setOverlays] = useState([
    {
      id: '1',
      type: 'text',
      text: 'Custom Text Annotation',
      fontSize: 18,
      colorHex: '#0284c7',
      opacity: 1.0,
      xPercent: 50,
      yPercent: 85,
      rotation: 0,
    },
  ]);

  const [scope, setScope] = useState('all'); // 'all' | 'current' | 'custom'
  const [rangeInput, setRangeInput] = useState('');
  const [selectedOverlayId, setSelectedOverlayId] = useState('1');
  const runner = useOperationRunner('add-overlay');
  const { isProcessing, progress, error, setError, result } = runner;

  const activePdf = files[0] || null;

  const addTextOverlayItem = () => {
    const id = String(Date.now());
    setOverlays((prev) => [
      ...prev,
      {
        id,
        type: 'text',
        text: 'New Note',
        fontSize: 16,
        colorHex: '#000000',
        opacity: 1.0,
        xPercent: 50,
        yPercent: 50,
        rotation: 0,
      },
    ]);
    setSelectedOverlayId(id);
  };

  const addRedactOverlayItem = () => {
    const id = String(Date.now());
    setOverlays((prev) => [
      ...prev,
      {
        id,
        type: 'redact',
        widthPercent: 30,
        heightPercent: 8,
        colorHex: '#000000',
        opacity: 1.0,
        xPercent: 50,
        yPercent: 50,
        rotation: 0,
      },
    ]);
    setSelectedOverlayId(id);
  };

  const addImageOverlayItem = (file) => {
    if (!file) return;
    const id = String(Date.now());
    setOverlays((prev) => [
      ...prev,
      {
        id,
        type: 'image',
        imageFile: file,
        fileName: file.name,
        scale: 0.25,
        opacity: 1.0,
        xPercent: 50,
        yPercent: 50,
        rotation: 0,
      },
    ]);
    setSelectedOverlayId(id);
  };

  const updateOverlayItem = (id, updates) => {
    setOverlays((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    );
  };

  const deleteOverlayItem = (id) => {
    setOverlays((prev) => prev.filter((item) => item.id !== id));
  };

  const handleApply = async () => {
    if (!activePdf || isProcessing) return;
    if (overlays.length === 0) {
      setError('Please add at least one text or image overlay.');
      return;
    }

    await runner.run(({ signal, onProgress }) => {
      let targetPages = null;
      if (scope === 'current') {
        targetPages = [activePageNum];
      } else if (scope === 'custom') {
        if (!rangeInput.trim()) {
          throw new Error('Please specify a page range (e.g. 1-3, 5).');
        }
        targetPages = parsePageSelection(rangeInput, docPageCount);
      }

      const formattedAnnotations = overlays.map((ov) => ({
        ...ov,
        pageNumbers: targetPages,
      }));

      return applyMultipleAnnotationsToPdf(activePdf, formattedAnnotations, { signal, onProgress });
    });
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename={`edited_${activePdf?.name || 'document.pdf'}`}
        pageCount={result.pageCount}
        onReset={() => {
          runner.reset();
          setFiles([]);
          setDocPageCount(0);
          setActivePageNum(1);
          setRangeInput('');
        }}
      />
    );
  }

  return (
    <div className={styles.container}>
      {!activePdf ? (
        <FileDropzone
          files={files}
          onFilesChange={(newFiles) => {
            setFiles(newFiles);
            setActivePageNum(1);
          }}
          allowMultiple={false}
          description="Select a PDF to add text labels, stamps, notes, or images onto pages."
        />
      ) : (
        <div className={styles.activeArea}>
          <div className={styles.topBar}>
            <span className={styles.docName}>{activePdf.name} ({docPageCount} Pages)</span>
            <button
              type="button"
              className={styles.changeBtn}
              onClick={() => {
                setFiles([]);
                setActivePageNum(1);
              }}
            >
              Change PDF
            </button>
          </div>

          <PdfPageEditor
            file={activePdf}
            activePageNum={activePageNum}
            overlays={overlays}
            scope={scope}
            rangeInput={rangeInput}
            selectedOverlayId={selectedOverlayId}
            onLoadSuccess={setDocPageCount}
            onPageSelect={setActivePageNum}
            onUpdateOverlayPosition={(id, xPercent, yPercent) =>
              updateOverlayItem(id, { xPercent, yPercent })
            }
          />

          <div className={styles.editorSection}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--color-text-main)' }}>
                Annotations &amp; Redactions ({overlays.length})
              </span>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <Button size="sm" variant="secondary" onClick={addTextOverlayItem}>
                  + Add Text
                </Button>
                <Button size="sm" variant="secondary" onClick={addRedactOverlayItem}>
                  + Add Redaction
                </Button>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '0.35rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--color-border)',
                    fontSize: '0.8125rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: 'var(--color-bg-base)',
                  }}
                >
                  + Add Image
                  <input
                    type="file"
                    accept="image/png, image/jpeg"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) addImageOverlayItem(file);
                    }}
                  />
                </label>
              </div>
            </div>

            {overlays.map((ov, idx) => (
              <div
                key={ov.id}
                className={styles.overlayCard}
                onClick={() => setSelectedOverlayId(ov.id)}
                style={{
                  borderColor: ov.id === selectedOverlayId ? 'var(--color-primary, #0284c7)' : undefined,
                }}
              >
                <div className={styles.overlayHeader}>
                  <span className={styles.overlayTitle}>
                    #{idx + 1} — {ov.type === 'text' ? 'Text Overlay' : ov.type === 'redact' ? 'Permanent Redaction' : `Image (${ov.fileName})`}
                  </span>
                  <button
                    type="button"
                    className={styles.deleteBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteOverlayItem(ov.id);
                    }}
                    aria-label="Delete overlay"
                  >
                    Delete ✕
                  </button>
                </div>

                {ov.type === 'text' ? (
                  <div className={styles.grid}>
                    <div className={styles.field} style={{ gridColumn: 'span 2' }}>
                      <label className={styles.label}>Text Content:</label>
                      <input
                        type="text"
                        value={ov.text}
                        onChange={(e) => updateOverlayItem(ov.id, { text: e.target.value })}
                        className={styles.input}
                      />
                    </div>

                    <div className={styles.field}>
                      <label className={styles.label}>Font Size ({ov.fontSize} pt):</label>
                      <input
                        type="range"
                        min="10"
                        max="48"
                        value={ov.fontSize}
                        onChange={(e) => updateOverlayItem(ov.id, { fontSize: Number(e.target.value) })}
                      />
                    </div>

                    <div className={styles.field}>
                      <label className={styles.label}>Text Color:</label>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <input
                          type="color"
                          value={ov.colorHex}
                          onChange={(e) => updateOverlayItem(ov.id, { colorHex: e.target.value })}
                          style={{ width: '32px', height: '32px', border: 'none', padding: 0 }}
                        />
                        <input
                          type="text"
                          value={ov.colorHex}
                          onChange={(e) => updateOverlayItem(ov.id, { colorHex: e.target.value })}
                          className={styles.input}
                          style={{ width: '80px' }}
                        />
                      </div>
                    </div>
                  </div>
                ) : ov.type === 'redact' ? (
                  <div className={styles.grid}>
                    <div className={styles.field}>
                      <label className={styles.label}>Redaction Width ({ov.widthPercent}%):</label>
                      <input
                        type="range"
                        min="5"
                        max="95"
                        value={ov.widthPercent}
                        onChange={(e) => updateOverlayItem(ov.id, { widthPercent: Number(e.target.value) })}
                      />
                    </div>
                    <div className={styles.field}>
                      <label className={styles.label}>Redaction Height ({ov.heightPercent}%):</label>
                      <input
                        type="range"
                        min="2"
                        max="80"
                        value={ov.heightPercent}
                        onChange={(e) => updateOverlayItem(ov.id, { heightPercent: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                ) : (
                  <div className={styles.grid}>
                    <div className={styles.field}>
                      <label className={styles.label}>Image Scale ({Math.round(ov.scale * 100)}%):</label>
                      <input
                        type="range"
                        min="0.1"
                        max="0.8"
                        step="0.05"
                        value={ov.scale}
                        onChange={(e) => updateOverlayItem(ov.id, { scale: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                )}

                {/* Shared Placement & Transform Controls */}
                <div className={styles.grid}>
                  <div className={styles.field}>
                    <label className={styles.label}>Horizontal Position ({ov.xPercent}%):</label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={ov.xPercent}
                      onChange={(e) => updateOverlayItem(ov.id, { xPercent: Number(e.target.value) })}
                    />
                  </div>

                  <div className={styles.field}>
                    <label className={styles.label}>Vertical Position ({ov.yPercent}%):</label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={ov.yPercent}
                      onChange={(e) => updateOverlayItem(ov.id, { yPercent: Number(e.target.value) })}
                    />
                  </div>

                  <div className={styles.field}>
                    <label className={styles.label}>Rotation ({ov.rotation}°):</label>
                    <select
                      value={ov.rotation}
                      onChange={(e) => updateOverlayItem(ov.id, { rotation: Number(e.target.value) })}
                      className={styles.input}
                    >
                      <option value={0}>0° (Horizontal)</option>
                      <option value={45}>45° (Diagonal)</option>
                      <option value={90}>90° (Vertical)</option>
                      <option value={180}>180° (Upside down)</option>
                      <option value={270}>270°</option>
                    </select>
                  </div>

                  <div className={styles.field}>
                    <label className={styles.label}>Opacity ({Math.round(ov.opacity * 100)}%):</label>
                    <input
                      type="range"
                      min="0.1"
                      max="1.0"
                      step="0.05"
                      value={ov.opacity}
                      onChange={(e) => updateOverlayItem(ov.id, { opacity: Number(e.target.value) })}
                    />
                  </div>
                </div>
              </div>
            ))}

            <div className={styles.scopeBox}>
              <span className={styles.label}>Apply Overlays To:</span>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="editScope"
                    checked={scope === 'all'}
                    onChange={() => setScope('all')}
                  />
                  All Pages ({docPageCount})
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="editScope"
                    checked={scope === 'current'}
                    onChange={() => setScope('current')}
                  />
                  Current Page Only (Page {activePageNum})
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="editScope"
                    checked={scope === 'custom'}
                    onChange={() => setScope('custom')}
                  />
                  Custom Range
                </label>
              </div>

              {scope === 'custom' && (
                <input
                  type="text"
                  placeholder="e.g. 1-3, 5"
                  value={rangeInput}
                  onChange={(e) => setRangeInput(e.target.value)}
                  className={styles.input}
                  style={{ marginTop: '0.35rem' }}
                />
              )}
            </div>

            <div className={styles.disclaimer}>
              <strong>Editing Capability Notice:</strong> This tool places custom text annotations, headers, labels, and image stamps onto PDF pages. It strictly preserves underlying vector content. Rewriting or reflowing pre-existing embedded font text is not supported.
            </div>
          </div>

          {isProcessing && (
            <OperationProgress percent={progress} label="Applying overlays..." onCancel={runner.cancel} />
          )}

          {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

          <div className={styles.actionRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={handleApply}
              disabled={isProcessing || overlays.length === 0}
            >
              {isProcessing ? 'Applying overlays...' : 'Apply overlays and export PDF'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
