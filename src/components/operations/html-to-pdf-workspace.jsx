'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { OperationProgress } from '@/components/common/operation-progress.jsx';
import { useOperationRunner } from '@/hooks/use-operation-runner.js';
import {
  sanitizeHtml,
  wrapHtmlWithPrintStyles,
  convertHtmlToPdf,
  waitForIframeReady,
} from '@/operations/html-to-pdf.js';
import styles from './html-to-pdf-workspace.module.css';

const DEFAULT_HTML_SAMPLE = `<h1>Student Project Report</h1>
<p>This is a sample document demonstrating browser-local HTML to PDF conversion.</p>
<h2>Project Objectives</h2>
<p>ParisarLekhan provides privacy-first document tools running entirely on device.</p>
<ul>
  <li>Processed locally on device</li>
  <li>Isolated sandboxed rendering</li>
  <li>Print CSS @page support</li>
</ul>
<p>You can edit this HTML directly or select an HTML file from your device.</p>`;

export function HtmlToPdfWorkspace() {
  const [htmlContent, setHtmlContent] = useState(DEFAULT_HTML_SAMPLE);
  const [pageSize, setPageSize] = useState('A4');
  const [orientation, setOrientation] = useState('portrait');
  const [margin, setMargin] = useState(15); // mm
  const [preparingPrint, setPreparingPrint] = useState(false);
  const runner = useOperationRunner('html-to-pdf');
  const { isProcessing, progress, error, setError, result } = runner;

  const iframeRef = useRef(null);

  // Update preview in sandboxed iframe safely
  useEffect(() => {
    if (!iframeRef.current) return;
    const iframe = iframeRef.current;
    const cleanHtml = sanitizeHtml(htmlContent);
    const fullDoc = wrapHtmlWithPrintStyles(cleanHtml, {
      pageSize,
      orientation,
      marginMm: margin,
    });

    iframe.srcdoc = fullDoc;
  }, [htmlContent, pageSize, orientation, margin]);

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text === 'string') {
        setHtmlContent(text);
        setError(null);
      }
    };
    reader.onerror = () => {
      setError('Failed to read selected HTML file.');
    };
    reader.readAsText(file);
  };

  const handlePrintVectorPdf = async () => {
    if (!iframeRef.current || preparingPrint) return;
    setPreparingPrint(true);
    try {
      await waitForIframeReady(iframeRef.current);
      iframeRef.current.contentWindow.focus();
      iframeRef.current.contentWindow.print();
    } catch {
      setError('Unable to trigger browser print dialog. Please use direct Download PDF below.');
    } finally {
      setPreparingPrint(false);
    }
  };

  const handleDirectPdfExport = async () => {
    if (!htmlContent.trim() || isProcessing) return;
    await runner.run(({ signal, onProgress }) =>
      convertHtmlToPdf(htmlContent, {
        pageSize,
        orientation,
        margin: Math.round(margin * 2.83465),
        signal,
        onProgress,
      })
    );
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename="exported_document.pdf"
        pageCount={result.pageCount}
        onReset={() => {
          runner.reset();
        }}
      />
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.activeArea}>
        <div className={styles.topBar}>
          <span className={styles.title}>HTML to PDF Converter</span>
          <label
            style={{
              padding: '0.35rem 0.75rem',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg-surface)',
              fontSize: '0.8125rem',
              fontWeight: 600,
              cursor: 'pointer',
              color: 'var(--color-primary)',
            }}
          >
            Select HTML File
            <input
              type="file"
              accept=".html, .htm"
              style={{ display: 'none' }}
              onChange={handleFileUpload}
            />
          </label>
        </div>

        <div className={styles.editorGrid}>
          {/* HTML Source Panel */}
          <div className={styles.panel}>
            <label className={styles.panelTitle} htmlFor="html-source">HTML Content / Source:</label>
            <textarea
              id="html-source"
              className={styles.textarea}
              value={htmlContent}
              onChange={(e) => setHtmlContent(e.target.value)}
              placeholder="Paste or type HTML here..."
            />
          </div>

          {/* Sandboxed Live Preview Panel */}
          <div className={styles.panel}>
            <span className={styles.panelTitle}>
              Sandboxed Layout Preview ({pageSize} {orientation}):
            </span>
            <iframe
              ref={iframeRef}
              title="Sandboxed HTML Preview"
              sandbox="allow-same-origin allow-modals"
              className={styles.previewFrame}
            />
          </div>
        </div>

        {/* Page & Print Settings */}
        <div className={styles.panel}>
          <span className={styles.panelTitle}>Page &amp; Print Styling</span>

          <div className={styles.settingsGrid}>
            <div className={styles.settingField}>
              <label className={styles.label} htmlFor="html-page-size">Page Size:</label>
              <select
                id="html-page-size"
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value)}
                className={styles.select}
              >
                <option value="A4">A4 (Standard)</option>
                <option value="Letter">US Letter</option>
              </select>
            </div>

            <div className={styles.settingField}>
              <label className={styles.label} htmlFor="html-page-orientation">Orientation:</label>
              <select
                id="html-page-orientation"
                value={orientation}
                onChange={(e) => setOrientation(e.target.value)}
                className={styles.select}
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>

            <div className={styles.settingField}>
              <label className={styles.label} htmlFor="html-print-margin">Print Margin ({margin} mm):</label>
              <input
                id="html-print-margin"
                type="range"
                min="0"
                max="30"
                step="5"
                value={margin}
                onChange={(e) => setMargin(Number(e.target.value))}
                className={styles.slider}
              />
            </div>
          </div>

          <div className={styles.disclaimer}>
            <strong>Security &amp; Export Modes:</strong> Imported HTML is sanitized to remove scripts, event handlers, and unsafe URLs before rendering in a network-isolated sandboxed iframe. <strong>Native Print / Save PDF</strong> preserves full CSS layouts and <code>@page</code> rules; <strong>Download Direct PDF</strong> extracts text blocks into a standalone PDF and supports a simpler layout subset, so the two outputs may differ.
          </div>
        </div>

        {isProcessing && (
          <OperationProgress percent={progress} label="Generating PDF..." onCancel={runner.cancel} />
        )}

        {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

        <div className={styles.actionRow}>
          <Button
            variant="secondary"
            size="lg"
            onClick={handlePrintVectorPdf}
            disabled={!htmlContent.trim() || preparingPrint}
          >
            {preparingPrint ? 'Waiting for fonts & images...' : '🖨️ Print / Save Vector PDF (Native)'}
          </Button>

          <Button
            variant="primary"
            size="lg"
            onClick={handleDirectPdfExport}
            disabled={isProcessing || !htmlContent.trim()}
          >
            {isProcessing ? 'Generating PDF...' : 'Download Direct PDF'}
          </Button>
        </div>
      </div>
    </div>
  );
}
