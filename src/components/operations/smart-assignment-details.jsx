'use client';

import { useId } from 'react';
import { Icon } from '@/components/common/icon.jsx';
import { resolveFilenameTemplate, ALLOWED_TEMPLATE_VARIABLES } from '@/operations/smart-assignment-profiles.js';
import styles from './smart-assignment-details-checks.module.css';

/**
 * Step 4: Submission Requirements & Student Details Component.
 *
 * Configures student details, portal constraints, page formatting, and checklist items.
 */
export function SmartAssignmentDetails({
  studentDetails = {},
  onStudentDetailsChange,
  submissionRequirements = {},
  onSubmissionRequirementsChange,
  onNavigateToStep,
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

  // Compute live resolved filename preview
  const resolved = resolveFilenameTemplate(
    submissionRequirements.filenameTemplate || '{subject}_{rollNumber}_{documentType}',
    {
      subject: studentDetails.courseName || '',
      rollNumber: studentDetails.studentId || '',
      documentType: submissionRequirements.documentType || 'assignment',
      studentName: studentDetails.studentName || '',
    }
  );

  return (
    <div className={styles.sectionWrapper}>
      {/* Student Identification Card */}
      <section className={styles.card} aria-labelledby={`${formId}-student-info`}>
        <h2 id={`${formId}-student-info`} className={styles.cardTitle}>
          <Icon name="overlay" size={18} />
          <span>Student Identification &amp; Header Info</span>
        </h2>
        <p className={styles.cardDescription}>
          Optional information stamped on the top margin of your submitted document to ensure ownership.
        </p>

        <div className={styles.gridTwo}>
          <div className={styles.fieldGroup}>
            <label htmlFor={`${formId}-name`} className={styles.label}>
              Student Name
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
              Roll Number / Student ID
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
              Subject / Course Code
            </label>
            <input
              id={`${formId}-course`}
              type="text"
              placeholder="e.g. CS201 Data Structures"
              maxLength={80}
              className={styles.input}
              value={studentDetails.courseName || ''}
              onChange={(e) => handleStudentField('courseName', e.target.value)}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor={`${formId}-title`} className={styles.label}>
              Assignment / Experiment Title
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

      {/* Submission Format & Portal Ceilings Card */}
      <section className={styles.card} aria-labelledby={`${formId}-portal-reqs`}>
        <h2 id={`${formId}-portal-reqs`} className={styles.cardTitle}>
          <Icon name="page-numbers" size={18} />
          <span>Page Format &amp; Portal Requirements</span>
        </h2>
        <p className={styles.cardDescription}>
          Configure export parameters and measurable university portal limits verified in Step 5.
        </p>

        <div className={styles.gridTwo}>
          <div className={styles.fieldGroup}>
            <label htmlFor={`${formId}-pagesize`} className={styles.label}>
              Standardized Page Size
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
              Expected Orientation
            </label>
            <select
              id={`${formId}-orientation`}
              className={styles.select}
              value={submissionRequirements.preferredOrientation || 'portrait'}
              onChange={(e) => handleRequirementField('preferredOrientation', e.target.value)}
            >
              <option value="portrait">Portrait (Standard Vertical)</option>
              <option value="landscape">Landscape (Horizontal Sheets)</option>
              <option value="any">Any / Allow Mixed Orientations</option>
            </select>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor={`${formId}-maxmb`} className={styles.label}>
              Portal Max File Size (MB)
            </label>
            <input
              id={`${formId}-maxmb`}
              type="number"
              step="0.1"
              min="0.5"
              max="100"
              placeholder="e.g. 10 (Leave blank for no limit)"
              className={styles.input}
              value={submissionRequirements.maxOutputSizeMB || ''}
              onChange={(e) => handleRequirementField('maxOutputSizeMB', e.target.value)}
            />
            <span className={styles.fieldHint}>Step 5 will verify the compiled PDF does not exceed this size.</span>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor={`${formId}-pagenums`} className={styles.label}>
              Page Numbering Overlay
            </label>
            <select
              id={`${formId}-pagenums`}
              className={styles.select}
              value={submissionRequirements.includePageNumbers !== false ? 'yes' : 'no'}
              onChange={(e) => handleRequirementField('includePageNumbers', e.target.value === 'yes')}
            >
              <option value="yes">Include &quot;Page X of Y&quot; footer</option>
              <option value="no">Do not add page numbers</option>
            </select>
          </div>
        </div>
      </section>

      {/* Filename Pattern Rule Card */}
      <section className={styles.card} aria-labelledby={`${formId}-naming-rule`}>
        <h2 id={`${formId}-naming-rule`} className={styles.cardTitle}>
          <Icon name="check" size={18} />
          <span>Output Filename Convention</span>
        </h2>
        <p className={styles.cardDescription}>
          Specify naming pattern required by your LMS submission portal (Moodle, Blackboard, Google Classroom).
        </p>

        <div className={styles.fieldGroup}>
          <label htmlFor={`${formId}-template`} className={styles.label}>
            Filename Pattern Template
          </label>
          <input
            id={`${formId}-template`}
            type="text"
            maxLength={100}
            className={styles.input}
            value={submissionRequirements.filenameTemplate || '{subject}_{rollNumber}_{documentType}'}
            onChange={(e) => handleRequirementField('filenameTemplate', e.target.value)}
          />
          <span className={styles.fieldHint}>
            Allowed tags: {ALLOWED_TEMPLATE_VARIABLES.join(', ')}
          </span>
        </div>

        <div className={styles.resolvedFilenameBox}>
          <span className={styles.resolvedFilenameLabel}>Resolved Download Filename</span>
          <span className={styles.resolvedFilenameValue}>{resolved.filename}</span>
        </div>
      </section>

      {/* Manual Verification Checklist Card */}
      {Array.isArray(submissionRequirements.checklist) && submissionRequirements.checklist.length > 0 && (
        <section className={styles.card} aria-labelledby={`${formId}-checklist`}>
          <h2 id={`${formId}-checklist`} className={styles.cardTitle}>
            <Icon name="shield" size={18} />
            <span>Personal Submission Checklist</span>
          </h2>
          <p className={styles.cardDescription}>
            Manual quality reminders configured for this submission. Check each item as you confirm it.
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
