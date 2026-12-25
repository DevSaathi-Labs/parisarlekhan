'use client';

import { useState, useEffect, useRef } from 'react';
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
    description: 'Questions, answers and problem sets.',
    icon: 'split',
  },
  {
    id: 'lab-record',
    title: 'Lab record',
    description: 'Experiments, observations and diagrams.',
    icon: 'organize',
  },
  {
    id: 'project-report',
    title: 'Project report',
    description: 'Reports, case studies and documentation.',
    icon: 'merge',
  },
  {
    id: 'other',
    title: 'Other document',
    description: 'Forms, certificates and other submissions.',
    icon: 'overlay',
  },
]);

export const WORKFLOW_STEPS = Object.freeze([
  {
    id: 1,
    name: 'Type',
    title: 'Choose a document type',
    description: 'Select the type that best describes your document.',
  },
  {
    id: 2,
    name: 'Files',
    title: 'Add your files',
    description: 'Select the PDFs and photos you want to include.',
  },
  {
    id: 3,
    name: 'Pages',
    title: 'Arrange your pages',
    description: 'Put your pages in the correct order.',
  },
  {
    id: 4,
    name: 'Details',
    title: 'Set your submission details',
    description: 'Choose how your final PDF should look and be named.',
  },
  {
    id: 5,
    name: 'Check',
    title: 'Check your document',
    description: 'Review the checks before downloading.',
  },
  {
    id: 6,
    name: 'Download',
    title: 'Review and download',
    description: 'Check your final document before downloading.',
  },
]);

function buildInitialRequirements(profile = DEFAULT_PROFILE) {
  return {
    documentType: profile.documentType || 'assignment',
    preferredPageSize: profile.pageSize || 'A4',
    preferredOrientation: 'portrait',
    maxOutputSizeMB: profile.maxOutputSizeMB ?? '',
    includePageNumbers: true,
    standardizePdfPages: false,
    filenameTemplate: profile.filenameTemplate || '{subject}_{rollNumber}_{documentType}',
    checklist: (profile.checklist || DEFAULT_PROFILE.checklist).map((item) => ({
      text: typeof item === 'string' ? item : item.text,
      isChecked: false,
    })),
  };
}

/**
 * Validates user-editable Step 4 submission settings before PDF compilation.
 *
 * @param {Record<string, any>} requirements
 * @returns {{ isValid: boolean, fieldErrors: Record<string, string>, bannerError: string }}
 */
export function validateDetailsStep(requirements = {}) {
  const fieldErrors = {};
  const rawMax = requirements.maxOutputSizeMB;

  if (rawMax !== null && rawMax !== undefined && String(rawMax).trim() !== '') {
    const num = Number(rawMax);
    if (Number.isNaN(num) || num < 0.5 || num > 100) {
      fieldErrors.maxOutputSizeMB = 'Enter a file size limit between 0.5 MB and 100 MB, or leave this blank.';
    }
  }

  if (!String(requirements.filenameTemplate || '').trim()) {
    fieldErrors.filenameTemplate = 'Enter a filename pattern (for example, {subject}_{rollNumber}_{documentType}).';
  }

  const isValid = Object.keys(fieldErrors).length === 0;
  return {
    isValid,
    fieldErrors,
    bannerError: isValid ? '' : 'Please check the highlighted settings below before continuing.',
  };
}

/**
 * Determines whether the student has added files or modified session state enough to
 * require confirmation before resetting the workspace.
 */
export function isSmartAssignmentDirty({
  selectedTaskType = 'assignment',
  selectedProfileId = 'default',
  files = [],
  studentDetails = {},
  hasCustomSettings = false,
  currentStep = 1,
}) {
  const hasStudentInput = Object.values(studentDetails || {}).some((v) => String(v || '').trim().length > 0);
  return Boolean(
    files.length > 0 ||
      currentStep > 1 ||
      selectedTaskType !== 'assignment' ||
      selectedProfileId !== 'default' ||
      hasStudentInput ||
      hasCustomSettings,
  );
}

/**
 * Determines whether clicking a target step in the stepper is permitted cleanly
 * (completed/earlier steps are accessible; steps missing prerequisites are blocked).
 */
export function canNavigateToStep({
  targetStep,
  currentStep,
  maxReachedStep,
  files = [],
  activePages = [],
  compiledPdfBlob = null,
  isCompiling = false,
}) {
  if (isCompiling) return false;
  if (targetStep === currentStep) return true;
  if (targetStep < currentStep) return true;
  if (targetStep > maxReachedStep) return false;
  if (targetStep >= 3 && files.length === 0) return false;
  if (targetStep >= 4 && activePages.length === 0) return false;
  if (targetStep >= 5 && !compiledPdfBlob) return false;
  return true;
}

/**
 * Smart Assignment Six-Step Guided Workspace Shell.
 */
export function SmartAssignmentShell() {
  const [currentStep, setCurrentStep] = useState(1);
  const [maxReachedStep, setMaxReachedStep] = useState(1);
  const [selectedTaskType, setSelectedTaskType] = useState('assignment');
  const [selectedProfileId, setSelectedProfileId] = useState('default');
  const [hasCustomSettings, setHasCustomSettings] = useState(false);
  const [files, setFiles] = useState([]);
  const [pages, setPages] = useState([]);
  const pagesRef = useRef([]);
  pagesRef.current = pages;

  const [studentDetails, setStudentDetails] = useState({
    studentName: '',
    studentId: '',
    courseName: '',
    assignmentTitle: '',
  });
  const [submissionRequirements, setSubmissionRequirements] = useState(() =>
    buildInitialRequirements(DEFAULT_PROFILE),
  );
  const [detailsFieldErrors, setDetailsFieldErrors] = useState({});
  const [compiledPdfBlob, setCompiledPdfBlob] = useState(null);
  const [healthReport, setHealthReport] = useState(null);
  const [compilationStage, setCompilationStage] = useState('');
  const [isCompiling, setIsCompiling] = useState(false);
  const compileLockRef = useRef(false);
  const compileAbortRef = useRef(null);
  const [showResetWarning, setShowResetWarning] = useState(false);
  const [validationError, setValidationError] = useState('');

  // Synchronize page manifest when source files are added, replaced, or removed
  useEffect(() => {
    let isCancelled = false;

    async function syncManifest() {
      if (files.length === 0) {
        if (!isCancelled) {
          setPages([]);
          setCompiledPdfBlob(null);
          setHealthReport(null);
        }
        return;
      }

      try {
        const nextPages = await buildAssignmentManifest(files, pagesRef.current);
        if (!isCancelled) {
          setPages(nextPages);
        }
      } catch (err) {
        if (!isCancelled) {
          setValidationError(err?.message || 'We could not read page details from one of the selected files.');
        }
      }
    }

    syncManifest();

    return () => {
      isCancelled = true;
    };
  }, [files]);

  const activePages = pages.filter((p) => !p.isExcluded);
  const dirty = isSmartAssignmentDirty({
    selectedTaskType,
    selectedProfileId,
    files,
    studentDetails,
    hasCustomSettings,
    currentStep,
  });

  const activeStepMeta = WORKFLOW_STEPS.find((s) => s.id === currentStep) || WORKFLOW_STEPS[0];

  const invalidateCompiledOutput = () => {
    if (compiledPdfBlob) setCompiledPdfBlob(null);
    if (healthReport) setHealthReport(null);
    setMaxReachedStep((prev) => Math.min(prev, 4));
  };

  const handleTaskTypeSelect = (id) => {
    setSelectedTaskType(id);
    setSubmissionRequirements((prev) => ({ ...prev, documentType: id }));
    setValidationError('');
    invalidateCompiledOutput();
  };

  const handleProfileApplied = (profile) => {
    if (!profile) return;
    setSelectedTaskType(profile.documentType || 'assignment');
    setSubmissionRequirements((prev) => ({
      ...prev,
      ...buildInitialRequirements(profile),
      preferredOrientation: prev.preferredOrientation || 'portrait',
      includePageNumbers: prev.includePageNumbers !== false,
      standardizePdfPages: Boolean(prev.standardizePdfPages),
    }));
    setHasCustomSettings(profile.id !== 'default');
    setDetailsFieldErrors({});
    setValidationError('');
    invalidateCompiledOutput();
  };

  const handleFilesChange = (newItems) => {
    setFiles(newItems);
    setValidationError('');
    invalidateCompiledOutput();
  };

  const handlePagesChange = (updatedPages) => {
    setPages(updatedPages);
    if (updatedPages.some((p) => !p.isExcluded)) {
      setValidationError('');
    }
    invalidateCompiledOutput();
  };

  const goToStep = (stepNumber) => {
    if (
      !canNavigateToStep({
        targetStep: stepNumber,
        currentStep,
        maxReachedStep,
        files,
        activePages,
        compiledPdfBlob,
        isCompiling,
      })
    ) {
      return;
    }
    setValidationError('');
    setDetailsFieldErrors({});
    setCurrentStep(stepNumber);
  };

  const handleNext = async () => {
    if (isCompiling || compileLockRef.current) return;
    setValidationError('');
    setDetailsFieldErrors({});

    if (currentStep === 1 && !selectedTaskType) {
      setValidationError('Please select a document type before continuing.');
      return;
    }

    if (currentStep === 2 && files.length === 0) {
      setValidationError('Please add at least one PDF or photo before continuing.');
      return;
    }

    if (currentStep === 3) {
      if (pages.length === 0) {
        setValidationError('No pages were found. Please go back and add files.');
        return;
      }
      if (activePages.length === 0) {
        setValidationError('At least one active page is required. Restore a page before continuing.');
        return;
      }
    }

    if (currentStep === 4) {
      const detailsValidation = validateDetailsStep(submissionRequirements);
      if (!detailsValidation.isValid) {
        setDetailsFieldErrors(detailsValidation.fieldErrors);
        setValidationError(detailsValidation.bannerError);
        return;
      }

      compileLockRef.current = true;
      const controller = new AbortController();
      compileAbortRef.current = controller;
      setIsCompiling(true);
      setCompilationStage('Preparing your document...');
      try {
        const compileResult = await compileAssignment(pages, {
          studentDetails,
          includePageNumbers: submissionRequirements.includePageNumbers !== false,
          pageSize: submissionRequirements.preferredPageSize || 'A4',
          standardizePdfPages: Boolean(submissionRequirements.standardizePdfPages),
          onStageChange: setCompilationStage,
          signal: controller.signal,
        });

        setCompiledPdfBlob(compileResult.blob);

        const resolved = resolveFilenameTemplate(
          submissionRequirements.filenameTemplate || '{subject}_{rollNumber}_{documentType}',
          {
            subject: studentDetails.courseName || '',
            rollNumber: studentDetails.studentId || '',
            documentType: selectedTaskType || 'assignment',
            studentName: studentDetails.studentName || '',
          },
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
          maxOutputSizeMB: submissionRequirements.maxOutputSizeMB || null,
          preferredPageSize: submissionRequirements.preferredPageSize || 'A4',
          preferredOrientation: submissionRequirements.preferredOrientation || 'portrait',
          checklist: submissionRequirements.checklist || [],
        });

        setHealthReport(report);
        setMaxReachedStep((prev) => Math.max(prev, 6));
      } catch (err) {
        if (err?.diagnosticCode === 'ERR_CANCELLED' || controller.signal.aborted) {
          setValidationError('Document preparation was cancelled. Your uploaded files were not modified.');
          return;
        }
        logger.error('smart-assignment', 'Compilation step error', { error: err?.message || 'Unknown compile error' });
        setValidationError(
          "We couldn't prepare your PDF. Your uploaded files were not modified. You can retry or go back to check your pages.",
        );
        return;
      } finally {
        compileAbortRef.current = null;
        compileLockRef.current = false;
        setIsCompiling(false);
        setCompilationStage('');
      }
    }

    if (currentStep < WORKFLOW_STEPS.length) {
      const nextStep = currentStep + 1;
      setCurrentStep(nextStep);
      setMaxReachedStep((prev) => Math.max(prev, nextStep));
    }
  };

  const handleBack = () => {
    if (isCompiling || compileLockRef.current) return;
    setValidationError('');
    setDetailsFieldErrors({});
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleRequestReset = () => {
    if (isCompiling || compileLockRef.current) return;
    if (dirty) {
      setShowResetWarning(true);
    } else {
      resetSession();
    }
  };

  useEffect(() => {
    if (!showResetWarning) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setShowResetWarning(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showResetWarning]);

  const resetSession = () => {
    setCurrentStep(1);
    setMaxReachedStep(1);
    setSelectedTaskType('assignment');
    setSelectedProfileId('default');
    setHasCustomSettings(false);
    setFiles([]);
    setPages([]);
    setStudentDetails({
      studentName: '',
      studentId: '',
      courseName: '',
      assignmentTitle: '',
    });
    setSubmissionRequirements(buildInitialRequirements(DEFAULT_PROFILE));
    setDetailsFieldErrors({});
    setCompiledPdfBlob(null);
    setHealthReport(null);
    setValidationError('');
    setShowResetWarning(false);
  };

  const progressPercent = Math.round((currentStep / WORKFLOW_STEPS.length) * 100);

  return (
    <div className={styles.wrapper}>
      {/* Desktop Horizontal 6-Step Progress Bar */}
      <nav className={styles.desktopStepperNav} aria-label="Assignment progress">
        <ol className={styles.stepperList}>
          {WORKFLOW_STEPS.map((step) => {
            const isCompleted = step.id < currentStep;
            const isCurrent = step.id === currentStep;
            const isReachable = canNavigateToStep({
              targetStep: step.id,
              currentStep,
              maxReachedStep,
              files,
              activePages,
              compiledPdfBlob,
              isCompiling,
            });

            return (
              <li
                key={step.id}
                className={`${styles.stepItem} ${isCurrent ? styles.activeItem : ''} ${
                  isCompleted ? styles.completedItem : ''
                }`}
              >
                <button
                  type="button"
                  className={styles.stepButton}
                  disabled={!isReachable}
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => goToStep(step.id)}
                >
                  <span className={styles.stepBubble}>
                    {isCompleted ? <Icon name="check" size={14} aria-hidden="true" /> : step.id}
                  </span>
                  <span className={styles.stepName}>{step.name}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Mobile Compact Progress Indicator */}
      <div className={styles.mobileProgressBox} aria-label="Assignment progress">
        <div className={styles.mobileProgressTop}>
          <span className={styles.mobileStepCounter}>
            Step {activeStepMeta.id} of {WORKFLOW_STEPS.length}
          </span>
          <span className={styles.mobileStepLabel}>{activeStepMeta.name}</span>
        </div>
        <div className={styles.mobileProgressTrack} aria-hidden="true">
          <div className={styles.mobileProgressFill} style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      {/* Step Content Card */}
      <div className={styles.contentArea}>
        <header className={styles.stepHeader}>
          <h2 className={styles.stepTitle}>{activeStepMeta.title}</h2>
          <p className={styles.stepDescription}>{activeStepMeta.description}</p>
        </header>

        {/* Validation / Processing Banners */}
        {validationError && (
          <div className={styles.errorBanner} role="alert" aria-live="assertive">
            <Icon name="alert-circle" size={18} aria-hidden="true" />
            <span>{validationError}</span>
          </div>
        )}

        {isCompiling && (
          <div className={styles.compilingBanner} role="status" aria-live="polite">
            <div className={styles.compilingStatus}>
              <Icon name="split" size={18} aria-hidden="true" />
              <span>{compilationStage || 'Preparing your PDF...'}</span>
            </div>
            <button
              type="button"
              className={styles.cancelCompileBtn}
              onClick={() => compileAbortRef.current?.abort()}
            >
              Cancel
            </button>
          </div>
        )}

        {/* Step 1: Type & Saved Profile */}
        {currentStep === 1 && (
          <div className={styles.stepBody}>
            <fieldset className={styles.fieldset}>
              <legend className={styles.srOnlyLegend}>Document type</legend>
              <div className={styles.taskTypeGrid} role="radiogroup" aria-label="Choose a document type">
                {TASK_TYPES.map((task) => {
                  const isSelected = selectedTaskType === task.id;

                  return (
                    <button
                      key={task.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      className={`${styles.taskTypeCard} ${isSelected ? styles.taskTypeSelected : ''}`}
                      onClick={() => handleTaskTypeSelect(task.id)}
                    >
                      <div className={styles.taskTypeIconWrapper}>
                        <Icon name={task.icon} size={20} aria-hidden="true" />
                      </div>
                      <div className={styles.taskTypeInfo}>
                        <span className={styles.taskTypeTitle}>{task.title}</span>
                        <span className={styles.taskTypeDesc}>{task.description}</span>
                      </div>
                      <div className={styles.radioVisual} aria-hidden="true">
                        {isSelected && <span className={styles.radioDot} />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className={styles.profileDivider}>
              <SmartAssignmentProfiles
                selectedProfileId={selectedProfileId}
                onSelectProfile={setSelectedProfileId}
                onProfilePreferencesApplied={handleProfileApplied}
                disabled={isCompiling}
              />
            </div>
          </div>
        )}

        {/* Step 2: Files */}
        {currentStep === 2 && (
          <SmartAssignmentImport
            items={files}
            onItemsChange={handleFilesChange}
            disabled={isCompiling}
          />
        )}

        {/* Step 3: Pages */}
        {currentStep === 3 && (
          <SmartAssignmentOrganize
            pages={pages}
            onPagesChange={handlePagesChange}
            files={files}
            onFilesChange={handleFilesChange}
          />
        )}

        {/* Step 4: Details */}
        {currentStep === 4 && (
          <SmartAssignmentDetails
            documentType={selectedTaskType}
            studentDetails={studentDetails}
            onStudentDetailsChange={(nextDetails) => {
              setStudentDetails(nextDetails);
              setHasCustomSettings(true);
              invalidateCompiledOutput();
            }}
            submissionRequirements={submissionRequirements}
            onSubmissionRequirementsChange={(nextReqs) => {
              setSubmissionRequirements(nextReqs);
              setHasCustomSettings(true);
              setDetailsFieldErrors({});
              invalidateCompiledOutput();
            }}
            fieldErrors={detailsFieldErrors}
          />
        )}

        {/* Step 5: Check */}
        {currentStep === 5 && (
          <SmartAssignmentChecks
            healthReport={healthReport}
            onNavigateToStep={(step) => goToStep(step)}
          />
        )}

        {/* Step 6: Download */}
        {currentStep === 6 && (
          <SmartAssignmentPreview
            pdfBlob={compiledPdfBlob}
            filename={
              healthReport?.checks?.find((c) => c.id === 'filename_pattern')?.measured ||
              'ParisarLekhan_Assignment.pdf'
            }
            metrics={healthReport?.metrics}
            selectedPageSize={submissionRequirements.preferredPageSize || 'A4'}
            warnings={healthReport?.checks || []}
            onNavigateToStep={(step) => goToStep(step)}
          />
        )}
      </div>

      {/* Consistent Navigation Footer */}
      <footer className={styles.navigationFooter}>
        <div className={styles.leftNavActions}>
          {currentStep > 1 && (
            <Button type="button" variant="outline" onClick={handleBack} size="md" disabled={isCompiling}>
              &larr; Back
            </Button>
          )}
          <button
            type="button"
            className={styles.startOverBtn}
            onClick={handleRequestReset}
            disabled={isCompiling}
          >
            Start over
          </button>
        </div>

        <div className={styles.rightNavActions}>
          {currentStep < WORKFLOW_STEPS.length && (
            <Button type="button" variant="primary" onClick={handleNext} size="md" disabled={isCompiling}>
              {isCompiling ? 'Preparing PDF...' : 'Continue \u2192'}
            </Button>
          )}
        </div>
      </footer>

      {/* Start Over Confirmation Modal */}
      {showResetWarning && (
        <div className={styles.modalBackdrop} role="alertdialog" aria-modal="true" aria-labelledby="reset-modal-title">
          <div className={styles.modalCard}>
            <div className={styles.modalIcon}>
              <Icon name="alert-circle" size={22} aria-hidden="true" />
            </div>
            <h3 id="reset-modal-title" className={styles.modalTitle}>
              Start over from Step 1?
            </h3>
            <p className={styles.modalText}>
              Starting over will clear your added files, page order, and details for this assignment. Your saved profiles
              and original files on your device are kept safe.
            </p>
            <div className={styles.modalActions}>
              <Button type="button" variant="outline" onClick={() => setShowResetWarning(false)} size="md">
                Keep working
              </Button>
              <button type="button" onClick={resetSession} className={styles.dangerSolidBtn}>
                Yes, start over
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
