'use client';

import { useRef, useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { Button } from '@/components/common/button.jsx';
import { Icon } from '@/components/common/icon.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { triggerBlobDownload } from '@/utils/download-helper.js';
import { OperationProgress } from '@/components/common/operation-progress.jsx';
import { useOperationRunner } from '@/hooks/use-operation-runner.js';
import { parsePdfDocumentModel, convertPdfToWord, convertPdfToPowerPoint, convertPdfToExcel } from '@/operations/pdf-to-office.js';
import { OCR_LANGUAGES, runOcrOnScannedPdf } from '@/operations/office/ocr-engine.js';
import styles from './pdf-to-office-workspace.module.css';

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
  const [conversionMode, setConversionMode] = useState('fast');
  const [ocrLanguage, setOcrLanguage] = useState('eng');
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState({ current: 0, total: 0, percent: 0 });
  const parseAbortRef = useRef(null);
  const ocrAbortRef = useRef(null);
  const runner = useOperationRunner(`pdf-to-${targetFormat}`);

  const formatConfig = {
    word: {
      title: 'PDF to Word (DOCX)',
      extension: '.docx',
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      disclosure: 'Text, headings, lists, and basic tables are extracted into an editable Word document.',
      actionLabel: 'Convert to Word (.docx)',
      converter: convertPdfToWord,
    },
    powerpoint: {
      title: 'PDF to PowerPoint (PPTX)',
      extension: '.pptx',
      mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      disclosure:
        'Fast mode creates native editable PowerPoint text boxes from extracted content. Best layout mode places a rendered page image as the slide background with editable text overlays on top; background graphics are not individually element-editable.',
      actionLabel: 'Convert to PowerPoint (.pptx)',
      converter: convertPdfToPowerPoint,
    },
    excel: {
      title: 'PDF to Excel (XLSX)',
      extension: '.xlsx',
      mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disclosure: 'Table rows and columns with numeric values are detected and exported into individual worksheets. Please inspect the extracted data below before downloading.',
      actionLabel: 'Convert to Excel (.xlsx)',
      converter: convertPdfToExcel,
    },
  }[targetFormat];

  const handleFileSelect = async (files) => {
    if (!files || files.length === 0) return;
    const selected = files[0];
    if (parseAbortRef.current) parseAbortRef.current.abort();
    const controller = new AbortController();
    parseAbortRef.current = controller;

    setFile(selected);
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

  const handleRunOcr = async () => {
    if (!file || ocrRunning) return;
    if (ocrAbortRef.current) ocrAbortRef.current.abort();
    const controller = new AbortController();
    ocrAbortRef.current = controller;

    runner.setError(null);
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
    if (!file) return;

    const result = await runner.run(({ signal, onProgress }) =>
      formatConfig.converter(file, {
        parsedModel: parsedDoc,
        conversionMode,
        signal,
        onProgress,
      })
    );
    if (result) {
      const baseName = file.name.replace(/\.pdf$/i, '');
      const downloadName = `${baseName}${formatConfig.extension}`;
      triggerBlobDownload(result.blob, downloadName);
      if (result.warnings && result.warnings.length > 0) {
        setWarnings(result.warnings);
      }
    }
  };

  const converting = runner.isProcessing;
  const error = runner.error;

  return (
    <div className={styles.container}>
      {/* Honest Architectural Disclosure Banner */}
      <div className={styles.disclaimerBanner} role="note">
        <Icon name="info" size={20} />
        <div className={styles.disclaimerContent}>
          <div className={styles.disclaimerTitle}>Formatting and layout notice</div>
          <p>{formatConfig.disclosure}</p>
        </div>
      </div>

      {targetFormat === 'word' && (
        <StatusAlert
          type="info"
          message="For multi-column research papers, text is extracted sequentially; slight manual column adjustment in Word may be required."
        />
      )}

      {!file && (
        <FileDropzone
          files={[]}
          onFilesChange={(selectedFiles) => handleFileSelect(selectedFiles)}
          allowMultiple={false}
          acceptedExtensions={['.pdf']}
          description="Select a PDF to convert, or drag and drop it here"
        />
      )}

      {loading && (
        <div className={styles.card}>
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
        <div className={styles.scannedNotice} role="alert">
          <strong>Cannot Complete Conversion:</strong> {error}
        </div>
      )}

      {file && !loading && parsedDoc && (
        <div className={styles.layoutSection}>
          {parsedDoc.hasMultiColumn && (
            <StatusAlert
              type="warning"
              message="Multi-column or complex layout detected. Columns are extracted sequentially; minor manual column adjustment may be needed in the exported Office file."
            />
          )}

          {/* File details & Settings */}
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>
              <Icon name="file" size={20} />
              {file.name}
            </h3>
            <p style={{ fontSize: '0.875rem', color: '#4b5563' }}>
              Pages: <strong>{parsedDoc.numPages}</strong> | Text content:{' '}
              <strong>{parsedDoc.isScanned ? 'None (Scanned PDF)' : 'Detected (selectable)'}</strong>
            </p>

            {parsedDoc.isScanned ? (
              <div className={styles.scannedNotice}>
                <p style={{ marginBottom: '0.75rem' }}>
                  <strong>Scanned PDF Detected:</strong> This document has no selectable text layer. Run client-side OCR (200 DPI, powered by lazy-loaded Tesseract WASM) to extract text before converting.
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
                  <div className={styles.actions} style={{ alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <label style={{ fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span>OCR Language:</span>
                      <select
                        value={ocrLanguage}
                        onChange={(e) => setOcrLanguage(e.target.value)}
                        aria-label="OCR Language"
                        style={{ padding: '0.375rem 0.5rem', borderRadius: '0.375rem', border: '1px solid #d1d5db' }}
                      >
                        {OCR_LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Button variant="primary" onClick={handleRunOcr}>
                      Run OCR (200 DPI) &amp; Extract Text
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setFile(null);
                        setParsedDoc(null);
                      }}
                    >
                      Choose Different PDF
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <p style={{ fontSize: '0.875rem', color: '#4b5563', marginBottom: '0.75rem' }}>
                  Extracted {parsedDoc.pages.reduce((acc, p) => acc + p.textItemsCount, 0)} text items across {parsedDoc.numPages} page(s).
                </p>

                <div
                  role="radiogroup"
                  aria-label="Conversion mode"
                  style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem', fontSize: '0.875rem' }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="conversionMode"
                      value="fast"
                      checked={conversionMode === 'fast'}
                      onChange={() => setConversionMode('fast')}
                      disabled={converting}
                    />
                    <span><strong>Fast</strong> (text &amp; structure)</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="conversionMode"
                      value="best"
                      checked={conversionMode === 'best'}
                      onChange={() => setConversionMode('best')}
                      disabled={converting}
                    />
                    <span><strong>Best layout</strong> {targetFormat === 'powerpoint' ? '(rendered slide background + text boxes)' : '(preserve structure & spacing)'}</span>
                  </label>
                </div>

                {converting && (
                  <div style={{ marginBottom: '1rem' }}>
                    <OperationProgress
                      percent={runner.progress}
                      label="Generating Office Package..."
                      onCancel={runner.cancel}
                    />
                  </div>
                )}
                <div className={styles.actions}>
                  <Button
                    variant="primary"
                    onClick={handleConvert}
                    disabled={converting}
                  >
                    {converting ? 'Generating Office Package...' : formatConfig.actionLabel}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setFile(null);
                      setParsedDoc(null);
                    }}
                    disabled={converting}
                  >
                    Choose Different PDF
                  </Button>
                </div>
              </div>
            )}

            {warnings.length > 0 && (
              <div className={styles.warningsBox}>
                <strong>Extraction Warnings:</strong>
                {warnings.map((w, idx) => (
                  <div key={idx} className={styles.warningItem}>
                    • {w}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Extracted Data Inspection Preview */}
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>
              <Icon name="eye" size={20} />
              Extracted Content Inspection
            </h3>
            <div className={styles.previewContainer}>
              {parsedDoc.pages.map((p) => (
                <div key={p.pageNumber} className={styles.previewPage}>
                  <div className={styles.pageHeader}>Page {p.pageNumber}</div>
                  {p.blocks.length === 0 ? (
                    <p style={{ fontStyle: 'italic', color: '#9ca3af', fontSize: '0.875rem' }}>
                      No digital text or tables detected on this page.
                    </p>
                  ) : (
                    p.blocks.map((b, bIdx) => {
                      if (b.type === 'heading') {
                        return (
                          <div key={bIdx} className={styles.previewHeading}>
                            {b.text}
                          </div>
                        );
                      }
                      if (b.type === 'list_item') {
                        return (
                          <div key={bIdx} className={styles.previewList}>
                            • {b.text}
                          </div>
                        );
                      }
                      if (b.type === 'table') {
                        return (
                          <table key={bIdx} className={styles.previewTable}>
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
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
