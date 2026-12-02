import { describe, it, expect } from 'vitest';
import { TOOLS_REGISTRY, getToolBySlug } from '@/config/tools';
import { AppError, ErrorCategory } from '@/utils/error-model';
import { sanitizeFilename } from '@/utils/download-helper';

describe('Tool Registry and Routing Integrity', () => {
  it('contains exactly 24 registered tools', () => {
    expect(TOOLS_REGISTRY.length).toBe(24);
  });

  it('ensures each tool has unique id, slug, route, and valid status', () => {
    const ids = new Set();
    const slugs = new Set();
    const routes = new Set();
    const validStatuses = ['available', 'in-development', 'unavailable'];
    const validCategories = ['pdf-tools', 'convert-to-pdf', 'convert-from-pdf'];

    TOOLS_REGISTRY.forEach(tool => {
      expect(tool.id).toBeDefined();
      expect(tool.slug).toBeDefined();
      expect(tool.route).toBe(`/tools/${tool.slug}`);
      expect(ids.has(tool.id)).toBe(false);
      expect(slugs.has(tool.slug)).toBe(false);
      expect(routes.has(tool.route)).toBe(false);
      ids.add(tool.id);
      slugs.add(tool.slug);
      routes.add(tool.route);

      expect(validStatuses).toContain(tool.status);
      expect(validCategories).toContain(tool.category);
      expect(tool.acceptedTypes.length).toBeGreaterThan(0);
      expect(tool.outputFormat).toBeDefined();
      expect(tool.processingCapability).toBeDefined();
      expect(tool.usageGuidance.length).toBeGreaterThan(5);
    });
  });

  it('verifies 20 tools are available and 4 excluded pilot tools are marked in-development', () => {
    const availableTools = TOOLS_REGISTRY.filter(t => t.status === 'available');
    const inDevTools = TOOLS_REGISTRY.filter(t => t.status === 'in-development');

    expect(availableTools.length).toBe(20);
    expect(inDevTools.length).toBe(4);
    const inDevIds = inDevTools.map(t => t.id);
    expect(inDevIds).toContain('protect-pdf');
    expect(inDevIds).toContain('word-to-pdf');
    expect(inDevIds).toContain('powerpoint-to-pdf');
    expect(inDevIds).toContain('excel-to-pdf');
  });

  it('correctly categorizes tools across the 3 unified categories', () => {
    const pdfTools = TOOLS_REGISTRY.filter(t => t.category === 'pdf-tools');
    const convertToPdf = TOOLS_REGISTRY.filter(t => t.category === 'convert-to-pdf');
    const convertFromPdf = TOOLS_REGISTRY.filter(t => t.category === 'convert-from-pdf');

    expect(pdfTools.length).toBe(13);
    expect(convertToPdf.length).toBe(6);
    expect(convertFromPdf.length).toBe(5);

    expect(getToolBySlug('merge-pdf')?.category).toBe('pdf-tools');
    expect(getToolBySlug('jpg-to-pdf')?.category).toBe('convert-to-pdf');
    expect(getToolBySlug('pdf-to-word')?.category).toBe('convert-from-pdf');
  });
});

describe('Download Helper & Filename Sanitization', () => {
  it('sanitizes dangerous characters, path traversal, and controls in filenames', () => {
    expect(sanitizeFilename('../../../etc/passwd')).toBe('.._.._.._etc_passwd');
    expect(sanitizeFilename('report:final<draft>?.pdf')).toBe('report_final_draft__.pdf');
    expect(sanitizeFilename('   spaces_document.pdf   ')).toBe('spaces_document.pdf');
    expect(sanitizeFilename('', 'fallback.pdf')).toBe('fallback.pdf');
    expect(sanitizeFilename(null, 'default.pdf')).toBe('default.pdf');
    expect(sanitizeFilename('normal-file_name 2026.pdf')).toBe('normal-file_name 2026.pdf');
  });
});

describe('Error Model & Classification Mapping', () => {
  it('creates validation errors with correct category and diagnostic codes', () => {
    const err = AppError.validation('File is empty', 'ERR_FILE_EMPTY');
    expect(err.category).toBe(ErrorCategory.VALIDATION);
    expect(err.userMessage).toBe('File is empty');
    expect(err.diagnosticCode).toBe('ERR_FILE_EMPTY');
    expect(err.name).toBe('AppError');
  });

  it('creates unsupported errors with proper message mapping', () => {
    const err = AppError.unsupported('Unsupported encryption', 'ERR_ENCRYPTED');
    expect(err.category).toBe(ErrorCategory.UNSUPPORTED);
    expect(err.userMessage).toContain('Unsupported');
  });

  it('creates processing errors preserving root cause privately', () => {
    const root = new Error('Low level parser crash');
    const err = AppError.processing('Processing failed', 'ERR_STREAM', root);
    expect(err.category).toBe(ErrorCategory.PROCESSING);
    expect(err.userMessage).toBe('Processing failed');
    expect(err.originalError).toBe(root);
    expect(err.message).toBe('Processing failed'); // does not leak root crash in main message
  });

  it('creates cancellation and unexpected error fallbacks', () => {
    const cancel = AppError.cancellation();
    expect(cancel.category).toBe(ErrorCategory.CANCELLATION);

    const unexpected = AppError.unexpected();
    expect(unexpected.category).toBe(ErrorCategory.UNEXPECTED);
    expect(unexpected.userMessage).toContain('unexpected error');
  });
});
