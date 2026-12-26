'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import { ResultPanel } from '@/components/operations/result-panel.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { OperationProgress } from '@/components/common/operation-progress.jsx';
import { useOperationRunner } from '@/hooks/use-operation-runner.js';
import {
  MAX_HTML_FILE_BYTES,
  sanitizeHtml,
  wrapHtmlWithPrintStyles,
  convertHtmlToPdf,
  waitForIframeReady,
  extractDocumentTitle,
  toSafePdfFilename,
} from '@/operations/html-to-pdf.js';
import styles from './html-to-pdf-workspace.module.css';

const TEMPLATES = Object.freeze({
  report: {
    label: 'Report',
    html: `<h1>Student Project Report</h1>
<p>This sample demonstrates browser-local HTML to PDF conversion with clean typography, tables, and print margins.</p>
<h2>Project Objectives</h2>
<ul>
  <li>Process documents locally with zero uploads</li>
  <li>Render HTML inside a network-isolated sandbox</li>
  <li>Support print CSS <code>@page</code> rules and direct PDF export</li>
</ul>
<h2>Summary Table</h2>
<table>
  <thead>
    <tr><th>Module</th><th>Status</th><th>Notes</th></tr>
  </thead>
  <tbody>
    <tr><td>Sanitizer</td><td>Active</td><td>Strips scripts and unsafe URLs</td></tr>
    <tr><td>Preview</td><td>Isolated</td><td>No external network requests</td></tr>
    <tr><td>Export</td><td>Dual mode</td><td>Vector print &amp; direct PDF</td></tr>
  </tbody>
</table>
<blockquote>Edit this HTML directly, switch templates, or upload a local <code>.html</code> file.</blockquote>`,
  },
  invoice: {
    label: 'Invoice',
    html: `<h1>Invoice #INV-2026-014</h1>
<p><strong>Issued to:</strong> Aarav Kulkarni &nbsp;|&nbsp; <strong>Date:</strong> 26 Dec 2026</p>
<table>
  <thead>
    <tr><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr>
  </thead>
  <tbody>
    <tr><td>Web Design &amp; Accessibility Audit</td><td>1</td><td>₹12,000</td><td>₹12,000</td></tr>
    <tr><td>Frontend Performance Tuning</td><td>1</td><td>₹8,500</td><td>₹8,500</td></tr>
    <tr><td><strong>Total Due</strong></td><td></td><td></td><td><strong>₹20,500</strong></td></tr>
  </tbody>
</table>
<hr>
<p><strong>Payment Terms:</strong> Due within 14 days of receipt. Thank you for your business.</p>`,
  },
  notes: {
    label: 'Notes',
    html: `<h1>Lecture Notes — Operating Systems</h1>
<p>Quick revision sheet formatted for crisp A4 printing.</p>
<h2>Process Scheduling</h2>
<ol>
  <li>First-Come, First-Served (FCFS) — non-preemptive queue</li>
  <li>Shortest Job First (SJF) — optimal average waiting time</li>
  <li>Round Robin — fair time-quantum slicing</li>
</ol>
<pre>quantum = 10ms
for task in ready_queue:
    run(task, min(task.remaining, quantum))</pre>`,
  },
});

const PAGE_SIZES = Object.freeze([
  { value: 'A4', label: 'A4' },
  { value: 'Letter', label: 'Letter' },
  { value: 'Legal', label: 'Legal' },
  { value: 'A3', label: 'A3' },
  { value: 'A5', label: 'A5' },
]);

function countWords(html) {
  if (!html) return 0;
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return text ? text.split(' ').length : 0;
}

export function HtmlToPdfWorkspace() {
  const [htmlContent, setHtmlContent] = useState(TEMPLATES.report.html);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [pageSize, setPageSize] = useState('A4');
  const [orientation, setOrientation] = useState('portrait');
  const [margin, setMargin] = useState(15); // mm
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'editor' | 'preview'
  const [preparingPrint, setPreparingPrint] = useState(false);
  const [activeTemplate, setActiveTemplate] = useState('report');
  const runner = useOperationRunner('html-to-pdf');
  const { isProcessing, progress, error, setError, result } = runner;

  const iframeRef = useRef(null);
  const fileInputRef = useRef(null);

  const wordCount = useMemo(() => countWords(htmlContent), [htmlContent]);
  const derivedTitle = useMemo(
    () => extractDocumentTitle(htmlContent, uploadedFileName),
    [htmlContent, uploadedFileName]
  );
  const outputFilename = useMemo(() => toSafePdfFilename(derivedTitle), [derivedTitle]);

  // Debounced live preview update inside sandboxed iframe
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!iframeRef.current) return;
      const cleanHtml = sanitizeHtml(htmlContent);
      const fullDoc = wrapHtmlWithPrintStyles(cleanHtml, {
        pageSize,
        orientation,
        marginMm: margin,
      });
      iframeRef.current.srcdoc = fullDoc;
    }, 150);

    return () => clearTimeout(timer);
  }, [htmlContent, pageSize, orientation, margin, viewMode]);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;

    const lowerName = (file.name || '').toLowerCase();
    if (!lowerName.endsWith('.html') && !lowerName.endsWith('.htm')) {
      setError('Please select a valid .html or .htm file.');
      return;
    }

    if (file.size > MAX_HTML_FILE_BYTES) {
      setError('HTML file is larger than 5 MB. Please upload a smaller document.');
      return;
    }

    try {
      const text = await file.text();
      setHtmlContent(text);
      setUploadedFileName(file.name);
      setActiveTemplate('');
      setError(null);
    } catch {
      setError('Failed to read selected HTML file.');
    }
  };

  const handleTemplateSelect = (key) => {
    const template = TEMPLATES[key];
    if (!template) return;
    setHtmlContent(template.html);
    setUploadedFileName('');
    setActiveTemplate(key);
    setError(null);
  };

  const handleClear = () => {
    setHtmlContent('');
    setUploadedFileName('');
    setActiveTemplate('');
    setError(null);
  };

  const handlePrintVectorPdf = async () => {
    if (!htmlContent.trim() || preparingPrint) return;
    if (viewMode === 'editor') {
      setViewMode('split');
    }
    setPreparingPrint(true);
    setError(null);
    try {
      // Allow React to mount iframe if coming from editor-only mode
      if (!iframeRef.current) {
        await new Promise((r) => setTimeout(r, 60));
      }
      const iframe = iframeRef.current;
      if (!iframe) throw new Error('Preview frame unavailable');
      const cleanHtml = sanitizeHtml(htmlContent);
      iframe.srcdoc = wrapHtmlWithPrintStyles(cleanHtml, {
        pageSize,
        orientation,
        marginMm: margin,
      });
      await new Promise((r) => setTimeout(r, 40));
      await waitForIframeReady(iframe);
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch {
      setError('Unable to open the browser print dialog. Try Download Direct PDF instead.');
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
        title: derivedTitle,
        signal,
        onProgress,
      })
    );
  };

  if (result) {
    return (
      <ResultPanel
        blob={result.blob}
        filename={outputFilename}
        pageCount={result.pageCount}
        onReset={() => {
          runner.reset();
        }}
      />
    );
  }

  const showEditor = viewMode === 'split' || viewMode === 'editor';
  const showPreview = viewMode === 'split' || viewMode === 'preview';

  return (
    <div className={styles.container}>
      {/* Compact Workspace Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <div className={styles.segmented} role="group" aria-label="Workspace layout">
            <button
              type="button"
              className={`${styles.segBtn} ${viewMode === 'split' ? styles.segBtnActive : ''}`}
              aria-pressed={viewMode === 'split'}
              onClick={() => setViewMode('split')}
              suppressHydrationWarning
            >
              Split
            </button>
            <button
              type="button"
              className={`${styles.segBtn} ${viewMode === 'editor' ? styles.segBtnActive : ''}`}
              aria-pressed={viewMode === 'editor'}
              onClick={() => setViewMode('editor')}
              suppressHydrationWarning
            >
              Editor
            </button>
            <button
              type="button"
              className={`${styles.segBtn} ${viewMode === 'preview' ? styles.segBtnActive : ''}`}
              aria-pressed={viewMode === 'preview'}
              onClick={() => setViewMode('preview')}
              suppressHydrationWarning
            >
              Preview
            </button>
          </div>

          <div className={styles.templateGroup} role="group" aria-label="Starter templates">
            {Object.entries(TEMPLATES).map(([key, tpl]) => (
              <button
                key={key}
                type="button"
                className={`${styles.templateChip} ${
                  activeTemplate === key ? styles.templateChipActive : ''
                }`}
                onClick={() => handleTemplateSelect(key)}
                suppressHydrationWarning
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.toolbarRight}>
          {uploadedFileName && (
            <span className={styles.fileChip} title={uploadedFileName}>
              <Icon name="file" size={14} />
              <span className={styles.fileChipName}>{uploadedFileName}</span>
            </span>
          )}
          <label className={styles.fileUploadLabel}>
            <Icon name="upload" size={14} />
            <span>Upload HTML</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".html,.htm,text/html"
              className={styles.hiddenInput}
              onChange={handleFileUpload}
              suppressHydrationWarning
            />
          </label>
          {htmlContent.length > 0 && (
            <button type="button" className={styles.clearBtn} onClick={handleClear} suppressHydrationWarning>
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Editor & Live Preview Grid */}
      <div className={`${styles.editorGrid} ${viewMode !== 'split' ? styles.editorGridSingle : ''}`}>
        {showEditor && (
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <label htmlFor="html-source-input" className={styles.panelTitle}>
                <Icon name="code" size={15} />
                <span>HTML Source</span>
              </label>
              <span className={styles.panelMeta}>
                {wordCount.toLocaleString()} {wordCount === 1 ? 'word' : 'words'}
              </span>
            </div>
            <textarea
              id="html-source-input"
              className={styles.textarea}
              value={htmlContent}
              onChange={(e) => {
                setHtmlContent(e.target.value);
                if (activeTemplate) setActiveTemplate('');
              }}
              placeholder="Paste or type HTML here, or upload an .html file..."
              spellCheck={false}
            />
          </div>
        )}

        {showPreview && (
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <span className={styles.panelTitle}>
                <Icon name="eye" size={15} />
                <span>Sandboxed Preview</span>
              </span>
              <span className={styles.panelMeta}>
                {pageSize} · {orientation === 'landscape' ? 'Landscape' : 'Portrait'}
              </span>
            </div>
            <div className={styles.previewStage}>
              <iframe
                ref={iframeRef}
                title="Sandboxed HTML Preview"
                sandbox="allow-same-origin allow-modals"
                className={`${styles.previewFrame} ${
                  orientation === 'landscape' ? styles.previewLandscape : ''
                }`}
              />
            </div>
          </div>
        )}
      </div>

      {/* Compact Page & Export Bar */}
      <div className={styles.controlsCard}>
        <div className={styles.settingsRow}>
          <div className={styles.settingField}>
            <label htmlFor="html-pdf-page-size" className={styles.label}>
              Page Size
            </label>
            <select
              id="html-pdf-page-size"
              value={pageSize}
              onChange={(e) => setPageSize(e.target.value)}
              className={styles.select}
              suppressHydrationWarning
            >
              {PAGE_SIZES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.settingField}>
            <span className={styles.label} id="html-pdf-orientation-label">
              Orientation
            </span>
            <div
              className={styles.segmented}
              role="group"
              aria-labelledby="html-pdf-orientation-label"
            >
              <button
                type="button"
                className={`${styles.segBtn} ${orientation === 'portrait' ? styles.segBtnActive : ''}`}
                aria-pressed={orientation === 'portrait'}
                onClick={() => setOrientation('portrait')}
                suppressHydrationWarning
              >
                Portrait
              </button>
              <button
                type="button"
                className={`${styles.segBtn} ${orientation === 'landscape' ? styles.segBtnActive : ''}`}
                aria-pressed={orientation === 'landscape'}
                onClick={() => setOrientation('landscape')}
                suppressHydrationWarning
              >
                Landscape
              </button>
            </div>
          </div>

          <div className={`${styles.settingField} ${styles.marginField}`}>
            <div className={styles.marginHeader}>
              <label htmlFor="html-pdf-margin" className={styles.label}>
                Margin
              </label>
              <span className={styles.marginValue}>{margin} mm</span>
            </div>
            <input
              id="html-pdf-margin"
              type="range"
              min="0"
              max="30"
              step="5"
              value={margin}
              onChange={(e) => setMargin(Number(e.target.value))}
              className={styles.slider}
              suppressHydrationWarning
            />
          </div>

          <div className={styles.actionGroup}>
            <button
              type="button"
              className={styles.primaryOrangeBtn}
              onClick={handlePrintVectorPdf}
              disabled={!htmlContent.trim() || preparingPrint}
              suppressHydrationWarning
            >
              <Icon name="file-text" size={16} />
              <span>{preparingPrint ? 'Preparing...' : 'Save Vector PDF'}</span>
            </button>
            <button
              type="button"
              className={styles.secondaryPillBtn}
              onClick={handleDirectPdfExport}
              disabled={isProcessing || !htmlContent.trim()}
              suppressHydrationWarning
            >
              <Icon name="file-output" size={16} />
              <span>{isProcessing ? 'Generating...' : 'Download Direct PDF'}</span>
            </button>
          </div>
        </div>

        {isProcessing && (
          <OperationProgress percent={progress} label="Generating PDF..." onCancel={runner.cancel} />
        )}

        {error && <StatusAlert type="error" message={error} onDismiss={() => setError(null)} />}

        <div className={styles.modeNote} role="note">
          <Icon name="shield-check" size={15} />
          <span>
            Sanitized locally with zero uploads · <strong>Save Vector PDF</strong> keeps full CSS &amp; <code>@page</code> rules;{' '}
            <strong>Download Direct PDF</strong> builds a standalone PDF.
          </span>
        </div>
      </div>
    </div>
  );
}
