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
 * Smart Assignment Saved Profile Selector & Consolidated Management Modal.
 * Keeps Step 1 clean with a single selector + "Manage profiles" button, while supporting
 * create, edit, duplicate, confirmed delete, and confirmed reset-all inside a dialog.
 */
export function SmartAssignmentProfiles({
  selectedProfileId,
  onSelectProfile,
  onProfilePreferencesApplied,
  disabled = false,
}) {
  const [profiles, setProfiles] = useState([DEFAULT_PROFILE]);
  const [storageStatus, setStorageStatus] = useState({ isPersistent: true, error: null });
  const [isManageOpen, setIsManageOpen] = useState(false);
  const [editFormData, setEditFormData] = useState(null);
  const [profileFormError, setProfileFormError] = useState('');
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  useEffect(() => {
    const { profiles: loaded, isPersistent, error } = loadSubmissionProfiles();
    setProfiles(loaded);
    setStorageStatus({ isPersistent, error });
  }, []);

  const activeProfile = profiles.find((p) => p.id === selectedProfileId) || profiles[0] || DEFAULT_PROFILE;

  const applyProfile = (profile) => {
    if (!profile) return;
    onSelectProfile(profile.id);
    if (typeof onProfilePreferencesApplied === 'function') {
      onProfilePreferencesApplied(profile);
    }
  };

  const handleSelectChange = (e) => {
    const nextId = e.target.value;
    const chosen = profiles.find((p) => p.id === nextId);
    if (chosen) applyProfile(chosen);
  };

  const handleOpenCreate = () => {
    setProfileFormError('');
    setConfirmDeleteTarget(null);
    setShowClearConfirm(false);
    setEditFormData({
      id: `profile_${Date.now()}`,
      name: '',
      documentType: activeProfile.documentType || 'assignment',
      pageSize: activeProfile.pageSize || 'A4',
      maxOutputSizeMB: activeProfile.maxOutputSizeMB !== null ? activeProfile.maxOutputSizeMB : '',
      filenameTemplate: activeProfile.filenameTemplate || '{subject}_{rollNumber}_{documentType}',
      checklist: [...(activeProfile.checklist || [])],
      isCreate: true,
    });
  };

  const handleOpenEdit = (profile) => {
    setProfileFormError('');
    setConfirmDeleteTarget(null);
    setShowClearConfirm(false);
    const isDefault = profile.id === 'default';
    setEditFormData({
      id: isDefault ? `profile_${Date.now()}` : profile.id,
      name: isDefault ? `${profile.name} Custom` : profile.name,
      documentType: profile.documentType || 'assignment',
      pageSize: profile.pageSize || 'A4',
      maxOutputSizeMB: profile.maxOutputSizeMB !== null ? profile.maxOutputSizeMB : '',
      filenameTemplate: profile.filenameTemplate || '{subject}_{rollNumber}_{documentType}',
      checklist: [...(profile.checklist || [])],
      isCreate: isDefault,
    });
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    const trimmedName = (editFormData?.name || '').trim();
    if (!trimmedName) {
      setProfileFormError('Please enter a profile name.');
      return;
    }

    const parsedMaxMb =
      editFormData.maxOutputSizeMB !== '' && editFormData.maxOutputSizeMB !== null
        ? Number(editFormData.maxOutputSizeMB)
        : null;

    if (parsedMaxMb !== null && (Number.isNaN(parsedMaxMb) || parsedMaxMb < 0.5 || parsedMaxMb > 100)) {
      setProfileFormError('Portal size limit must be between 0.5 MB and 100 MB (or leave blank).');
      return;
    }

    const payload = {
      id: editFormData.id,
      name: trimmedName,
      documentType: editFormData.documentType,
      pageSize: editFormData.pageSize,
      maxOutputSizeMB: parsedMaxMb,
      filenameTemplate: editFormData.filenameTemplate,
      checklist: editFormData.checklist,
    };

    const { profiles: updated, savedProfile } = upsertProfile(payload);
    setProfiles(updated);
    setEditFormData(null);
    setProfileFormError('');
    if (savedProfile) {
      applyProfile(savedProfile);
    }
  };

  const handleDuplicate = (profileId) => {
    const { profiles: updated, duplicatedProfile } = duplicateProfile(profileId);
    setProfiles(updated);
    if (duplicatedProfile) {
      applyProfile(duplicatedProfile);
    }
  };

  const handleConfirmDelete = () => {
    if (!confirmDeleteTarget || confirmDeleteTarget.id === 'default') return;
    const { profiles: updated } = deleteProfile(confirmDeleteTarget.id);
    setProfiles(updated);
    if (activeProfile.id === confirmDeleteTarget.id) {
      const fallback = updated[0] || DEFAULT_PROFILE;
      applyProfile(fallback);
    }
    setConfirmDeleteTarget(null);
  };

  const handleClearAll = () => {
    clearAllProfiles();
    setProfiles([DEFAULT_PROFILE]);
    applyProfile(DEFAULT_PROFILE);
    setShowClearConfirm(false);
    setConfirmDeleteTarget(null);
    setEditFormData(null);
  };

  const customProfilesCount = profiles.filter((p) => p.id !== 'default').length;

  return (
    <div className={styles.profileManagerWrapper}>
      <div className={styles.profileHeader}>
        <label htmlFor="saved-profile-select" className={styles.profileTitle}>
          Saved profile
        </label>
        <p className={styles.profileDesc}>
          Reuse your preferred page size and submission settings.
        </p>
      </div>

      {!storageStatus.isPersistent && storageStatus.error && (
        <div className={styles.storageWarning} role="status">
          <Icon name="alert-circle" size={16} aria-hidden="true" />
          <span>{storageStatus.error}</span>
        </div>
      )}

      <div className={styles.profileBar}>
        <select
          id="saved-profile-select"
          className={styles.profileSelect}
          value={activeProfile.id}
          onChange={handleSelectChange}
          disabled={disabled}
        >
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} {p.id === 'default' ? '(Default)' : '(Saved by you)'}
            </option>
          ))}
        </select>

        <Button
          type="button"
          variant="outline"
          size="md"
          disabled={disabled}
          onClick={() => {
            setEditFormData(null);
            setConfirmDeleteTarget(null);
            setShowClearConfirm(false);
            setIsManageOpen(true);
          }}
        >
          Manage profiles
        </Button>
      </div>

      {/* Manage Profiles Dialog */}
      {isManageOpen && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-labelledby="manage-profiles-title">
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <div>
                <h2 id="manage-profiles-title" className={styles.modalTitle}>
                  {editFormData
                    ? editFormData.isCreate
                      ? 'Create saved profile'
                      : 'Edit saved profile'
                    : 'Manage saved profiles'}
                </h2>
                {!editFormData && (
                  <p className={styles.modalSubtitle}>
                    Profiles are saved locally on this device as personal preferences.
                  </p>
                )}
              </div>
              <button
                type="button"
                className={styles.closeButton}
                onClick={() => {
                  setIsManageOpen(false);
                  setEditFormData(null);
                  setConfirmDeleteTarget(null);
                  setShowClearConfirm(false);
                }}
                aria-label="Close manage profiles dialog"
              >
                &times;
              </button>
            </div>

            {!editFormData ? (
              <>
                <div className={styles.modalBody}>
                  <div className={styles.manageTopActions}>
                    <Button type="button" variant="primary" size="sm" onClick={handleOpenCreate}>
                      + New profile
                    </Button>
                    {customProfilesCount > 0 && (
                      <button
                        type="button"
                        className={styles.clearLinkBtn}
                        onClick={() => {
                          setConfirmDeleteTarget(null);
                          setShowClearConfirm(true);
                        }}
                      >
                        Clear all saved profiles
                      </button>
                    )}
                  </div>

                  {/* Confirmation for deleting a single saved profile */}
                  {confirmDeleteTarget && (
                    <div className={styles.confirmBox} role="alertdialog" aria-label="Confirm delete profile">
                      <p className={styles.confirmText}>
                        Delete saved profile <strong>{confirmDeleteTarget.name}</strong>? This cannot be undone.
                      </p>
                      <div className={styles.confirmActions}>
                        <Button type="button" variant="outline" size="sm" onClick={() => setConfirmDeleteTarget(null)}>
                          Cancel
                        </Button>
                        <button type="button" className={styles.dangerSolidBtn} onClick={handleConfirmDelete}>
                          Delete profile
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Confirmation for clearing all custom profiles */}
                  {showClearConfirm && (
                    <div className={styles.confirmBox} role="alertdialog" aria-label="Confirm clear all profiles">
                      <p className={styles.confirmText}>
                        Remove all {customProfilesCount} custom saved{' '}
                        {customProfilesCount === 1 ? 'profile' : 'profiles'} and keep only the built-in default? Your
                        assignment files are not affected.
                      </p>
                      <div className={styles.confirmActions}>
                        <Button type="button" variant="outline" size="sm" onClick={() => setShowClearConfirm(false)}>
                          Cancel
                        </Button>
                        <button type="button" className={styles.dangerSolidBtn} onClick={handleClearAll}>
                          Yes, clear all
                        </button>
                      </div>
                    </div>
                  )}

                  <ul className={styles.profileList}>
                    {profiles.map((prof) => {
                      const isBuiltIn = prof.id === 'default';
                      const isActive = prof.id === activeProfile.id;

                      return (
                        <li
                          key={prof.id}
                          className={`${styles.profileRow} ${isActive ? styles.profileRowActive : ''}`}
                        >
                          <div className={styles.profileRowInfo}>
                            <div className={styles.profileRowTitleLine}>
                              <strong className={styles.profileRowName}>{prof.name}</strong>
                              <span className={isBuiltIn ? styles.kindTagDefault : styles.kindTagCustom}>
                                {isBuiltIn ? 'Built-in default' : 'Saved by you'}
                              </span>
                            </div>
                            <span className={styles.profileRowMeta}>
                              {prof.pageSize || 'A4'}
                              {prof.maxOutputSizeMB ? ` • Max ${prof.maxOutputSizeMB} MB` : ''} •{' '}
                              {prof.checklist?.length || 0} checklist{' '}
                              {prof.checklist?.length === 1 ? 'item' : 'items'}
                            </span>
                          </div>

                          <div className={styles.profileRowActions}>
                            {!isActive && (
                              <button
                                type="button"
                                className={styles.rowBtnPrimary}
                                onClick={() => applyProfile(prof)}
                              >
                                Use
                              </button>
                            )}
                            <button
                              type="button"
                              className={styles.rowBtn}
                              onClick={() => handleOpenEdit(prof)}
                            >
                              {isBuiltIn ? 'Customize copy' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              className={styles.rowBtn}
                              onClick={() => handleDuplicate(prof.id)}
                            >
                              Duplicate
                            </button>
                            {!isBuiltIn && (
                              <button
                                type="button"
                                className={styles.rowBtnDanger}
                                onClick={() => {
                                  setShowClearConfirm(false);
                                  setConfirmDeleteTarget(prof);
                                }}
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className={styles.modalFooter}>
                  <Button type="button" variant="outline" size="sm" onClick={() => setIsManageOpen(false)}>
                    Done
                  </Button>
                </div>
              </>
            ) : (
              <form onSubmit={handleSaveProfile} noValidate>
                <div className={styles.modalBody}>
                  {profileFormError && (
                    <div className={styles.formErrorBox} role="alert">
                      <Icon name="alert-circle" size={16} aria-hidden="true" />
                      <span>{profileFormError}</span>
                    </div>
                  )}

                  <div className={styles.formGroup}>
                    <label htmlFor="prof-name" className={styles.label}>
                      Profile name *
                    </label>
                    <input
                      id="prof-name"
                      type="text"
                      maxLength={80}
                      placeholder="e.g. CS201 Lab Record (A4)"
                      className={styles.input}
                      value={editFormData.name}
                      onChange={(e) => {
                        setProfileFormError('');
                        setEditFormData({ ...editFormData, name: e.target.value });
                      }}
                    />
                  </div>

                  <div className={styles.formRow}>
                    <div className={styles.formGroup}>
                      <label htmlFor="prof-doctype" className={styles.label}>
                        Document type
                      </label>
                      <select
                        id="prof-doctype"
                        className={styles.select}
                        value={editFormData.documentType}
                        onChange={(e) => setEditFormData({ ...editFormData, documentType: e.target.value })}
                      >
                        <option value="assignment">Assignment</option>
                        <option value="lab-record">Lab record</option>
                        <option value="project-report">Project report</option>
                        <option value="other">Other document</option>
                      </select>
                    </div>

                    <div className={styles.formGroup}>
                      <label htmlFor="prof-pagesize" className={styles.label}>
                        Page size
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
                    </div>
                  </div>

                  <div className={styles.formRow}>
                    <div className={styles.formGroup}>
                      <label htmlFor="prof-maxmb" className={styles.label}>
                        Max file size (MB, optional)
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
                    </div>

                    <div className={styles.formGroup}>
                      <label htmlFor="prof-template" className={styles.label}>
                        Filename pattern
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
                        Tags: {ALLOWED_TEMPLATE_VARIABLES.join(', ')}
                      </span>
                    </div>
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label}>Submission checklist items</label>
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
                              checklist: [...editFormData.checklist, 'Verify pages before downloading'],
                            })
                          }
                        >
                          + Add checklist item
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className={styles.modalFooter}>
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditFormData(null)}>
                    Back to list
                  </Button>
                  <Button variant="primary" size="sm" type="submit">
                    Save profile
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
