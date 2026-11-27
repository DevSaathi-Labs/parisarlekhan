'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/common/button.jsx';
import { Icon } from '@/components/common/icon.jsx';
import { SmartAssignmentImport } from '@/components/operations/smart-assignment-import.jsx';
import { SmartAssignmentOrganize } from '@/components/operations/smart-assignment-organize.jsx';
import { SmartAssignmentProfiles } from '@/components/operations/smart-assignment-profiles.jsx';
import { SmartAssignmentDetails } from '@/components/operations/smart-assignment-details.jsx';
import { SmartAssignmentChecks } from '@/components/operations/smart-assignment-checks.jsx';
import { SmartAssignmentPreview } from '@/components/operations/smart-assignment-preview.jsx';
import { buildAssignmentManifest, compileAssignment } from '@/operations/smart-assignment.js';
import { DEFAULT_PROFILE, resolveFilenameTemplate } from '@/operations/smart-assignment-profiles.js';
import { runDocumentHealthChecks } from '@/operations/smart-assignment-health.js';
import { logger } from '@/utils/logger.js';
import styles from './smart-assignment-shell.module.css';

export const TASK_TYPES = Object.freeze([
  {
    id: 'assignment',
    title: 'Assignment',
    description: 'Coursework questions, homework answers, and problem sheets.',
    icon: 'split',
  },
  {
    id: 'lab-record',
    title: 'Lab Record',
    description: 'Practical experiments, observations, diagrams, and code snippets.',
    icon: 'organize',
  },
  {
    id: 'project-report',
    title: 'Project Report',
    description: 'Formal project papers, case studies, synopses, and literature reviews.',
    icon: 'merge',
  },
  {
    id: 'other',
    title: 'Other Submission',
    description: 'General document packets, forms, thesis chapters, or certificates.',
    icon: 'overlay',
  },
]);

export const WORKFLOW_STEPS = Object.freeze([
  {
    id: 1,
    name: 'Document Type',
    description: 'Select the nature of your submission to configure optimal layout presets.',
  },
  {
    id: 2,
    name: 'Add Files',
    description: 'Import PDF documents and smartphone photos of your handwritten sheets.',
  },
  {
    id: 3,
    name: 'Arrange Pages',
    description: 'Resequence pages, rotate crooked camera scans, and remove blank sheets.',
  },
  {
    id: 4,
    name: 'Submission Details',
    description: 'Specify student identification, roll number, course code, and page numbering.',
  },
  {
    id: 5,
    name: 'Document Checks',
    description: 'Verify file size against university portal ceilings and check orientations.',
  },
  {
    id: 6,
    name: 'Preview & Download',
    description: 'Inspect the compiled document and download your submission-ready PDF.',
  },
]);

/**
 * Smart Assignment Guided Workflow Shell.
 * Provides a stepped workflow container preserving session state across transitions.
 */
export function SmartAssignmentShell() {
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedTaskType, setSelectedTaskType] = useState('assignment');
  const [selectedProfileId, setSelectedProfileId] = useState('default');
  const [profilePreferences, setProfilePreferences] = useState(DEFAULT_PROFILE);
  const [files, setFiles] = useState([]);
  const [pages, setPages] = useState([]);
  const [studentDetails, setStudentDetails] = useState({
    studentName: '',
    studentId: '',
    courseName: '',
    assignmentTitle: '',
  });
  const [submissionRequirements, setSubmissionRequirements] = useState({
    preferredPageSize: 'A4',
    preferredOrientation: 'portrait',
    maxOutputSizeMB: null,
    includePageNumbers: true,
    filenameTemplate: '{subject}_{rollNumber}_{documentType}',
    checklist: DEFAULT_PROFILE.checklist.map((item) => ({ text: item, isChecked: false })),
  });
  const [compiledPdfBlob, setCompiledPdfBlob] = useState(null);
  const [healthReport, setHealthReport] = useState(null);
  const [compilationStage, setCompilationStage] = useState('');
  const [isCompiling, setIsCompiling] = useState(false);
  const [showResetWarning, setShowResetWarning] = useState(false);
  const [validationError, setValidationError] = useState('');

  // Synchronize and update the unified pages manifest whenever files change
  useEffect(() => {
    let isCancelled = false;

    async function syncManifest() {
      if (files.length === 0) {
        if (!isCancelled) setPages([]);
        return;
      }

      try {
        const nextPages = await buildAssignmentManifest(files, pages);
        if (!isCancelled) {
          setPages(nextPages);
        }
      } catch (err) {
        if (!isCancelled) {
          setValidationError(err?.message || 'Failed to parse page information from documents.');
        }
      }
    }

    syncManifest();

    return () => {
      isCancelled = true;
    };
  }, [files]);

  // Active pages for output (excluding those removed/excluded by user)
  const activePages = pages.filter((p) => !p.isExcluded);

  // Checks whether the user has accumulated state worth warning before discard
  const isSessionDirty = Boolean(selectedTaskType || files.length > 0 || currentStep > 1);

  const activeStepMeta = WORKFLOW_STEPS.find((s) => s.id === currentStep) || WORKFLOW_STEPS[0];

  const handleTaskTypeSelect = (id) => {
    setSelectedTaskType(id);
    setValidationError('');
  };

  const handleNext = async () => {
    setValidationError('');

    // Step 1 Validation
    if (currentStep === 1 && !selectedTaskType) {
      setValidationError('Please select a document type before continuing.');
      return;
    }

    // Step 2 Validation
    if (currentStep === 2 && files.length === 0) {
      setValidationError('Please add at least one document or image file before continuing.');
      return;
    }

    // Step 3 Validation: Ensure at least one page is active
    if (currentStep === 3) {
      if (pages.length === 0) {
        setValidationError('No pages detected. Please go back and add files.');
        return;
      }
      if (activePages.length === 0) {
        setValidationError('Cannot proceed with zero pages selected. Please restore at least one page.');
        return;
      }
    }

    // Step 4 Progression: Compile document and run Step 5 pre-flight checks
    if (currentStep === 4) {
      setIsCompiling(true);
      setCompilationStage('Preparing export manifest...');
      try {
        const compileResult = await compileAssignment(pages, {
          studentDetails,
          includePageNumbers: submissionRequirements.includePageNumbers !== false,
          pageSize: submissionRequirements.preferredPageSize || 'A4',
          onStageChange: setCompilationStage,
        });

        setCompiledPdfBlob(compileResult.blob);

        const resolved = resolveFilenameTemplate(
          submissionRequirements.filenameTemplate || '{subject}_{rollNumber}_{documentType}',
          {
            subject: studentDetails.courseName || '',
            rollNumber: studentDetails.studentId || '',
            documentType: selectedTaskType || 'assignment',
            studentName: studentDetails.studentName || '',
          }
        );

        const report = await runDocumentHealthChecks(compileResult.blob, {
          filename: resolved.filename,
          filenameTemplate: submissionRequirements.filenameTemplate,
          filenameValues: {
            subject: studentDetails.courseName || '',
            rollNumber: studentDetails.studentId || '',
            documentType: selectedTaskType || 'assignment',
            studentName: studentDetails.studentName || '',
          },
          maxOutputSizeMB: submissionRequirements.maxOutputSizeMB,
          preferredPageSize: submissionRequirements.preferredPageSize || 'A4',
          preferredOrientation: submissionRequirements.preferredOrientation || 'portrait',
          checklist: submissionRequirements.checklist || [],
        });

        setHealthReport(report);
      } catch (err) {
        logger.error('smart-assignment', 'Compilation step error', { error: err?.message || 'Unknown compile error' });
        setValidationError(
          "We couldn't prepare this document. Your original files have not been changed. You can retry or return to Step 3 to review the pages."
        );
        setIsCompiling(false);
        return;
      } finally {
        setIsCompiling(false);
      }
    }

    if (currentStep < WORKFLOW_STEPS.length) {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    setValidationError('');
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleRequestReset = () => {
    if (isSessionDirty) {
      setShowResetWarning(true);
    } else {
      resetSession();
    }
  };

  const resetSession = () => {
    setCurrentStep(1);
    setSelectedTaskType('assignment');
    setSelectedProfileId('default');
    setProfilePreferences(DEFAULT_PROFILE);
    setFiles([]);
    setPages([]);
    setStudentDetails({
      studentName: '',
      studentId: '',
      courseName: '',
      assignmentTitle: '',
    });
    setSubmissionRequirements({
      preferredPageSize: 'A4',
      preferredOrientation: 'portrait',
      maxOutputSizeMB: null,
      includePageNumbers: true,
      filenameTemplate: '{subject}_{rollNumber}_{documentType}',
      checklist: DEFAULT_PROFILE.checklist.map((item) => ({ text: item, isChecked: false })),
    });
    setCompiledPdfBlob(null);
    setHealthReport(null);
    setValidationError('');
    setShowResetWarning(false);
  };

  return (
    <div className={styles.wrapper}>
      {/* Workflow Step Tracker */}
      <nav className={styles.stepperNav} aria-label="Smart Assignment Steps">
        <ol className={styles.stepperList}>
          {WORKFLOW_STEPS.map((step) => {
            const isCompleted = step.id < currentStep;
            const isCurrent = step.id === currentStep;

            return (
              <li
                key={step.id}
                className={`${styles.stepItem} ${isCurrent ? styles.activeItem : ''} ${
                  isCompleted ? styles.completedItem : ''
                }`}
                aria-current={isCurrent ? 'step' : undefined}
              >
                <div className={styles.stepBubble}>
                  {isCompleted ? <Icon name="check" size={14} /> : step.id}
                </div>
                <div className={styles.stepText}>
                  <span className={styles.stepIndex}>Step {step.id}</span>
                  <span className={styles.stepName}>{step.name}</span>
                </div>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Step Header & Brief Explanation */}
      <header className={styles.stepHeader}>
        <div className={styles.stepHeaderTop}>
          <span className={styles.stepBadge}>
            Step {activeStepMeta.id} of {WORKFLOW_STEPS.length}
          </span>
          <button
            type="button"
            className={styles.resetButton}
            onClick={handleRequestReset}
            aria-label="Start over with a clean session"
          >
            Start Over
          </button>
        </div>
        <h1 className={styles.stepTitle}>{activeStepMeta.name}</h1>
        <p className={styles.stepDescription}>{activeStepMeta.description}</p>
      </header>

      {/* Error / Validation Banner */}
      {validationError && (
        <div className={styles.errorBanner} role="alert" aria-live="assertive">
          <Icon name="alert-circle" size={18} />
          <span>{validationError}</span>
        </div>
      )}

      {/* Live Progress Announcement during Compilation */}
      {isCompiling && (
        <div className={styles.compilingBanner} role="status" aria-live="polite">
          <Icon name="split" size={18} />
          <span>{compilationStage || 'Preparing your submission PDF...'}</span>
        </div>
      )}

      {/* Step Content Area */}
      <div className={styles.contentArea}>
        {/* Step 1: Choose Document Type & Optional Profile */}
        {currentStep === 1 && (
          <div>
            <SmartAssignmentProfiles
              selectedProfileId={selectedProfileId}
              onSelectProfile={setSelectedProfileId}
              onProfilePreferencesApplied={(profile) => {
                setProfilePreferences(profile);
                if (profile.documentType) {
                  setSelectedTaskType(profile.documentType);
                }
              }}
            />

            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>Select submission type</legend>
              <div className={styles.taskTypeGrid}>
                {TASK_TYPES.map((task) => {
                  const isSelected = selectedTaskType === task.id;

                  return (
                    <button
                      key={task.id}
                      type="button"
                      className={`${styles.taskTypeCard} ${isSelected ? styles.taskTypeSelected : ''}`}
                      onClick={() => handleTaskTypeSelect(task.id)}
                      aria-pressed={isSelected}
                    >
                      <div className={styles.taskTypeIconWrapper}>
                        <Icon name={task.icon} size={22} />
                      </div>
                      <div className={styles.taskTypeInfo}>
                        <span className={styles.taskTypeTitle}>{task.title}</span>
                        <span className={styles.taskTypeDesc}>{task.description}</span>
                      </div>
                      <div className={styles.radioVisual}>
                        {isSelected && <span className={styles.radioDot} />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>
        )}

        {/* Step 2: Add Files */}
        {currentStep === 2 && (
          <div className={styles.stepContainer}>
            <SmartAssignmentImport
              items={files}
              onItemsChange={(newItems) => {
                setFiles(newItems);
                if (newItems.length > 0) {
                  setValidationError('');
                }
              }}
            />
          </div>
        )}

        {/* Step 3: Arrange & Prepare Pages */}
        {currentStep === 3 && (
          <div className={styles.stepContainer}>
            <SmartAssignmentOrganize
              pages={pages}
              onPagesChange={(updatedPages) => {
                setPages(updatedPages);
                if (updatedPages.some((p) => !p.isExcluded)) {
                  setValidationError('');
                }
              }}
            />
          </div>
        )}

        {/* Step 4: Submission Requirements */}
        {currentStep === 4 && (
          <div className={styles.stepContainer}>
            <SmartAssignmentDetails
              studentDetails={studentDetails}
              onStudentDetailsChange={setStudentDetails}
              submissionRequirements={submissionRequirements}
              onSubmissionRequirementsChange={setSubmissionRequirements}
              onNavigateToStep={setCurrentStep}
            />
          </div>
        )}

        {/* Step 5: Document Checks */}
        {currentStep === 5 && (
          <div className={styles.stepContainer}>
            <SmartAssignmentChecks
              healthReport={healthReport}
              onNavigateToStep={setCurrentStep}
            />
          </div>
        )}

        {/* Step 6: Preview & Download */}
        {currentStep === 6 && (
          <div className={styles.stepContainer}>
            <SmartAssignmentPreview
              pdfBlob={compiledPdfBlob}
              filename={healthReport?.checks?.find((c) => c.id === 'filename_pattern')?.measured || 'ParisarLekhan_Assignment.pdf'}
              metrics={healthReport?.metrics}
              onNavigateToStep={setCurrentStep}
            />
          </div>
        )}
      </div>

      {/* Workflow Navigation Actions */}
      <footer className={styles.navigationFooter}>
        <div className={styles.leftNavActions}>
          {currentStep > 1 && (
            <Button variant="secondary" onClick={handleBack} size="md">
              &larr; Back
            </Button>
          )}
        </div>

        <div className={styles.rightNavActions}>
          {currentStep < WORKFLOW_STEPS.length ? (
            <Button variant="primary" onClick={handleNext} size="md">
              Continue &rarr;
            </Button>
          ) : (
            <Button variant="primary" onClick={handleRequestReset} size="md">
              Start New Assignment
            </Button>
          )}
        </div>
      </footer>

      {/* Discard Session Confirmation Modal */}
      {showResetWarning && (
        <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-labelledby="reset-modal-title">
          <div className={styles.modalCard}>
            <div className={styles.modalIcon}>
              <Icon name="alert-circle" size={24} />
            </div>
            <h3 id="reset-modal-title" className={styles.modalTitle}>
              Discard Current Session?
            </h3>
            <p className={styles.modalText}>
              Starting over will clear your selected document type and any added files. This action cannot be undone.
            </p>
            <div className={styles.modalActions}>
              <Button variant="outline" onClick={() => setShowResetWarning(false)} size="md">
                Cancel
              </Button>
              <Button variant="primary" onClick={resetSession} size="md" className={styles.dangerBtn}>
                Yes, Start Over
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
