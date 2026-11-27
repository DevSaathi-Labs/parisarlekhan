'use client';

import { useState, useEffect } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import { Button } from '@/components/common/button.jsx';
import {
  loadSubmissionProfiles,
  upsertProfile,
  deleteProfile,
  duplicateProfile,
  clearAllProfiles,
  DEFAULT_PROFILE,
  SUPPORTED_PAGE_SIZES,
  ALLOWED_TEMPLATE_VARIABLES,
} from '@/operations/smart-assignment-profiles.js';
import styles from './smart-assignment-profiles.module.css';

/**
 * Smart Assignment Submission Profile Manager.
 *
 * Allows students to load, create, duplicate, edit, and delete user-defined submission profiles.
 * Explicitly marks profiles as user-defined, not university/college-verified.
 */
export function SmartAssignmentProfiles({
  selectedProfileId,
  onSelectProfile,
  onProfilePreferencesApplied,
}) {
  const [profiles, setProfiles] = useState([DEFAULT_PROFILE]);
  const [storageStatus, setStorageStatus] = useState({ isPersistent: true, error: null });
  const [isEditing, setIsEditing] = useState(false);
  const [editFormData, setEditFormData] = useState(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  useEffect(() => {
    const { profiles: loaded, isPersistent, error } = loadSubmissionProfiles();
    setProfiles(loaded);
    setStorageStatus({ isPersistent, error });
  }, []);

  const activeProfile = profiles.find((p) => p.id === selectedProfileId) || profiles[0] || DEFAULT_PROFILE;

  const handleSelectChange = (e) => {
    const nextId = e.target.value;
    onSelectProfile(nextId);
    const chosen = profiles.find((p) => p.id === nextId);
    if (chosen && typeof onProfilePreferencesApplied === 'function') {
      onProfilePreferencesApplied(chosen);
    }
  };

  const handleOpenCreate = () => {
    setEditFormData({
      id: `profile_${Date.now()}`,
      name: 'New Custom Profile',
      documentType: activeProfile.documentType || 'assignment',
      pageSize: activeProfile.pageSize || 'A4',
      maxOutputSizeMB: activeProfile.maxOutputSizeMB || '',
      filenameTemplate: activeProfile.filenameTemplate || '{subject}_{rollNumber}_{documentType}',
      checklist: [...(activeProfile.checklist || [])],
    });
    setIsEditing(true);
  };

  const handleOpenEdit = () => {
    setEditFormData({
      id: activeProfile.id,
      name: activeProfile.name,
      documentType: activeProfile.documentType,
      pageSize: activeProfile.pageSize,
      maxOutputSizeMB: activeProfile.maxOutputSizeMB !== null ? activeProfile.maxOutputSizeMB : '',
      filenameTemplate: activeProfile.filenameTemplate,
      checklist: [...(activeProfile.checklist || [])],
    });
    setIsEditing(true);
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!editFormData.name.trim()) return;

    const payload = {
      ...editFormData,
      maxOutputSizeMB: editFormData.maxOutputSizeMB ? Number(editFormData.maxOutputSizeMB) : null,
    };

    const { profiles: updated, savedProfile } = upsertProfile(payload);
    setProfiles(updated);
    setIsEditing(false);
    if (savedProfile) {
      onSelectProfile(savedProfile.id);
      if (typeof onProfilePreferencesApplied === 'function') {
        onProfilePreferencesApplied(savedProfile);
      }
    }
  };

  const handleDuplicate = () => {
    const { profiles: updated, duplicatedProfile } = duplicateProfile(activeProfile.id);
    setProfiles(updated);
    if (duplicatedProfile) {
      onSelectProfile(duplicatedProfile.id);
      if (typeof onProfilePreferencesApplied === 'function') {
        onProfilePreferencesApplied(duplicatedProfile);
      }
    }
  };

  const handleDelete = () => {
    if (activeProfile.id === 'default') return;
    const { profiles: updated } = deleteProfile(activeProfile.id);
    setProfiles(updated);
    const fallback = updated[0] || DEFAULT_PROFILE;
    onSelectProfile(fallback.id);
    if (typeof onProfilePreferencesApplied === 'function') {
      onProfilePreferencesApplied(fallback);
    }
  };

  const handleClearAll = () => {
    clearAllProfiles();
    setProfiles([DEFAULT_PROFILE]);
    onSelectProfile('default');
    setShowClearConfirm(false);
    if (typeof onProfilePreferencesApplied === 'function') {
      onProfilePreferencesApplied(DEFAULT_PROFILE);
    }
  };

  return (
    <div className={styles.profileManagerWrapper}>
      <div className={styles.profileManagerHeader}>
        <div className={styles.profileHeaderTitleGroup}>
          <div className={styles.profileManagerTitle}>
            <span>Submission Profile</span>
            <span className={styles.userDefinedBadge}>User-Defined Preference</span>
          </div>
          <span className={styles.profileManagerDesc}>
            Load, customize, or reuse preferred page sizes, filename rules, and submission checklists.
          </span>
        </div>
      </div>

      {!storageStatus.isPersistent && storageStatus.error && (
        <div className={styles.storageWarning} role="status">
          <Icon name="alert-circle" size={16} />
          <span>{storageStatus.error}</span>
        </div>
      )}

      <div className={styles.profileSelectorBar}>
        <select
          className={styles.profileSelect}
          value={activeProfile.id}
          onChange={handleSelectChange}
          aria-label="Select submission profile"
        >
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} {p.id === 'default' ? '(Built-in Default)' : '(Custom)'}
            </option>
          ))}
        </select>

        <div className={styles.profileActionButtons}>
          <button
            type="button"
            className={styles.actionBtn}
            onClick={handleOpenCreate}
            title="Create a new custom profile"
          >
            <Icon name="check" size={14} />
            <span>New</span>
          </button>

          <button
            type="button"
            className={styles.actionBtn}
            onClick={handleOpenEdit}
            title="Edit current profile settings"
          >
            <span>Edit</span>
          </button>

          <button
            type="button"
            className={styles.actionBtn}
            onClick={handleDuplicate}
            title="Duplicate current profile as a starting template"
          >
            <span>Copy</span>
          </button>

          {activeProfile.id !== 'default' && (
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.dangerActionBtn}`}
              onClick={handleDelete}
              title="Delete this profile"
            >
              <span>Delete</span>
            </button>
          )}

          <button
            type="button"
            className={`${styles.actionBtn} ${styles.dangerActionBtn}`}
            onClick={() => setShowClearConfirm(true)}
            title="Remove all saved profiles from this device"
          >
            <span>Clear All</span>
          </button>
        </div>
      </div>

      {/* Profile Edit / Create Modal */}
      {isEditing && editFormData && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-labelledby="modal-profile-title">
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h3 id="modal-profile-title" className={styles.modalTitle}>
                {editFormData.id === activeProfile.id && activeProfile.id !== 'default'
                  ? 'Edit Profile Preferences'
                  : 'Create Submission Profile'}
              </h3>
              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setIsEditing(false)}
                aria-label="Close dialog"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveProfile}>
              <div className={styles.modalBody}>
                <div className={styles.formGroup}>
                  <label htmlFor="prof-name" className={styles.label}>
                    Profile Name *
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    required
                    maxLength={80}
                    className={styles.input}
                    value={editFormData.name}
                    onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                  />
                  <span className={styles.fieldHint}>
                    Example: &quot;CS201 Lab Record (A4)&quot; or &quot;Semester Final Exam&quot;
                  </span>
                </div>

                <div className={styles.formGroup}>
                  <label htmlFor="prof-doctype" className={styles.label}>
                    Target Document Type
                  </label>
                  <select
                    id="prof-doctype"
                    className={styles.select}
                    value={editFormData.documentType}
                    onChange={(e) => setEditFormData({ ...editFormData, documentType: e.target.value })}
                  >
                    <option value="assignment">Assignment</option>
                    <option value="lab-record">Lab Record</option>
                    <option value="project-report">Project Report</option>
                    <option value="other">Other Submission</option>
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label htmlFor="prof-pagesize" className={styles.label}>
                    Target Page Size
                  </label>
                  <select
                    id="prof-pagesize"
                    className={styles.select}
                    value={editFormData.pageSize}
                    onChange={(e) => setEditFormData({ ...editFormData, pageSize: e.target.value })}
                  >
                    {SUPPORTED_PAGE_SIZES.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>
                  <span className={styles.fieldHint}>
                    Only page dimensions natively supported by the PDF export engine.
                  </span>
                </div>

                <div className={styles.formGroup}>
                  <label htmlFor="prof-maxmb" className={styles.label}>
                    Optional Portal Size Ceiling (MB)
                  </label>
                  <input
                    id="prof-maxmb"
                    type="number"
                    step="0.1"
                    min="0.5"
                    max="100"
                    placeholder="e.g. 10"
                    className={styles.input}
                    value={editFormData.maxOutputSizeMB}
                    onChange={(e) => setEditFormData({ ...editFormData, maxOutputSizeMB: e.target.value })}
                  />
                  <span className={styles.fieldHint}>
                    Used during pre-flight checks to warn if the compiled PDF exceeds university portal limits.
                  </span>
                </div>

                <div className={styles.formGroup}>
                  <label htmlFor="prof-template" className={styles.label}>
                    Filename Pattern Template
                  </label>
                  <input
                    id="prof-template"
                    type="text"
                    maxLength={100}
                    className={styles.input}
                    value={editFormData.filenameTemplate}
                    onChange={(e) => setEditFormData({ ...editFormData, filenameTemplate: e.target.value })}
                  />
                  <span className={styles.fieldHint}>
                    Supported tags: {ALLOWED_TEMPLATE_VARIABLES.join(', ')}
                  </span>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>Personal Submission Checklist</label>
                  <div className={styles.checklistBuilder}>
                    {editFormData.checklist.map((item, index) => (
                      <div key={index} className={styles.checklistRow}>
                        <input
                          type="text"
                          className={styles.input}
                          value={item}
                          maxLength={150}
                          onChange={(e) => {
                            const next = [...editFormData.checklist];
                            next[index] = e.target.value;
                            setEditFormData({ ...editFormData, checklist: next });
                          }}
                        />
                        <button
                          type="button"
                          className={styles.removeRowBtn}
                          onClick={() => {
                            const next = editFormData.checklist.filter((_, i) => i !== index);
                            setEditFormData({ ...editFormData, checklist: next });
                          }}
                          aria-label={`Remove checklist item ${index + 1}`}
                        >
                          &times;
                        </button>
                      </div>
                    ))}
                    {editFormData.checklist.length < 10 && (
                      <button
                        type="button"
                        className={styles.addChecklistBtn}
                        onClick={() =>
                          setEditFormData({
                            ...editFormData,
                            checklist: [...editFormData.checklist, 'Verify submission requirements'],
                          })
                        }
                      >
                        + Add Checklist Item
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <Button variant="outline" size="sm" onClick={() => setIsEditing(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit">
                  Save Profile
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clear All Confirmation Modal */}
      {showClearConfirm && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-labelledby="modal-clear-title">
          <div className={styles.modalContent} style={{ maxWidth: 460 }}>
            <div className={styles.modalHeader}>
              <h3 id="modal-clear-title" className={styles.modalTitle}>
                Clear All Saved Profiles?
              </h3>
              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setShowClearConfirm(false)}
                aria-label="Close dialog"
              >
                &times;
              </button>
            </div>
            <div className={styles.modalBody}>
              <p style={{ color: '#cbd5e1', fontSize: '0.9rem', lineHeight: 1.5, margin: 0 }}>
                This will delete all custom submission profiles stored on this device and restore standard defaults.
                Your documents are never affected.
              </p>
            </div>
            <div className={styles.modalFooter}>
              <Button variant="outline" size="sm" onClick={() => setShowClearConfirm(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleClearAll} style={{ background: '#dc2626' }}>
                Yes, Clear All
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
