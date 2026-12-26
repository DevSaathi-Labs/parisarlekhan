'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { FileDropzone, formatBytes } from '@/components/common/file-dropzone.jsx';
import { Button } from '@/components/common/button.jsx';
import { Icon } from '@/components/common/icon.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { triggerBlobDownload } from '@/utils/download-helper.js';
import { OperationProgress } from '@/components/common/operation-progress.jsx';
import { useOperationRunner } from '@/hooks/use-operation-runner.js';
import {
  parsePdfDocumentModel,
  convertPdfToWord,
  convertPdfToPowerPoint,
  convertPdfToExcel,
} from '@/operations/pdf-to-office.js';
import { OCR_LANGUAGES, runOcrOnScannedPdf } from '@/operations/office/ocr-engine.js';
import styles from './pdf-to-office-workspace.module.css';

const FORMAT_CONFIG = {
  word: {
    title: 'PDF to Word (DOCX)',
    extension: '.docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    disclosure:
      'Preserves headings, lists, tables, and smart reading order for two-column PDFs in an editable Word file.',
    dropzoneDescription: 'Supports digital text PDFs and scanned PDFs (via optional 200 DPI OCR). Processed locally in your browser.',
    actionLabel: 'Convert to Word (.docx)',
    bestHint: 'Matches source PDF page size & orientation',
    fastHint: 'Clean A4 layout with headings, lists & tables',
    countLabel: 'pages',
    converter: convertPdfToWord,
  },
  powerpoint: {
    title: 'PDF to PowerPoint (PPTX)',
    extension: '.pptx',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    disclosure:
      'Preserves slide aspect ratio with pixel-accurate visuals & speaker notes, or native editable text and tables.',
    dropzoneDescription: 'Exports digital or scanned PDFs to PowerPoint (.pptx) locally.',
    actionLabel: 'Convert to PowerPoint (.pptx)',
    bestHint: 'Exact visual slides + extracted text in speaker notes',
    fastHint: 'Native editable text boxes, lists & tables',
    countLabel: 'slides',
    converter: convertPdfToPowerPoint,
  },
  excel: {
    title: 'PDF to Excel (XLSX)',
    extension: '.xlsx',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    disclosure:
      'Detects tables into Excel (.xlsx) worksheets with auto-sized columns, bold headers, and preserved IDs.',
    dropzoneDescription: 'Extracts tables and structured rows to Excel (.xlsx) locally.',
    actionLabel: 'Convert to Excel (.xlsx)',
    bestHint: 'Preserves detected table structure & spacing',
    fastHint: 'Quick grid extraction into worksheets',
    countLabel: 'sheets',
    converter: convertPdfToExcel,
  },
};

function computeSummaryStats(parsedDoc) {
  if (!parsedDoc || !Array.isArray(parsedDoc.pages)) {
    return { textItems: 0, headings: 0, lists: 0, tables: 0 };
  }
  let textItems = 0;
  let headings = 0;
  let lists = 0;
  let tables = 0;

  for (const page of parsedDoc.pages) {
    textItems += page.textItemsCount || 0;
    for (const block of page.blocks || []) {
      if (block.type === 'heading') headings++;
      else if (block.type === 'list_item') lists++;
      else if (block.type === 'table') tables++;
    }
  }

  return { textItems, headings, lists, tables };
}

function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '';
  if (ms < 1000) return `${Math.max(1, Math.round(ms))} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

/**
 * Universal Office Conversion Workspace.
 * Handles PDF to Word (DOCX), PDF to PowerPoint (PPTX), and PDF to Excel (XLSX).
 *
 * @param {Object} props
 * @param {'word' | 'powerpoint' | 'excel'} props.targetFormat
 */
export function PdfToOfficeWorkspace({ targetFormat = 'word' }) {
  const [file, setFile] = useState(null);
  const [parsedDoc, setParsedDoc] = useState(null);
  const [loading, setLoading] = useState(false);
  const [parseProgress, setParseProgress] = useState({ current: 0, total: 0, percent: 0 });
  const [warnings, setWarnings] = useState([]);
  const [conversionMode, setConversionMode] = useState('best');
  const [ocrLanguage, setOcrLanguage] = useState('eng');
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState({ current: 0, total: 0, percent: 0 });
  const [completedResult, setCompletedResult] = useState(null);
  const parseAbortRef = useRef(null);
  const ocrAbortRef = useRef(null);
  const pageRefs = useRef(new Map());
  const runner = useOperationRunner(`pdf-to-${targetFormat}`);

  const formatConfig = FORMAT_CONFIG[targetFormat] || FORMAT_CONFIG.word;

  useEffect(() => {
    return () => {
      parseAbortRef.current?.abort();
      ocrAbortRef.current?.abort();
    };
  }, []);

  const stats = useMemo(() => computeSummaryStats(parsedDoc), [parsedDoc]);

  const handleReset = () => {
    parseAbortRef.current?.abort();
    parseAbortRef.current = null;
    ocrAbortRef.current?.abort();
    ocrAbortRef.current = null;
    runner.cancel();
    runner.setError(null);
    setFile(null);
    setParsedDoc(null);
    setLoading(false);
    setOcrRunning(false);
    setWarnings([]);
    setCompletedResult(null);
    setParseProgress({ current: 0, total: 0, percent: 0 });
    setOcrProgress({ current: 0, total: 0, percent: 0 });
  };

  const handleFileSelect = async (files) => {
    if (!files || files.length === 0) return;
    const selected = files[0];
    if (parseAbortRef.current) parseAbortRef.current.abort();
    if (ocrAbortRef.current) ocrAbortRef.current.abort();
    const controller = new AbortController();
    parseAbortRef.current = controller;

    setFile(selected);
    setParsedDoc(null);
    setCompletedResult(null);
    runner.setError(null);
    setWarnings([]);
    setParseProgress({ current: 0, total: 0, percent: 0 });
    setLoading(true);

    try {
      const model = await parsePdfDocumentModel(selected, {
        signal: controller.signal,
        onProgress: (p) => setParseProgress(p),
      });
      setParsedDoc(model);
      setWarnings(model.warnings || []);
    } catch (err) {
      if (err?.code === 'OPERATION_CANCELLED' || err?.name === 'AbortError') {
        setFile(null);
        setParsedDoc(null);
      } else {
        runner.setError(err?.userMessage || err?.message || 'Failed to inspect PDF structure.');
        setParsedDoc(null);
      }
    } finally {
      if (parseAbortRef.current === controller) {
        parseAbortRef.current = null;
      }
      setLoading(false);
    }
  };

  const handleModeChange = (mode) => {
    if (converting || mode === conversionMode) return;
    setConversionMode(mode);
    setCompletedResult(null);
  };

  const handleRunOcr = async () => {
    if (!file || ocrRunning) return;
    if (ocrAbortRef.current) ocrAbortRef.current.abort();
    const controller = new AbortController();
    ocrAbortRef.current = controller;

    runner.setError(null);
    setCompletedResult(null);
    setOcrProgress({ current: 0, total: parsedDoc?.numPages || 0, percent: 0 });
    setOcrRunning(true);

    try {
      const ocrModel = await runOcrOnScannedPdf(file, {
        language: ocrLanguage,
        signal: controller.signal,
        onProgress: (p) => setOcrProgress(p),
      });
      setParsedDoc(ocrModel);
      setWarnings(ocrModel.warnings || []);
    } catch (err) {
      if (err?.code !== 'OPERATION_CANCELLED' && err?.name !== 'AbortError') {
        runner.setError(err?.userMessage || err?.message || 'OCR failed on this PDF.');
      }
    } finally {
      if (ocrAbortRef.current === controller) {
        ocrAbortRef.current = null;
      }
      setOcrRunning(false);
    }
  };

  const handleConvert = async () => {
    if (!file || !parsedDoc || parsedDoc.isScanned) return;
    setCompletedResult(null);
    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const result = await runner.run(({ signal, onProgress }) =>
      formatConfig.converter(file, {
        parsedModel: parsedDoc,
        conversionMode,
        signal,
        onProgress,
      })
    );

    if (result) {
      const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const baseName = file.name.replace(/\.pdf$/i, '');
      const downloadName = `${baseName}${formatConfig.extension}`;
      const outputCount = result.pageCount ?? result.slideCount ?? result.sheetCount ?? parsedDoc.numPages;

      triggerBlobDownload(result.blob, downloadName);
      setCompletedResult({
        blob: result.blob,
        filename: downloadName,
        sizeBytes: result.blob.size,
        count: outputCount,
        elapsedMs: Math.max(0, endTime - startTime),
      });
      if (result.warnings && result.warnings.length > 0) {
        setWarnings(result.warnings);
      }
    }
  };

  const handleJumpToPage = (e) => {
    const pageNum = Number(e.target.value);
    const node = pageRefs.current.get(pageNum);
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const converting = runner.isProcessing;
  const error = runner.error;

  return (
    <div className={styles.container}>
      {/* Single consolidated disclosure bar (preserves exact multi-column notice & ARIA semantics for Word) */}
      <StatusAlert type="info" message={formatConfig.disclosure} />

      {!file && !loading && (
        <FileDropzone
          files={[]}
          onFilesChange={handleFileSelect}
          allowMultiple={false}
          acceptedExtensions={['.pdf']}
          description={formatConfig.dropzoneDescription}
        />
      )}

      {loading && (
        <div className={styles.card}>
          <div className={styles.loadingHeader}>
            <span className={styles.fileIconBadge} aria-hidden="true">
              <Icon name="file" size={18} />
            </span>
            <div className={styles.fileHeadingMeta}>
              <div className={styles.fileName} title={file?.name}>
                {file?.name || 'Selected PDF'}
              </div>
              {file?.size ? (
                <div className={styles.fileSubmeta}>{formatBytes(file.size)} · Inspecting structure locally</div>
              ) : null}
            </div>
          </div>
          <OperationProgress
            percent={parseProgress.percent || 0}
            label={
              parseProgress.total > 0
                ? `Analyzing PDF layout: page ${parseProgress.current} of ${parseProgress.total}...`
                : 'Analyzing PDF document layout and extracting text streams...'
            }
            onCancel={() => parseAbortRef.current?.abort()}
          />
        </div>
      )}

      {error && (
        <StatusAlert
          type="error"
          title="Cannot Complete Conversion"
          message={error}
          action={
            !parsedDoc && (
              <div className={styles.errorActions}>
                {file && (
                  <Button variant="secondary" size="sm" onClick={() => handleFileSelect([file])}>
                    Try Again
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={handleReset}>
                  Choose Different PDF
                </Button>
              </div>
            )
          }
        />
      )}

      {file && !loading && parsedDoc && (
        <div className={styles.workspace}>
          {parsedDoc.hasMultiColumn && (
            <div className={styles.fullSpan}>
              <StatusAlert
                type={parsedDoc.autoOrderedColumns ? 'info' : 'warning'}
                message={
                  parsedDoc.autoOrderedColumns
                    ? 'Two-column layout detected — reading order is arranged column by column. Review the preview below before downloading.'
                    : 'Complex multi-column layout detected. Review the extracted reading order below; minor adjustments in Word may be helpful.'
                }
              />
            </div>
          )}

          {/* Left column: File Summary, Mode Selector, Completion / Action Controls */}
          <div className={styles.controlsColumn}>
            <div className={styles.card}>
              <div className={styles.fileHeader}>
                <span className={styles.fileIconBadge} aria-hidden="true">
                  <Icon name="file" size={20} />
                </span>
                <div className={styles.fileHeadingMeta}>
                  <h3 className={styles.fileName} title={file.name}>
                    {file.name}
                  </h3>
                  <div className={styles.fileSubmeta}>
                    <span>{formatBytes(file.size)}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {parsedDoc.numPages} {parsedDoc.numPages === 1 ? 'page' : 'pages'}
                    </span>
                  </div>
                </div>
                <span
                  className={`${styles.statusBadge} ${
                    parsedDoc.isScanned ? styles.statusBadgeWarning : styles.statusBadgeSuccess
                  }`}
                >
                  {parsedDoc.isScanned ? 'Scanned' : 'Text ready'}
                </span>
              </div>

              {!parsedDoc.isScanned && (
                <div className={styles.statsGrid} aria-label="Extracted structure summary">
                  <div className={styles.statCell}>
                    <span className={styles.statValue}>{parsedDoc.numPages}</span>
                    <span className={styles.statLabel}>Pages</span>
                  </div>
                  <div className={styles.statCell}>
                    <span className={styles.statValue}>{stats.headings}</span>
                    <span className={styles.statLabel}>Headings</span>
                  </div>
                  <div className={styles.statCell}>
                    <span className={styles.statValue}>{stats.lists}</span>
                    <span className={styles.statLabel}>List items</span>
                  </div>
                  <div className={styles.statCell}>
                    <span className={styles.statValue}>{stats.tables}</span>
                    <span className={styles.statLabel}>Tables</span>
                  </div>
                </div>
              )}

              {parsedDoc.isScanned ? (
                <div className={styles.scannedBox}>
                  <p className={styles.scannedText}>
                    <strong>Scanned PDF detected.</strong> This document has no selectable text layer. Run client-side OCR (200 DPI, powered by lazy-loaded Tesseract WASM) to extract text before converting.
                  </p>
                  {ocrRunning ? (
                    <OperationProgress
                      percent={ocrProgress.percent || 0}
                      label={
                        ocrProgress.total > 0
                          ? `Running OCR: page ${ocrProgress.current} of ${ocrProgress.total}...`
                          : 'Loading OCR engine...'
                      }
                      onCancel={() => ocrAbortRef.current?.abort()}
                    />
                  ) : (
                    <div className={styles.ocrControls}>
                      <label className={styles.selectLabel}>
                        <span>OCR Language</span>
                        <select
                          className={styles.selectInput}
                          value={ocrLanguage}
                          onChange={(e) => setOcrLanguage(e.target.value)}
                          aria-label="OCR Language"
                        >
                          {OCR_LANGUAGES.map((lang) => (
                            <option key={lang.code} value={lang.code}>
                              {lang.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className={styles.actions}>
                        <Button variant="primary" onClick={handleRunOcr}>
                          Run OCR (200 DPI)
                        </Button>
                        <Button variant="outline" onClick={handleReset}>
                          Choose Different PDF
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className={styles.sectionBlock}>
                    <span className={styles.sectionLabel}>Conversion mode</span>
                    <div
                      className={styles.modeGroup}
                      role="radiogroup"
                      aria-label="Conversion mode"
                    >
                      <label
                        className={`${styles.modeCard} ${
                          conversionMode === 'best' ? styles.modeCardSelected : ''
                        }`}
                      >
                        <input
                          type="radio"
                          name="conversionMode"
                          value="best"
                          className={styles.srRadio}
                          checked={conversionMode === 'best'}
                          onChange={() => handleModeChange('best')}
                          disabled={converting}
                        />
                        <span className={styles.radioIndicator} aria-hidden="true" />
                        <span className={styles.modeContent}>
                          <span className={styles.modeTitle}>Best layout</span>
                          <span className={styles.modeHint}>{formatConfig.bestHint}</span>
                        </span>
                      </label>

                      <label
                        className={`${styles.modeCard} ${
                          conversionMode === 'fast' ? styles.modeCardSelected : ''
                        }`}
                      >
                        <input
                          type="radio"
                          name="conversionMode"
                          value="fast"
                          className={styles.srRadio}
                          checked={conversionMode === 'fast'}
                          onChange={() => handleModeChange('fast')}
                          disabled={converting}
                        />
                        <span className={styles.radioIndicator} aria-hidden="true" />
                        <span className={styles.modeContent}>
                          <span className={styles.modeTitle}>Fast</span>
                          <span className={styles.modeHint}>{formatConfig.fastHint}</span>
                        </span>
                      </label>
                    </div>
                  </div>

                  {converting && (
                    <OperationProgress
                      percent={runner.progress}
                      label="Generating verified Office package..."
                      onCancel={runner.cancel}
                    />
                  )}

                  {completedResult && !converting && (
                    <div className={styles.successCard} role="status" aria-live="polite">
                      <div className={styles.successHeader}>
                        <span className={styles.successIcon} aria-hidden="true">
                          <Icon name="circle-check" size={18} />
                        </span>
                        <div>
                          <div className={styles.successTitle}>Conversion complete</div>
                          <div className={styles.successSubtitle}>
                            {completedResult.filename} downloaded
                          </div>
                        </div>
                      </div>
                      <div className={styles.successMeta}>
                        <span>{formatBytes(completedResult.sizeBytes)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {completedResult.count} {formatConfig.countLabel}
                        </span>
                        {completedResult.elapsedMs > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{formatDuration(completedResult.elapsedMs)}</span>
                          </>
                        )}
                      </div>
                      <div className={styles.actions}>
                        <Button
                          variant="primary"
                          onClick={() => triggerBlobDownload(completedResult.blob, completedResult.filename)}
                        >
                          Download again
                        </Button>
                        <Button variant="outline" onClick={handleReset}>
                          Convert another PDF
                        </Button>
                      </div>
                    </div>
                  )}

                  {!completedResult && (
                    <div className={styles.actions}>
                      <Button variant="primary" onClick={handleConvert} disabled={converting}>
                        {converting ? 'Generating Office Package...' : formatConfig.actionLabel}
                      </Button>
                      <Button variant="outline" onClick={handleReset} disabled={converting}>
                        Choose Different PDF
                      </Button>
                    </div>
                  )}

                  <p className={styles.privacyFootNote}>
                    Processed locally in your browser · {stats.textItems.toLocaleString()} text items detected · Verified ZIP output
                  </p>
                </>
              )}

              {warnings.length > 0 && (
                <div className={styles.warningsBox} role="note">
                  <div className={styles.warningsTitle}>
                    Extraction notes ({warnings.length})
                  </div>
                  <ul className={styles.warningList}>
                    {warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Right column: Extracted Content Inspection Preview */}
          <div className={styles.card}>
            <div className={styles.previewCardHeader}>
              <h3 className={styles.cardTitle}>
                <Icon name="eye" size={18} />
                Extracted Content Inspection
              </h3>
              {parsedDoc.numPages > 2 && (
                <select
                  className={styles.pageJumpSelect}
                  aria-label="Jump to page"
                  defaultValue="1"
                  onChange={handleJumpToPage}
                >
                  {parsedDoc.pages.map((p) => (
                    <option key={p.pageNumber} value={p.pageNumber}>
                      Page {p.pageNumber}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className={styles.previewContainer}>
              {parsedDoc.pages.map((p) => {
                let orderedCounter = 0;
                return (
                  <div
                    key={p.pageNumber}
                    ref={(el) => {
                      if (el) pageRefs.current.set(p.pageNumber, el);
                      else pageRefs.current.delete(p.pageNumber);
                    }}
                    className={styles.previewPage}
                  >
                    <div className={styles.pageHeader}>
                      <span>Page {p.pageNumber}</span>
                      <span className={styles.pageMeta}>
                        {p.blocks.length} {p.blocks.length === 1 ? 'block' : 'blocks'}
                      </span>
                    </div>

                    {p.blocks.length === 0 ? (
                      <p className={styles.emptyPage}>
                        No digital text or tables detected on this page.
                      </p>
                    ) : (
                      p.blocks.map((b, bIdx) => {
                        if (b.type === 'heading') {
                          orderedCounter = 0;
                          return (
                            <div
                              key={bIdx}
                              className={
                                b.level === 1 ? styles.previewHeading1 : styles.previewHeading2
                              }
                            >
                              {b.text}
                            </div>
                          );
                        }
                        if (b.type === 'list_item') {
                          const isOrdered = b.listType === 'ordered';
                          if (isOrdered) orderedCounter++;
                          else orderedCounter = 0;
                          return (
                            <div key={bIdx} className={styles.previewList}>
                              <span className={styles.listMarker} aria-hidden="true">
                                {isOrdered ? `${orderedCounter}.` : '•'}
                              </span>
                              <span>{b.text}</span>
                            </div>
                          );
                        }
                        orderedCounter = 0;
                        if (b.type === 'table') {
                          return (
                            <div key={bIdx} className={styles.tableScroll}>
                              <table className={styles.previewTable}>
                                <tbody>
                                  {b.rows.map((r, rIdx) => (
                                    <tr key={rIdx}>
                                      {r.map((c, cIdx) => (
                                        <td key={cIdx}>{c}</td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          );
                        }
                        return (
                          <p key={bIdx} className={styles.previewParagraph}>
                            {b.text}
                          </p>
                        );
                      })
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
