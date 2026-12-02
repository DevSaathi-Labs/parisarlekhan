'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/common/button.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import {
  sanitizeHtml,
  wrapHtmlWithPrintStyles,
  convertHtmlToPdf,
} from '@/operations/html-to-pdf.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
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
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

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

  const handlePrintVectorPdf = () => {
    if (!iframeRef.current) return;
    try {
      iframeRef.current.contentWindow.focus();
      iframeRef.current.contentWindow.print();
    } catch {
      setError('Unable to trigger browser print dialog. Please use direct Download PDF below.');
    }
  };

  const handleDirectPdfExport = async () => {
    if (!htmlContent.trim() || isProcessing) return;
    setError(null);

    try {
      concurrencyGuard.acquire('html-to-pdf');
    } catch (guardErr) {
      setError(guardErr.userMessage);
      return;
    }

    setIsProcessing(true);

    try {
      const output = await convertHtmlToPdf(htmlContent, {
        pageSize,
        orientation,
        margin: Math.round(margin * 2.83465), // mm to points
      });
      setResult(output);
    } catch (err) {
      setError(err.userMessage || err.message || 'Failed to convert HTML to PDF.');
    } finally {
      concurrencyGuard.release('html-to-pdf');
      setIsProcessing(false);
    }
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename="exported_document.pdf"
        pageCount={result.pageCount}
        onReset={() => {
          setResult(null);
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
            <span className={styles.panelTitle}>HTML Content / Source:</span>
            <textarea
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
              <label className={styles.label}>Page Size:</label>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value)}
                className={styles.select}
              >
                <option value="A4">A4 (Standard)</option>
                <option value="Letter">US Letter</option>
              </select>
            </div>

            <div className={styles.settingField}>
              <label className={styles.label}>Orientation:</label>
              <select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value)}
                className={styles.select}
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>

            <div className={styles.settingField}>
              <label className={styles.label}>Print Margin ({margin} mm):</label>
              <input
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
            <strong>Security &amp; Rendering Notice:</strong> All input is strictly sanitized to strip scripts, executable handlers, and unsafe origins before rendering inside an isolated sandbox. Modern CSS Paged Media rules (@page) are injected to format page breaks cleanly.
          </div>
        </div>

        {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

        <div className={styles.actionRow}>
          <Button
            variant="secondary"
            size="lg"
            onClick={handlePrintVectorPdf}
            disabled={!htmlContent.trim()}
          >
            🖨️ Print / Save Vector PDF (Native)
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
