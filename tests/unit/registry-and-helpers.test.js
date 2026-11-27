import { describe, it, expect } from 'vitest';
import { TOOLS_REGISTRY, getToolBySlug } from '@/config/tools';
import { AppError, ErrorCategory } from '@/utils/error-model';
import { sanitizeFilename } from '@/utils/download-helper';

describe('Tool Registry and Routing Integrity', () => {
  it('contains exactly 12 registered tools', () => {
    expect(TOOLS_REGISTRY.length).toBe(12);
  });

  it('ensures each tool has unique id, slug, and valid status', () => {
    const ids = new Set();
    const slugs = new Set();
    const validStatuses = ['available', 'in-development', 'unavailable'];
    const validCategories = ['organize', 'convert', 'optimize', 'edit', 'security'];

    TOOLS_REGISTRY.forEach(tool => {
      expect(tool.id).toBeDefined();
      expect(tool.slug).toBeDefined();
      expect(ids.has(tool.id)).toBe(false);
      expect(slugs.has(tool.slug)).toBe(false);
      ids.add(tool.id);
      slugs.add(tool.slug);

      expect(validStatuses).toContain(tool.status);
      expect(validCategories).toContain(tool.category);
      expect(tool.acceptedTypes.length).toBeGreaterThan(0);
      expect(tool.usageGuidance.length).toBeGreaterThan(5);
    });
  });

  it('verifies 11 tools are available and protect-pdf is unavailable with disclosure', () => {
    const availableTools = TOOLS_REGISTRY.filter(t => t.status === 'available');
    const unavailableTools = TOOLS_REGISTRY.filter(t => t.status === 'unavailable');

    expect(availableTools.length).toBe(11);
    expect(unavailableTools.length).toBe(1);
    expect(unavailableTools[0].id).toBe('protect-pdf');
  });

  it('correctly resolves tools by slug and filters by category', () => {
    expect(getToolBySlug('merge-pdf')?.name).toBe('Merge PDF');
    expect(getToolBySlug('non-existent-tool')).toBeUndefined();

    const organizeTools = TOOLS_REGISTRY.filter(t => t.category === 'organize');
    expect(organizeTools.length).toBe(4); // merge, split, organize, rotate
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
