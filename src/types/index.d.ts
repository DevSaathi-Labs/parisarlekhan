/**
 * Core type declarations for ParisarLekhan platform contracts.
 * Used for IDE autocompletion and static contract references without converting runtime code to TypeScript.
 */

export interface ValidationResult {
  isValid: boolean;
  error: string | null;
  code?: string;
  pageCount?: number;
}

export type ErrorCategoryType =
  | 'VALIDATION'
  | 'UNSUPPORTED'
  | 'PROCESSING'
  | 'CANCELLATION'
  | 'UNEXPECTED';

export interface AppErrorShape {
  category: ErrorCategoryType;
  userMessage: string;
  diagnosticCode: string;
  originalError: Error | null;
}

export interface DocumentOperationProgress {
  stage: 'idle' | 'validating' | 'processing' | 'rendering' | 'complete' | 'error';
  percent: number;
  message?: string;
}

export interface PdfDocumentSummary {
  pageCount: number;
  sizeBytes: number;
}

export type ToolStatus = 'available' | 'in-development' | 'unavailable';

export type ToolCategory = 'organize' | 'convert' | 'optimize' | 'edit' | 'security';

export interface ToolDefinition {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: ToolCategory;
  acceptedTypes: string[];
  status: ToolStatus;
  icon: string;
  usageGuidance: string;
}
