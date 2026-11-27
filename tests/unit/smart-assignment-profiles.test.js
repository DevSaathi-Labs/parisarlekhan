import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  PROFILE_STORAGE_KEY,
  CURRENT_SCHEMA_VERSION,
  DEFAULT_PROFILE,
  loadSubmissionProfiles,
  saveSubmissionProfiles,
  upsertProfile,
  deleteProfile,
  duplicateProfile,
  clearAllProfiles,
  validateAndNormalizeProfile,
  sanitizeFilenameComponent,
  resolveFilenameTemplate,
} from '@/operations/smart-assignment-profiles.js';

describe('Smart Assignment Submission Profiles & Filename Safety Engine', () => {
  let mockStorage = {};

  beforeEach(() => {
    mockStorage = {};

    // Provide browser-like window.localStorage mock for the node test runner
    const localStorageMock = {
      getItem: (key) => (Object.prototype.hasOwnProperty.call(mockStorage, key) ? mockStorage[key] : null),
      setItem: (key, val) => {
        mockStorage[key] = String(val);
      },
      removeItem: (key) => {
        delete mockStorage[key];
      },
      clear: () => {
        mockStorage = {};
      },
    };

    globalThis.window = {
      localStorage: localStorageMock,
    };

    clearAllProfiles();
  });

  afterEach(() => {
    delete globalThis.window;
  });

  describe('Storage CRUD, Normalization & Default Behavior', () => {
    it('returns default standard profile when storage is empty', () => {
      const { profiles, isPersistent, error } = loadSubmissionProfiles();
      expect(profiles).toHaveLength(1);
      expect(profiles[0].id).toBe('default');
      expect(profiles[0].name).toBe('Standard Assignment (A4)');
      expect(profiles[0].pageSize).toBe('A4');
      expect(isPersistent).toBe(true);
      expect(error).toBeUndefined();
    });

    it('creates and persists a new valid user-defined profile', () => {
      const newProf = {
        name: 'Physics Lab Report',
        documentType: 'lab-record',
        pageSize: 'Letter',
        maxOutputSizeMB: 15.5,
        filenameTemplate: '{subject}_{rollNumber}_Lab',
        checklist: ['Attach circuit diagrams', 'Verify signature'],
      };

      const result = upsertProfile(newProf);
      expect(result.error).toBeUndefined();
      expect(result.savedProfile).not.toBeNull();
      expect(result.savedProfile.name).toBe('Physics Lab Report');
      expect(result.savedProfile.pageSize).toBe('Letter');
      expect(result.savedProfile.maxOutputSizeMB).toBe(15.5);
      expect(result.savedProfile.isUserDefined).toBe(true);
      expect(result.savedProfile.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);

      // Verify persistence in localStorage
      const { profiles } = loadSubmissionProfiles();
      expect(profiles.some((p) => p.name === 'Physics Lab Report')).toBe(true);
    });

    it('edits an existing profile and updates updatedAt timestamp', () => {
      const { savedProfile } = upsertProfile({
        name: 'Initial Profile',
        documentType: 'assignment',
        pageSize: 'A4',
      });

      const updatedResult = upsertProfile({
        ...savedProfile,
        name: 'Renamed Profile',
        pageSize: 'Letter',
      });

      expect(updatedResult.savedProfile.name).toBe('Renamed Profile');
      expect(updatedResult.savedProfile.pageSize).toBe('Letter');
      expect(updatedResult.savedProfile.id).toBe(savedProfile.id);

      const { profiles } = loadSubmissionProfiles();
      const loaded = profiles.find((p) => p.id === savedProfile.id);
      expect(loaded.name).toBe('Renamed Profile');
      expect(loaded.pageSize).toBe('Letter');
    });

    it('duplicates an existing profile with a unique ID and (Copy) label', () => {
      const { savedProfile } = upsertProfile({
        name: 'Chemistry Homework',
        documentType: 'assignment',
        pageSize: 'A4',
      });

      const { duplicatedProfile } = duplicateProfile(savedProfile.id);
      expect(duplicatedProfile).not.toBeNull();
      expect(duplicatedProfile.id).not.toBe(savedProfile.id);
      expect(duplicatedProfile.name).toBe('Chemistry Homework (Copy)');
      expect(duplicatedProfile.pageSize).toBe('A4');
      expect(duplicatedProfile.isUserDefined).toBe(true);

      const { profiles } = loadSubmissionProfiles();
      expect(profiles.length).toBeGreaterThanOrEqual(3); // default + original + duplicate
    });

    it('deletes a custom profile and preserves default fallback', () => {
      const { savedProfile } = upsertProfile({
        name: 'Temporary Profile',
        documentType: 'other',
        pageSize: 'A4',
      });

      const { profiles: afterCreate } = loadSubmissionProfiles();
      expect(afterCreate.some((p) => p.id === savedProfile.id)).toBe(true);

      const { profiles: afterDelete } = deleteProfile(savedProfile.id);
      expect(afterDelete.some((p) => p.id === savedProfile.id)).toBe(false);

      // Attempting to delete default profile is prevented
      const { error } = deleteProfile('default');
      expect(error).toContain('cannot be deleted');
    });

    it('clears all custom profiles and resets to default when requested', () => {
      upsertProfile({ name: 'Custom 1', pageSize: 'A4' });
      upsertProfile({ name: 'Custom 2', pageSize: 'Letter' });

      expect(loadSubmissionProfiles().profiles.length).toBe(3);

      clearAllProfiles();

      const { profiles } = loadSubmissionProfiles();
      expect(profiles).toHaveLength(1);
      expect(profiles[0].id).toBe('default');
    });
  });

  describe('Storage Resilience & Security Handling', () => {
    it('handles corrupted or non-array JSON in localStorage gracefully without crashing', () => {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, '{ invalid json garbage');

      const { profiles, error } = loadSubmissionProfiles();
      expect(profiles).toHaveLength(1);
      expect(profiles[0].id).toBe('default');
      expect(error).toBeDefined();

      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify({ notAnArray: true }));
      const nonArrayResult = loadSubmissionProfiles();
      expect(nonArrayResult.profiles).toHaveLength(1);
      expect(nonArrayResult.profiles[0].id).toBe('default');
      expect(nonArrayResult.error).toContain('corrupted');
    });

    it('handles older and newer schema versions appropriately', () => {
      // Schema version 1 (current)
      const validV1 = validateAndNormalizeProfile({
        name: 'Valid V1',
        schemaVersion: 1,
      });
      expect(validV1).not.toBeNull();

      // Older legacy format without schemaVersion field gets upgraded to V1
      const legacy = validateAndNormalizeProfile({
        name: 'Legacy Profile',
      });
      expect(legacy.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);

      // Future unsupported schema version is safely ignored
      const futureVersion = validateAndNormalizeProfile({
        name: 'Future Profile',
        schemaVersion: 999,
      });
      expect(futureVersion).toBeNull();
    });

    it('handles storage quota exceptions gracefully and preserves session in memory', () => {
      vi.spyOn(window.localStorage, 'setItem').mockImplementation((key, val) => {
        // Allow the storage probe to pass so isStorageAvailable() returns true,
        // but simulate quota exceeded when actually persisting the profile payload
        if (key === '__parisar_storage_probe__') {
          return;
        }
        const quotaError = new Error('QuotaExceededError');
        quotaError.name = 'QuotaExceededError';
        throw quotaError;
      });

      const result = saveSubmissionProfiles([
        { name: 'Memory Profile', documentType: 'assignment', pageSize: 'A4' },
      ]);

      expect(result.success).toBe(false);
      expect(result.isPersistent).toBe(false);
      expect(result.error).toContain('QuotaExceededError');

      vi.restoreAllMocks();
    });

    it('strictly guarantees that document bytes, files, and uploaded filenames are NEVER stored', () => {
      // Create a profile with attempt to inject file or document data
      const rogueProfile = {
        name: 'Test Profile',
        documentType: 'assignment',
        pageSize: 'A4',
        // Attempted leakage:
        sourceFile: new File(['fake'], 'homework.pdf', { type: 'application/pdf' }),
        rawBuffer: new Uint8Array([1, 2, 3]),
        uploadedFilenames: ['private_exam_key.pdf'],
        documentText: 'Confidential assignment answer',
      };

      const normalized = validateAndNormalizeProfile(rogueProfile);
      expect(normalized.sourceFile).toBeUndefined();
      expect(normalized.rawBuffer).toBeUndefined();
      expect(normalized.uploadedFilenames).toBeUndefined();
      expect(normalized.documentText).toBeUndefined();

      // Ensure keys in saved JSON are strictly allowed preference fields only
      upsertProfile(rogueProfile);
      const rawStored = window.localStorage.getItem(PROFILE_STORAGE_KEY);
      expect(rawStored).not.toContain('private_exam_key');
      expect(rawStored).not.toContain('Confidential');
      expect(rawStored).not.toContain('fake');
    });

    it('gracefully supports environments where localStorage is completely undefined', () => {
      delete globalThis.window; // Simulate pure server-side or storage-disabled environment

      const { profiles, isPersistent } = loadSubmissionProfiles();
      expect(profiles).toHaveLength(1);
      expect(isPersistent).toBe(false);

      const saveRes = saveSubmissionProfiles([{ name: 'In-Memory Only', pageSize: 'A4' }]);
      expect(saveRes.success).toBe(true);
      expect(saveRes.isPersistent).toBe(false);
    });
  });

  describe('Filename Template Engine & Sanitization', () => {
    it('resolves valid placeholders correctly into a clean filename', () => {
      const template = '{subject}_{rollNumber}_{documentType}';
      const values = {
        subject: 'Physics',
        rollNumber: '21CS049',
        documentType: 'assignment',
      };

      const { filename, isFallback } = resolveFilenameTemplate(template, values);
      expect(filename).toBe('Physics_21CS049_Assignment.pdf');
      expect(isFallback).toBe(false);
    });

    it('sanitizes illegal Windows and POSIX filesystem characters', () => {
      const template = '{subject}';
      const values = {
        subject: 'Math: 101 / Advanced * (Final)? <Draft> | Test "Sheet"',
      };

      const { filename } = resolveFilenameTemplate(template, values);
      // Colons, slashes, asterisks, question marks, angle brackets, pipes, and quotes stripped
      expect(filename).not.toMatch(/[<>:"/\\|?*]/);
      expect(filename.endsWith('.pdf')).toBe(true);
    });

    it('strips unknown, malicious, or arbitrary template tags', () => {
      const template = '{subject}_{maliciousTag}_{systemVariable}';
      const values = { subject: 'Bio' };

      const { filename } = resolveFilenameTemplate(template, values);
      expect(filename).toBe('Bio.pdf');
    });

    it('provides safe fallback name if all placeholders are empty or stripped', () => {
      const template = '{subject}_{rollNumber}';
      const values = { subject: '???///', rollNumber: '' };

      const { filename, isFallback } = resolveFilenameTemplate(template, values);
      expect(isFallback).toBe(true);
      expect(filename).toMatch(/^ParisarLekhan_Submission_\d{4}-\d{2}-\d{2}\.pdf$/);
    });

    it('always guarantees a .pdf extension', () => {
      const res1 = resolveFilenameTemplate('my_assignment.PDF', {});
      expect(res1.filename.toLowerCase()).toBe('my_assignment.pdf');

      const res2 = resolveFilenameTemplate('homework', {});
      expect(res2.filename).toBe('homework.pdf');
    });
  });
});
