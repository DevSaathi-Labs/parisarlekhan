'use client';

import { useState } from 'react';
import { FileDropzone } from '@/components/common/file-dropzone.jsx';
import { Button } from '@/components/common/button.jsx';
import { Icon } from '@/components/common/icon.jsx';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { triggerBlobDownload } from '@/utils/download-helper.js';
import { concurrencyGuard } from '@/utils/concurrency-guard.js';
import { parsePdfDocumentModel, convertPdfToWord, convertPdfToPowerPoint, convertPdfToExcel } from '@/operations/pdf-to-office.js';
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
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState(null);
  const [warnings, setWarnings] = useState([]);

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
      disclosure: 'Each PDF page is converted into an editable PowerPoint slide with reconstructed title and content shapes. We never generate fake screenshot-based slides.',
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
    setFile(selected);
    setError(null);
    setWarnings([]);
    setLoading(true);

    try {
      const model = await parsePdfDocumentModel(selected);
      setParsedDoc(model);
      setWarnings(model.warnings);
    } catch (err) {
      setError(err?.message || 'Failed to inspect PDF structure.');
      setParsedDoc(null);
    } finally {
      setLoading(false);
    }
  };

  const handleConvert = async () => {
    if (!file) return;

    try {
      concurrencyGuard.acquire(`pdf-to-${targetFormat}`);
    } catch (guardErr) {
      setError(guardErr.userMessage || guardErr.message);
      return;
    }

    setConverting(true);
    setError(null);

    try {
      const result = await formatConfig.converter(file);
      const baseName = file.name.replace(/\.pdf$/i, '');
      const downloadName = `${baseName}${formatConfig.extension}`;

      triggerBlobDownload(result.blob, downloadName);
      if (result.warnings && result.warnings.length > 0) {
        setWarnings(result.warnings);
      }
    } catch (err) {
      setError(err?.userMessage || err?.message || 'Conversion failed.');
    } finally {
      concurrencyGuard.release(`pdf-to-${targetFormat}`);
      setConverting(false);
    }
  };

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
          <p>Analyzing PDF document layout and extracting text streams...</p>
        </div>
      )}

      {error && (
        <div className={styles.scannedNotice} role="alert">
          <strong>Cannot Complete Conversion:</strong> {error}
        </div>
      )}

      {file && !loading && parsedDoc && (
        <div className={styles.layoutSection}>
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
                <strong>Scanned PDF Limitation:</strong> This document contains only scanned raster images and no selectable text. Generating editable Office documents requires digital text or OCR. ParisarLekhan strictly refrains from pasting screenshots into Office documents.
              </div>
            ) : (
              <div>
                <p style={{ fontSize: '0.875rem', color: '#4b5563', marginBottom: '1rem' }}>
                  Extracted {parsedDoc.pages.reduce((acc, p) => acc + p.textItemsCount, 0)} text items across {parsedDoc.numPages} page(s).
                </p>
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
