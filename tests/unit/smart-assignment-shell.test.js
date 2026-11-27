import { describe, it, expect } from 'vitest';
import { TASK_TYPES, WORKFLOW_STEPS } from '@/components/operations/smart-assignment-shell.jsx';

describe('Smart Assignment Workflow Shell Specifications', () => {
  it('defines the 4 required task types with titles and descriptions', () => {
    expect(TASK_TYPES.length).toBe(4);
    const ids = TASK_TYPES.map((t) => t.id);
    expect(ids).toContain('assignment');
    expect(ids).toContain('lab-record');
    expect(ids).toContain('project-report');
    expect(ids).toContain('other');

    TASK_TYPES.forEach((task) => {
      expect(task.title.length).toBeGreaterThan(0);
      expect(task.description.length).toBeGreaterThan(10);
      expect(task.icon).toBeDefined();
    });
  });

  it('defines the 6 sequential workflow steps in correct order', () => {
    expect(WORKFLOW_STEPS.length).toBe(6);
    expect(WORKFLOW_STEPS[0].name).toBe('Document Type');
    expect(WORKFLOW_STEPS[1].name).toBe('Add Files');
    expect(WORKFLOW_STEPS[2].name).toBe('Arrange Pages');
    expect(WORKFLOW_STEPS[3].name).toBe('Submission Details');
    expect(WORKFLOW_STEPS[4].name).toBe('Document Checks');
    expect(WORKFLOW_STEPS[5].name).toBe('Preview & Download');

    WORKFLOW_STEPS.forEach((step, index) => {
      expect(step.id).toBe(index + 1);
      expect(step.description.length).toBeGreaterThan(10);
    });
  });

  it('verifies step progression validation logic boundaries', () => {
    // Step 1: Document type selection validation
    const validateStep1 = (selectedType) => {
      if (!selectedType) return 'Please select a document type before continuing.';
      return null;
    };

    expect(validateStep1('')).toBe('Please select a document type before continuing.');
    expect(validateStep1('assignment')).toBeNull();
    expect(validateStep1('lab-record')).toBeNull();

    // Step 2: Added files validation
    const validateStep2 = (fileList) => {
      if (!Array.isArray(fileList) || fileList.length === 0) {
        return 'Please add at least one document or image file before continuing.';
      }
      return null;
    };

    expect(validateStep2([])).toBe('Please add at least one document or image file before continuing.');
    expect(validateStep2(['file1.pdf'])).toBeNull();
  });

  it('validates session dirty condition for discard confirmation', () => {
    const isDirty = (selectedType, fileCount, currentStep) => {
      return Boolean(selectedType || fileCount > 0 || currentStep > 1);
    };

    // Clean initial state: not dirty
    expect(isDirty('', 0, 1)).toBe(false);

    // Dirty if document type selected
    expect(isDirty('assignment', 0, 1)).toBe(true);

    // Dirty if file added
    expect(isDirty('', 1, 1)).toBe(true);

    // Dirty if progressed beyond step 1
    expect(isDirty('', 0, 2)).toBe(true);
  });
});
