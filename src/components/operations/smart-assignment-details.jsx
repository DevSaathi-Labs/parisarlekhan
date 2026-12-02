'use client';

import { useId } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import { resolveFilenameTemplate, ALLOWED_TEMPLATE_VARIABLES } from '@/operations/smart-assignment-profiles.js';
import styles from './smart-assignment-details-checks.module.css';

/**
 * Step 4: Submission Details Component.
 * Configures only genuinely supported formatting, header metadata, filename pattern, and personal checklist items.
 */
export function SmartAssignmentDetails({
  documentType = 'assignment',
  studentDetails = {},
  onStudentDetailsChange,
  submissionRequirements = {},
  onSubmissionRequirementsChange,
  fieldErrors = {},
}) {
  const formId = useId();

  const handleStudentField = (field, val) => {
    onStudentDetailsChange({
      ...studentDetails,
      [field]: val,
    });
  };

  const handleRequirementField = (field, val) => {
    onSubmissionRequirementsChange({
      ...submissionRequirements,
      [field]: val,
    });
  };

  const handleChecklistToggle = (index) => {
    const list = [...(submissionRequirements.checklist || [])];
    if (list[index]) {
      list[index] = {
        ...list[index],
        isChecked: !list[index].isChecked,
      };
      handleRequirementField('checklist', list);
    }
  };

  const resolved = resolveFilenameTemplate(
    submissionRequirements.filenameTemplate || '{subject}_{rollNumber}_{documentType}',
    {
      subject: studentDetails.courseName || '',
      rollNumber: studentDetails.studentId || '',
      documentType: documentType || submissionRequirements.documentType || 'assignment',
      studentName: studentDetails.studentName || '',
    },
  );

  return (
    <div className={styles.sectionWrapper}>
      {/* Optional Student Header Details */}
      <section className={styles.card} aria-labelledby={`${formId}-student-info`}>
        <h2 id={`${formId}-student-info`} className={styles.cardTitle}>
          <Icon name="overlay" size={18} aria-hidden="true" />
          <span>Header details (optional)</span>
        </h2>
        <p className={styles.cardDescription}>
          If filled in, these fields are printed cleanly along the top margin of each page.
        </p>

        <div className={styles.gridTwo}>
          <div className={styles.fieldGroup}>
            <label htmlFor={`${formId}-name`} className={styles.label}>
              Student name
            </label>
            <input
              id={`${formId}-name`}
              type="text"
              placeholder="e.g. Aditya Sharma"
              maxLength={80}
              className={styles.input}
              value={studentDetails.studentName || ''}
              onChange={(e) => handleStudentField('studentName', e.target.value)}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor={`${formId}-id`} className={styles.label}>
              Roll number or ID
            </label>
            <input
              id={`${formId}-id`}
              type="text"
              placeholder="e.g. 21CS049"
              maxLength={40}
              className={styles.input}
              value={studentDetails.studentId || ''}
              onChange={(e) => handleStudentField('studentId', e.target.value)}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor={`${formId}-course`} className={styles.label}>
              Subject or course code
            </label>
            <input
              id={`${formId}-course`}
              type="text"
              placeholder="e.g. CS201"
              maxLength={80}
              className={styles.input}
              value={studentDetails.courseName || ''}
              onChange={(e) => handleStudentField('courseName', e.target.value)}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor={`${formId}-title`} className={styles.label}>
              Assignment or experiment title
            </label>
            <input
              id={`${formId}-title`}
              type="text"
              placeholder="e.g. Lab Exercise 4: Binary Trees"
              maxLength={100}
              className={styles.input}
              value={studentDetails.assignmentTitle || ''}
              onChange={(e) => handleStudentField('assignmentTitle', e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Output Page Format & Size */}
      <section className={styles.card} aria-labelledby={`${formId}-portal-reqs`}>
        <h2 id={`${formId}-portal-reqs`} className={styles.cardTitle}>
          <Icon name="page-numbers" size={18} aria-hidden="true" />
          <span>Page size and output limits</span>
        </h2>
        <p className={styles.cardDescription}>
          Choose your preferred formatting. Your browser checks the generated PDF against these settings in the next step.
        </p>

        <div className={styles.gridTwo}>
          <div className={styles.fieldGroup}>
            <label htmlFor={`${formId}-pagesize`} className={styles.label}>
              Page size
            </label>
            <select
              id={`${formId}-pagesize`}
              className={styles.select}
              value={submissionRequirements.preferredPageSize || 'A4'}
              onChange={(e) => handleRequirementField('preferredPageSize', e.target.value)}
            >
              <option value="A4">A4 (210 &times; 297 mm)</option>
              <option value="Letter">US Letter (8.5 &times; 11 in)</option>
            </select>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor={`${formId}-orientation`} className={styles.label}>
              Expected page orientation
            </label>
            <select
              id={`${formId}-orientation`}
              className={styles.select}
              value={submissionRequirements.preferredOrientation || 'portrait'}
              onChange={(e) => handleRequirementField('preferredOrientation', e.target.value)}
            >
              <option value="portrait">Portrait (vertical)</option>
              <option value="landscape">Landscape (horizontal)</option>
              <option value="any">Allow both portrait &amp; landscape</option>
            </select>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor={`${formId}-maxmb`} className={styles.label}>
              Maximum output file size (MB)
            </label>
            <input
              id={`${formId}-maxmb`}
              type="number"
              step="0.1"
              min="0.5"
              max="100"
              placeholder="Optional (e.g. 10)"
              className={`${styles.input} ${fieldErrors.maxOutputSizeMB ? styles.inputError : ''}`}
              value={submissionRequirements.maxOutputSizeMB ?? ''}
              onChange={(e) => handleRequirementField('maxOutputSizeMB', e.target.value)}
              aria-invalid={Boolean(fieldErrors.maxOutputSizeMB)}
              aria-describedby={fieldErrors.maxOutputSizeMB ? `${formId}-maxmb-error` : undefined}
            />
            {fieldErrors.maxOutputSizeMB ? (
              <span id={`${formId}-maxmb-error`} className={styles.fieldError} role="alert">
                {fieldErrors.maxOutputSizeMB}
              </span>
            ) : (
              <span className={styles.fieldHint}>Leave blank if you do not have a portal file-size limit.</span>
            )}
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor={`${formId}-pagenums`} className={styles.label}>
              Page numbers footer
            </label>
            <select
              id={`${formId}-pagenums`}
              className={styles.select}
              value={submissionRequirements.includePageNumbers !== false ? 'yes' : 'no'}
              onChange={(e) => handleRequirementField('includePageNumbers', e.target.value === 'yes')}
            >
              <option value="yes">Add &quot;Page X of Y&quot; footer</option>
              <option value="no">Do not add page numbers</option>
            </select>
          </div>
        </div>

        <label className={styles.toggleRow}>
          <input
            type="checkbox"
            className={styles.checkboxInput}
            checked={Boolean(submissionRequirements.standardizePdfPages)}
            onChange={(e) => handleRequirementField('standardizePdfPages', e.target.checked)}
          />
          <span className={styles.toggleText}>
            Fit uploaded PDF pages to the selected page size ({submissionRequirements.preferredPageSize || 'A4'})
          </span>
        </label>
      </section>

      {/* Output Filename */}
      <section className={styles.card} aria-labelledby={`${formId}-naming-rule`}>
        <h2 id={`${formId}-naming-rule`} className={styles.cardTitle}>
          <Icon name="check" size={18} aria-hidden="true" />
          <span>Output filename</span>
        </h2>
        <p className={styles.cardDescription}>
          Set a clean filename format before downloading.
        </p>

        <div className={styles.fieldGroup}>
          <label htmlFor={`${formId}-template`} className={styles.label}>
            Filename pattern
          </label>
          <input
            id={`${formId}-template`}
            type="text"
            maxLength={100}
            className={`${styles.input} ${fieldErrors.filenameTemplate ? styles.inputError : ''}`}
            value={submissionRequirements.filenameTemplate || '{subject}_{rollNumber}_{documentType}'}
            onChange={(e) => handleRequirementField('filenameTemplate', e.target.value)}
            aria-invalid={Boolean(fieldErrors.filenameTemplate)}
            aria-describedby={fieldErrors.filenameTemplate ? `${formId}-template-error` : undefined}
          />
          {fieldErrors.filenameTemplate ? (
            <span id={`${formId}-template-error`} className={styles.fieldError} role="alert">
              {fieldErrors.filenameTemplate}
            </span>
          ) : (
            <span className={styles.fieldHint}>
              Available tags: {ALLOWED_TEMPLATE_VARIABLES.join(', ')}
            </span>
          )}
        </div>

        <div className={styles.resolvedFilenameBox}>
          <span className={styles.resolvedFilenameLabel}>Resulting filename preview</span>
          <span className={styles.resolvedFilenameValue}>{resolved.filename}</span>
        </div>
      </section>

      {/* Personal Checklist */}
      {Array.isArray(submissionRequirements.checklist) && submissionRequirements.checklist.length > 0 && (
        <section className={styles.card} aria-labelledby={`${formId}-checklist`}>
          <h2 id={`${formId}-checklist`} className={styles.cardTitle}>
            <Icon name="shield" size={18} aria-hidden="true" />
            <span>Personal checklist</span>
          </h2>
          <p className={styles.cardDescription}>
            Your own reminders for this submission. Tick each item after you check it yourself.
          </p>

          <div className={styles.checklistList}>
            {submissionRequirements.checklist.map((item, index) => {
              const itemText = typeof item === 'string' ? item : item.text;
              const isChecked = typeof item === 'object' ? Boolean(item.isChecked) : false;

              return (
                <label key={index} className={styles.checkItem}>
                  <input
                    type="checkbox"
                    className={styles.checkboxInput}
                    checked={isChecked}
                    onChange={() => handleChecklistToggle(index)}
                  />
                  <span className={`${styles.checkText} ${isChecked ? styles.checkedText : ''}`}>
                    {itemText}
                  </span>
                </label>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
