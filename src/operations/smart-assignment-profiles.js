/**
 * @fileoverview Pure browser-side storage and management of Smart Assignment submission profiles.
 *
 * CRITICAL PRIVACY & SECURITY INVARIANTS:
 * - Stores user PREFERENCES ONLY.
 * - NEVER persists files, Blobs, ArrayBuffers, canvas data, document text, uploaded filenames, or credentials.
 * - Validates schema version (CURRENT_SCHEMA_VERSION = 1) and all fields upon retrieval.
 * - Handles corrupt JSON, storage quota exceptions, disabled storage, and security errors gracefully.
 * - Falls back to in-memory non-persistent storage if localStorage is unavailable without crashing.
 * - Explicitly marks profiles as user-defined, NOT college-verified.
 */

export const PROFILE_STORAGE_KEY = 'parisarlekhan_submission_profiles_v1';
export const CURRENT_SCHEMA_VERSION = 1;

export const SUPPORTED_PAGE_SIZES = Object.freeze(['A4', 'Letter']);

export const DEFAULT_PROFILE = Object.freeze({
  id: 'default',
  name: 'Standard Assignment (A4)',
  documentType: 'assignment',
  pageSize: 'A4',
  maxOutputSizeMB: null, // null means no limit specified
  filenameTemplate: '{subject}_{rollNumber}_{documentType}',
  checklist: [
    'Confirm all answer sheets are in sequential order',
    'Verify student name and roll number are legible',
    'Check document size complies with portal requirements',
  ],
  isUserDefined: false, // built-in template
  schemaVersion: CURRENT_SCHEMA_VERSION,
  createdAt: 0,
  updatedAt: 0,
});

/**
 * In-memory fallback repository used when browser storage is unavailable or disabled.
 */
let inMemoryProfiles = null;

/**
 * Checks if localStorage is functional and available in current browser environment.
 * @returns {boolean}
 */
export function isStorageAvailable() {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return false;
  }
  try {
    const testKey = '__parisar_storage_probe__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Sanitizes and validates an arbitrary profile object against Schema V1.
 * Returns null if the profile data is invalid or unrecoverable.
 *
 * @param {any} raw
 * @returns {Object|null}
 */
export function validateAndNormalizeProfile(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  // Schema version handling / migrations
  const schemaVersion = Number(raw.schemaVersion) || 1;
  if (schemaVersion > CURRENT_SCHEMA_VERSION) {
    // Newer unsupported schema version
    return null;
  }

  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : `profile_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : 'Untitled Profile';
  
  const validDocTypes = ['assignment', 'lab-record', 'project-report', 'other'];
  const documentType = validDocTypes.includes(raw.documentType) ? raw.documentType : 'assignment';

  const pageSize = SUPPORTED_PAGE_SIZES.includes(raw.pageSize) ? raw.pageSize : 'A4';

  let maxOutputSizeMB = null;
  if (raw.maxOutputSizeMB !== null && raw.maxOutputSizeMB !== undefined) {
    const parsedMb = Number(raw.maxOutputSizeMB);
    if (!isNaN(parsedMb) && parsedMb > 0 && parsedMb <= 200) {
      maxOutputSizeMB = Math.round(parsedMb * 10) / 10;
    }
  }

  const filenameTemplate =
    typeof raw.filenameTemplate === 'string' && raw.filenameTemplate.trim()
      ? raw.filenameTemplate.trim().slice(0, 100)
      : '{subject}_{rollNumber}_{documentType}';

  let checklist = [];
  if (Array.isArray(raw.checklist)) {
    checklist = raw.checklist
      .filter((item) => typeof item === 'string' && item.trim())
      .map((item) => item.trim().slice(0, 150))
      .slice(0, 15);
  }

  return {
    id,
    name,
    documentType,
    pageSize,
    maxOutputSizeMB,
    filenameTemplate,
    checklist,
    isUserDefined: true, // Persisted profiles created by user are always marked user-defined
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
}

/**
 * Loads all submission profiles from storage.
 * If storage is corrupted or unavailable, recovers gracefully without throwing.
 *
 * @returns {{ profiles: Object[], isPersistent: boolean, error?: string }}
 */
export function loadSubmissionProfiles() {
  if (!isStorageAvailable()) {
    if (!inMemoryProfiles) {
      inMemoryProfiles = [{ ...DEFAULT_PROFILE }];
    }
    return {
      profiles: inMemoryProfiles,
      isPersistent: false,
      error: 'Browser local storage is unavailable. Profiles are saved for this session only.',
    };
  }

  try {
    const rawData = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!rawData) {
      return {
        profiles: [{ ...DEFAULT_PROFILE }],
        isPersistent: true,
      };
    }

    const parsed = JSON.parse(rawData);
    if (!Array.isArray(parsed)) {
      // Corrupt format, recover with default
      return {
        profiles: [{ ...DEFAULT_PROFILE }],
        isPersistent: true,
        error: 'Saved profile data was corrupted and has been reset to defaults.',
      };
    }

    const validated = parsed
      .map(validateAndNormalizeProfile)
      .filter(Boolean);

    // Ensure at least default profile exists if list is empty
    if (validated.length === 0) {
      return {
        profiles: [{ ...DEFAULT_PROFILE }],
        isPersistent: true,
      };
    }

    return {
      profiles: validated,
      isPersistent: true,
    };
  } catch (err) {
    return {
      profiles: [{ ...DEFAULT_PROFILE }],
      isPersistent: true,
      error: `Failed to load profiles (${err?.message || 'storage read error'}). Standard defaults used.`,
    };
  }
}

/**
 * Saves a list of profiles to storage.
 *
 * @param {Object[]} profiles
 * @returns {{ success: boolean, error?: string, isPersistent: boolean }}
 */
export function saveSubmissionProfiles(profiles) {
  if (!Array.isArray(profiles)) {
    return { success: false, error: 'Invalid profile collection.', isPersistent: false };
  }

  // Sanitize and validate every item before saving
  const validToSave = profiles
    .map(validateAndNormalizeProfile)
    .filter(Boolean);

  if (!isStorageAvailable()) {
    inMemoryProfiles = validToSave;
    return {
      success: true,
      isPersistent: false,
      error: 'Storage unavailable; profile changes saved in memory for this session only.',
    };
  }

  try {
    const payload = JSON.stringify(validToSave);
    window.localStorage.setItem(PROFILE_STORAGE_KEY, payload);
    return { success: true, isPersistent: true };
  } catch (err) {
    // QuotaExceededError or security exception
    inMemoryProfiles = validToSave;
    return {
      success: false,
      isPersistent: false,
      error: `Could not save profile to device (${err?.message || 'Storage quota exceeded'}). Kept in session memory.`,
    };
  }
}

/**
 * Clears all user-defined profiles and resets storage to default state.
 *
 * @returns {boolean}
 */
export function clearAllProfiles() {
  inMemoryProfiles = [{ ...DEFAULT_PROFILE }];
  if (isStorageAvailable()) {
    try {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
      return true;
    } catch {
      return false;
    }
  }
  return true;
}

/**
 * Creates or updates an individual profile.
 *
 * @param {Object} profileData
 * @returns {{ profiles: Object[], savedProfile: Object, error?: string }}
 */
export function upsertProfile(profileData) {
  const { profiles } = loadSubmissionProfiles();
  const normalized = validateAndNormalizeProfile(profileData);
  if (!normalized) {
    return { profiles, savedProfile: null, error: 'Invalid profile data provided.' };
  }

  const existingIndex = profiles.findIndex((p) => p.id === normalized.id);
  let nextProfiles;
  if (existingIndex >= 0) {
    nextProfiles = [...profiles];
    nextProfiles[existingIndex] = {
      ...normalized,
      createdAt: profiles[existingIndex].createdAt || normalized.createdAt,
      updatedAt: Date.now(),
    };
  } else {
    nextProfiles = [...profiles, normalized];
  }

  const saveResult = saveSubmissionProfiles(nextProfiles);
  return {
    profiles: nextProfiles,
    savedProfile: normalized,
    error: saveResult.error,
  };
}

/**
 * Deletes a profile by ID. Built-in default cannot be deleted, but will be reset.
 *
 * @param {string} profileId
 * @returns {{ profiles: Object[], error?: string }}
 */
export function deleteProfile(profileId) {
  const { profiles } = loadSubmissionProfiles();
  if (profileId === 'default') {
    return { profiles, error: 'The standard default profile cannot be deleted.' };
  }

  const filtered = profiles.filter((p) => p.id !== profileId);
  const nextProfiles = filtered.length > 0 ? filtered : [{ ...DEFAULT_PROFILE }];
  const saveResult = saveSubmissionProfiles(nextProfiles);

  return {
    profiles: nextProfiles,
    error: saveResult.error,
  };
}

/**
 * Duplicates an existing profile with a new name and unique ID.
 *
 * @param {string} profileId
 * @returns {{ profiles: Object[], duplicatedProfile: Object | null, error?: string }}
 */
export function duplicateProfile(profileId) {
  const { profiles } = loadSubmissionProfiles();
  const target = profiles.find((p) => p.id === profileId) || DEFAULT_PROFILE;

  const newId = `profile_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const duplicated = {
    ...target,
    id: newId,
    name: `${target.name} (Copy)`.slice(0, 80),
    isUserDefined: true,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const nextProfiles = [...profiles, duplicated];
  const saveResult = saveSubmissionProfiles(nextProfiles);

  return {
    profiles: nextProfiles,
    duplicatedProfile: duplicated,
    error: saveResult.error,
  };
}

// ============================================================================
// FILENAME TEMPLATE RESOLUTION & SANITIZATION ENGINE
// ============================================================================

/**
 * Supported documented placeholder tokens:
 * - {subject}: e.g. "Physics", "DataStructures"
 * - {rollNumber}: e.g. "21CS049"
 * - {documentType}: e.g. "Assignment", "LabRecord"
 * - {date}: YYYY-MM-DD format (local date)
 * - {studentName}: e.g. "AdityaKumar"
 */
export const ALLOWED_TEMPLATE_VARIABLES = Object.freeze([
  '{subject}',
  '{rollNumber}',
  '{documentType}',
  '{date}',
  '{studentName}',
]);

/**
 * Strips dangerous, control, and filesystem-reserved characters.
 * Windows & POSIX illegal characters: < > : " / \ | ? * and null bytes.
 *
 * @param {string} input
 * @returns {string}
 */
export function sanitizeFilenameComponent(input) {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, '') // remove illegal characters
    .replace(/\s+/g, '_') // normalize whitespace to underscores
    .replace(/[._]{2,}/g, '_') // collapse repeated dots/underscores
    .trim();
}

/**
 * Resolves a filename template with student inputs and guarantees safe download naming.
 *
 * @param {string} template - e.g. "{subject}_{rollNumber}_{documentType}"
 * @param {Object} values - Placeholders provided by student
 * @param {string} [values.subject]
 * @param {string} [values.rollNumber]
 * @param {string} [values.documentType]
 * @param {string} [values.studentName]
 * @param {string} [values.date]
 * @returns {{ filename: string, isFallback: boolean }}
 */
export function resolveFilenameTemplate(template, values = {}) {
  const safeDocTypeMap = {
    assignment: 'Assignment',
    'lab-record': 'LabRecord',
    'project-report': 'ProjectReport',
    other: 'Submission',
  };

  const now = new Date();
  const defaultDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  const resolvedValues = {
    '{subject}': sanitizeFilenameComponent(values.subject || ''),
    '{rollNumber}': sanitizeFilenameComponent(values.rollNumber || ''),
    '{documentType}': sanitizeFilenameComponent(
      safeDocTypeMap[values.documentType] || values.documentType || 'Assignment'
    ),
    '{studentName}': sanitizeFilenameComponent(values.studentName || ''),
    '{date}': sanitizeFilenameComponent(values.date || defaultDate),
  };

  let workingName = typeof template === 'string' && template.trim() ? template.trim() : '{documentType}_{date}';

  // Replace only allowed placeholder variables
  for (const [placeholder, val] of Object.entries(resolvedValues)) {
    workingName = workingName.split(placeholder).join(val || '');
  }

  // Strip anything remaining that looks like an unknown template tag or leftover curly braces
  workingName = workingName.replace(/\{[^}]+\}/g, '');

  // Sanitize full filename string
  let sanitized = sanitizeFilenameComponent(workingName)
    .replace(/^[-_.]+/, '') // remove leading dots/dashes
    .replace(/[-_.]+$/, ''); // remove trailing dots/dashes

  // Fallback if the user input or template resulted in an empty string
  let isFallback = false;
  if (!sanitized) {
    sanitized = `ParisarLekhan_Submission_${defaultDate}`;
    isFallback = true;
  }

  // Ensure .pdf extension
  if (!sanitized.toLowerCase().endsWith('.pdf')) {
    sanitized = `${sanitized}.pdf`;
  }

  return {
    filename: sanitized,
    isFallback,
  };
}
