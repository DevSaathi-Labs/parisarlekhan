/**
 * @fileoverview Pure helpers for ParisarLekhan Beta Feedback & Issue Reporting:
 * - External destination URL validation (Google Form vs HTTPS endpoint vs unconfigured)
 * - Dual-path field definitions, character limits, input sanitization, and validation
 * - Minimal non-sensitive technical diagnostic context collection
 *
 * PRIVACY INVARIANT:
 * - Never collects or logs document filenames, PDF contents, passwords, cookies, or tokens.
 */

export const FEEDBACK_TEXT_LIMITS = Object.freeze({
  emailMax: 160,
  shortTextMax: 500,
  longTextMax: 1500,
});

export const EASE_RATINGS = Object.freeze([
  { value: '1', label: '1 — Very difficult' },
  { value: '2', label: '2 — Difficult' },
  { value: '3', label: '3 — Okay' },
  { value: '4', label: '4 — Easy' },
  { value: '5', label: '5 — Very easy' },
]);

export const USE_AGAIN_OPTIONS = Object.freeze([
  { value: 'yes', label: 'Yes' },
  { value: 'maybe', label: 'Maybe' },
  { value: 'no', label: 'No' },
]);

export const ISSUE_CATEGORIES = Object.freeze([
  'File upload',
  'File validation',
  'PDF processing',
  'Conversion quality',
  'Download',
  'Page organisation',
  'Mobile layout',
  'Performance',
  'Other',
]);

export const ISSUE_SEVERITIES = Object.freeze([
  { value: 'Minor', label: 'Minor', description: 'Small inconvenience' },
  { value: 'Moderate', label: 'Moderate', description: 'Feature works with difficulty' },
  { value: 'Major', label: 'Major', description: 'Important functionality is affected' },
  { value: 'Critical', label: 'Critical', description: 'Data loss, corrupted output or application failure' },
]);

export const ISSUE_FREQUENCIES = Object.freeze([
  'Every time',
  'Sometimes',
  'Happened once',
  'Not sure',
]);

/**
 * Resolves and validates the external feedback destination.
 * Distinguishes Google Form page URLs (requiring manual user submit in new tab)
 * from direct JSON submission endpoints and missing/malformed URLs.
 *
 * @param {string | null | undefined} rawUrl
 * @returns {{
 *   isConfigured: boolean,
 *   mode: 'external-form' | 'endpoint' | 'unconfigured',
 *   url: string | null,
 *   reason: 'configured' | 'missing' | 'malformed'
 * }}
 */
export function resolvePilotFeedbackUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return {
      isConfigured: false,
      mode: 'unconfigured',
      url: null,
      reason: 'missing',
    };
  }

  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname || !parsed.hostname.includes('.')) {
      return {
        isConfigured: false,
        mode: 'unconfigured',
        url: null,
        reason: 'malformed',
      };
    }

    const host = parsed.hostname.toLowerCase();
    const isGoogleFormPage =
      host === 'forms.gle' ||
      (host === 'docs.google.com' && parsed.pathname.includes('/forms/') && !parsed.pathname.endsWith('/formResponse'));

    return {
      isConfigured: true,
      mode: isGoogleFormPage ? 'external-form' : 'endpoint',
      url: parsed.toString(),
      reason: 'configured',
    };
  } catch {
    return {
      isConfigured: false,
      mode: 'unconfigured',
      url: null,
      reason: 'malformed',
    };
  }
}

/**
 * Strips control characters, HTML angle brackets, and caps length for safe rendering and transport.
 *
 * @param {unknown} rawValue
 * @param {number} [maxLength=FEEDBACK_TEXT_LIMITS.longTextMax]
 * @returns {string}
 */
export function sanitizeFeedbackText(rawValue, maxLength = FEEDBACK_TEXT_LIMITS.longTextMax) {
  if (typeof rawValue !== 'string') return '';
  const cleaned = rawValue
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/[<>]/g, '')
    .trim();
  return cleaned.slice(0, maxLength);
}

/**
 * Validates optional contact email format cleanly.
 *
 * @param {string} email
 * @returns {boolean}
 */
export function isValidOptionalEmail(email) {
  if (typeof email !== 'string' || !email.trim()) return true;
  const trimmed = email.trim();
  if (trimmed.length > FEEDBACK_TEXT_LIMITS.emailMax) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

/**
 * Builds a safe mailto: URI for optional non-anonymous support contact.
 *
 * @param {string} email
 * @param {string} [subject='']
 * @param {string} [body='']
 * @returns {string | null}
 */
export function buildSupportMailtoHref(email, subject = '', body = '') {
  if (typeof email !== 'string') return null;
  const trimmed = email.trim();
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return null;
  }

  const params = new URLSearchParams();
  if (subject) params.set('subject', subject);
  if (body) params.set('body', body);
  const query = params.toString();
  return query ? `mailto:${trimmed}?${query}` : `mailto:${trimmed}`;
}

/**
 * Reliably parses browser family and version from User-Agent without collecting PII.
 *
 * @param {string} [userAgent='']
 * @returns {string}
 */
export function detectBrowserFromUA(userAgent = '') {
  const ua = String(userAgent);
  if (!ua) return 'Not available';

  const edge = ua.match(/Edg(?:A|iOS)?\/(\d+(?:\.\d+)?)/i);
  if (edge) return `Edge ${edge[1]}`;

  const firefox = ua.match(/Firefox\/(\d+(?:\.\d+)?)/i);
  if (firefox) return `Firefox ${firefox[1]}`;

  const chrome = ua.match(/(?:Chrome|CriOS)\/(\d+(?:\.\d+)?)/i);
  if (chrome && !/Edg/i.test(ua)) return `Chrome ${chrome[1]}`;

  const safariVersion = ua.match(/Version\/(\d+(?:\.\d+)?).*Safari/i);
  if (safariVersion && !/Chrome|CriOS/i.test(ua)) return `Safari ${safariVersion[1]}`;

  if (/Safari/i.test(ua) && !/Chrome|CriOS/i.test(ua)) return 'Safari';
  return 'Other browser';
}

/**
 * Infers operating system category from User-Agent.
 *
 * @param {string} [userAgent='']
 * @returns {string}
 */
export function detectOsCategoryFromUA(userAgent = '') {
  const ua = String(userAgent);
  if (!ua) return 'Not available';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows NT/i.test(ua)) return 'Windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/CrOS/i.test(ua)) return 'ChromeOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Other OS';
}

/**
 * Infers broad device category from User-Agent and viewport width.
 *
 * @param {string} [userAgent='']
 * @param {number} [viewportWidth=0]
 * @returns {string}
 */
export function detectDeviceCategoryFromUA(userAgent = '', viewportWidth = 0) {
  const ua = String(userAgent).toLowerCase();
  if (/iphone/.test(ua)) return 'iPhone';
  if (/ipad|tablet/.test(ua)) return 'Tablet';
  if (/android/.test(ua)) {
    return /mobile/.test(ua) ? 'Android phone' : 'Tablet';
  }
  if (viewportWidth > 0 && viewportWidth < 768) return 'Mobile phone';
  if (viewportWidth >= 768 && viewportWidth <= 1024) return 'Tablet / Small laptop';
  if (/macintosh|windows|linux|cros/.test(ua) || viewportWidth > 1024) return 'Laptop / Desktop';
  return 'Not available';
}

/**
 * Collects minimal, non-sensitive diagnostic context strictly excluding filenames,
 * PDF text, passwords, cookies, tokens, and browsing history.
 *
 * @param {Object} [params]
 * @param {string} [params.appVersion='0.1.0']
 * @param {string} [params.userAgent]
 * @param {number} [params.viewportWidth]
 * @param {number} [params.viewportHeight]
 * @param {string} [params.toolRoute='/feedback']
 * @param {string} [params.timestamp]
 */
export function collectTechnicalContext({
  appVersion = '0.1.0',
  userAgent,
  viewportWidth,
  viewportHeight,
  toolRoute = '/feedback',
  timestamp,
} = {}) {
  const ua =
    userAgent !== undefined
      ? userAgent
      : typeof navigator !== 'undefined'
      ? navigator.userAgent || ''
      : '';
  const vw =
    viewportWidth !== undefined
      ? viewportWidth
      : typeof window !== 'undefined'
      ? window.innerWidth || 0
      : 0;
  const vh =
    viewportHeight !== undefined
      ? viewportHeight
      : typeof window !== 'undefined'
      ? window.innerHeight || 0
      : 0;

  return Object.freeze({
    appVersion,
    browser: detectBrowserFromUA(ua),
    osCategory: detectOsCategoryFromUA(ua),
    deviceCategory: detectDeviceCategoryFromUA(ua, vw),
    viewport: vw > 0 && vh > 0 ? `${vw}x${vh}px` : 'Not available',
    toolRoute: typeof toolRoute === 'string' && toolRoute.startsWith('/') ? toolRoute : '/feedback',
    timestamp: timestamp || new Date().toISOString(),
  });
}

/**
 * Validates fields for either 'feedback' or 'issue' submission paths
 * using straightforward student-friendly error messages.
 *
 * @param {'feedback' | 'issue'} mode
 * @param {Record<string, any>} values
 * @returns {{ isValid: boolean, errors: Record<string, string> }}
 */
export function validateBetaForm(mode, values = {}) {
  const errors = {};

  if (mode === 'feedback') {
    if (!String(values.toolUsed || '').trim()) {
      errors.toolUsed = 'Please choose the tool you used.';
    }
    const ratingNum = Number(values.easeRating);
    if (!values.easeRating || !Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      errors.easeRating = 'Please select an ease-of-use rating from 1 to 5.';
    }
    if (!String(values.wouldUseAgain || '').trim()) {
      errors.wouldUseAgain = 'Please let us know if you would use this tool again.';
    }

    const hasWrittenNote =
      String(values.workedWell || '').trim() ||
      String(values.couldImprove || '').trim() ||
      String(values.suggestions || '').trim();
    if (!hasWrittenNote) {
      errors.workedWell = 'Please share at least one note about what worked well, what to improve, or a suggestion.';
    }

    if (String(values.workedWell || '').length > FEEDBACK_TEXT_LIMITS.longTextMax) {
      errors.workedWell = `Please keep this response under ${FEEDBACK_TEXT_LIMITS.longTextMax} characters.`;
    }
    if (String(values.couldImprove || '').length > FEEDBACK_TEXT_LIMITS.longTextMax) {
      errors.couldImprove = `Please keep this response under ${FEEDBACK_TEXT_LIMITS.longTextMax} characters.`;
    }
    if (String(values.suggestions || '').length > FEEDBACK_TEXT_LIMITS.longTextMax) {
      errors.suggestions = `Please keep this response under ${FEEDBACK_TEXT_LIMITS.longTextMax} characters.`;
    }
  } else if (mode === 'issue') {
    if (!String(values.toolAffected || '').trim()) {
      errors.toolAffected = 'Please choose the affected tool.';
    }
    if (!ISSUE_CATEGORIES.includes(values.issueCategory)) {
      errors.issueCategory = 'Please select an issue category.';
    }
    if (!ISSUE_SEVERITIES.some((s) => s.value === values.severity)) {
      errors.severity = 'Please select how severe this issue was.';
    }
    if (!String(values.whatHappened || '').trim()) {
      errors.whatHappened = 'Please explain what happened.';
    } else if (String(values.whatHappened || '').length > FEEDBACK_TEXT_LIMITS.longTextMax) {
      errors.whatHappened = `Please keep this description under ${FEEDBACK_TEXT_LIMITS.longTextMax} characters.`;
    }
    if (String(values.expectedBehaviour || '').length > FEEDBACK_TEXT_LIMITS.longTextMax) {
      errors.expectedBehaviour = `Please keep this field under ${FEEDBACK_TEXT_LIMITS.longTextMax} characters.`;
    }
    if (String(values.actualBehaviour || '').length > FEEDBACK_TEXT_LIMITS.longTextMax) {
      errors.actualBehaviour = `Please keep this field under ${FEEDBACK_TEXT_LIMITS.longTextMax} characters.`;
    }
    if (String(values.stepsToReproduce || '').length > FEEDBACK_TEXT_LIMITS.longTextMax) {
      errors.stepsToReproduce = `Please keep reproduction steps under ${FEEDBACK_TEXT_LIMITS.longTextMax} characters.`;
    }
  } else {
    errors.mode = 'Please check this field.';
  }

  if (!isValidOptionalEmail(values.contactEmail || '')) {
    errors.contactEmail = 'Please check this field. Enter a valid email address or leave it blank.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Formats structured sanitized report + diagnostic context into non-sensitive plain text.
 *
 * @param {'feedback' | 'issue'} mode
 * @param {Record<string, any>} values
 * @param {ReturnType<typeof collectTechnicalContext>} context
 * @returns {string}
 */
export function formatBetaReport(mode, values = {}, context) {
  const email = sanitizeFeedbackText(values.contactEmail, FEEDBACK_TEXT_LIMITS.emailMax);
  const contactLine = email
    ? `Optional Follow-up Email (user chose to include — non-anonymous): ${email}`
    : 'Contact: Not provided (default anonymous mode)';

  const headerLines = [
    mode === 'issue' ? 'ParisarLekhan Issue Report' : 'ParisarLekhan Beta Feedback',
    '----------------------------------------',
  ];

  const bodyLines =
    mode === 'issue'
      ? [
          `Tool Affected: ${sanitizeFeedbackText(values.toolAffected, 120) || 'Not specified'}`,
          `Issue Category: ${sanitizeFeedbackText(values.issueCategory, 120) || 'Not specified'}`,
          `Severity: ${sanitizeFeedbackText(values.severity, 60) || 'Not specified'}`,
          `Frequency: ${sanitizeFeedbackText(values.frequency, 60) || 'Not specified'}`,
          '',
          'What Happened:',
          sanitizeFeedbackText(values.whatHappened) || 'N/A',
          '',
          'Expected Behaviour:',
          sanitizeFeedbackText(values.expectedBehaviour) || 'Not provided',
          '',
          'Actual Behaviour:',
          sanitizeFeedbackText(values.actualBehaviour) || 'Not provided',
          '',
          'Steps to Reproduce:',
          sanitizeFeedbackText(values.stepsToReproduce) || 'Not provided',
        ]
      : [
          `Tool Used: ${sanitizeFeedbackText(values.toolUsed, 120) || 'Not specified'}`,
          `Ease-of-Use Rating: ${values.easeRating || 'Not specified'} / 5`,
          `Would Use Again: ${sanitizeFeedbackText(values.wouldUseAgain, 40) || 'Not specified'}`,
          '',
          'What Worked Well:',
          sanitizeFeedbackText(values.workedWell) || 'Not provided',
          '',
          'What Could Be Improved:',
          sanitizeFeedbackText(values.couldImprove) || 'Not provided',
          '',
          'Optional Suggestions:',
          sanitizeFeedbackText(values.suggestions) || 'None',
        ];

  const tech = context || collectTechnicalContext();
  const contextLines = [
    '',
    contactLine,
    '',
    'Technical Context (automatic, non-sensitive):',
    `- App Version: ${tech.appVersion}`,
    `- Browser: ${tech.browser}`,
    `- OS: ${tech.osCategory}`,
    `- Device: ${tech.deviceCategory}`,
    `- Viewport: ${tech.viewport}`,
    `- Route: ${tech.toolRoute}`,
    `- Timestamp: ${tech.timestamp}`,
    '',
    'Privacy Note: No documents, filenames, PDF contents, passwords, or cookies are included.',
  ];

  return [...headerLines, ...bodyLines, ...contextLines].join('\n');
}

/**
 * Builds the non-sensitive structured payload sent to a verified endpoint or transport callback.
 *
 * @param {'feedback' | 'issue'} mode
 * @param {Record<string, any>} values
 * @param {ReturnType<typeof collectTechnicalContext>} [context]
 * @returns {Record<string, any>}
 */
export function buildBetaSubmissionPayload(mode, values = {}, context) {
  const tech = context || collectTechnicalContext();
  const contactEmail = sanitizeFeedbackText(values.contactEmail, FEEDBACK_TEXT_LIMITS.emailMax);

  const base = {
    type: mode === 'issue' ? 'issue' : 'feedback',
    contactEmail: contactEmail || null,
    isAnonymous: !contactEmail,
    technicalContext: {
      appVersion: tech.appVersion,
      browser: tech.browser,
      osCategory: tech.osCategory,
      deviceCategory: tech.deviceCategory,
      viewport: tech.viewport,
      toolRoute: tech.toolRoute,
      timestamp: tech.timestamp,
    },
  };

  if (mode === 'issue') {
    return {
      ...base,
      toolAffected: sanitizeFeedbackText(values.toolAffected, 120),
      issueCategory: sanitizeFeedbackText(values.issueCategory, 120),
      whatHappened: sanitizeFeedbackText(values.whatHappened),
      expectedBehaviour: sanitizeFeedbackText(values.expectedBehaviour),
      actualBehaviour: sanitizeFeedbackText(values.actualBehaviour),
      stepsToReproduce: sanitizeFeedbackText(values.stepsToReproduce),
      frequency: sanitizeFeedbackText(values.frequency, 60),
      severity: sanitizeFeedbackText(values.severity, 60),
    };
  }

  return {
    ...base,
    toolUsed: sanitizeFeedbackText(values.toolUsed, 120),
    easeRating: Number(values.easeRating) || null,
    workedWell: sanitizeFeedbackText(values.workedWell),
    couldImprove: sanitizeFeedbackText(values.couldImprove),
    wouldUseAgain: sanitizeFeedbackText(values.wouldUseAgain, 40),
    suggestions: sanitizeFeedbackText(values.suggestions),
  };
}

/**
 * Orchestrates validated submission across HTTPS endpoints, injected transports,
 * external Google Forms, or unconfigured destinations while blocking duplicate submits.
 *
 * @param {Object} options
 * @param {'feedback' | 'issue'} options.mode
 * @param {Record<string, any>} options.values
 * @param {ReturnType<typeof resolvePilotFeedbackUrl>} [options.destination]
 * @param {ReturnType<typeof collectTechnicalContext>} [options.context]
 * @param {(payload: any, reportText: string) => Promise<any>} [options.onSubmitFeedback]
 * @param {typeof fetch} [options.fetchImpl]
 * @param {(text: string) => Promise<boolean>} [options.copyToClipboard]
 * @param {(url: string) => boolean} [options.openExternalUrl]
 * @param {{ current: boolean }} [options.inFlightRef]
 * @returns {Promise<{ status: 'validation-error' | 'duplicate-blocked' | 'unconfigured' | 'external-opened' | 'external-blocked' | 'submitted' | 'error', errors?: Record<string, string>, reportText?: string, copied?: boolean, errorMessage?: string }>}
 */
export async function executeBetaSubmission({
  mode,
  values,
  destination = null,
  context = null,
  onSubmitFeedback = null,
  fetchImpl = typeof fetch === 'function' ? fetch : null,
  copyToClipboard = null,
  openExternalUrl = null,
  inFlightRef = null,
}) {
  if (inFlightRef && inFlightRef.current) {
    return { status: 'duplicate-blocked' };
  }

  const validation = validateBetaForm(mode, values);
  if (!validation.isValid) {
    return { status: 'validation-error', errors: validation.errors };
  }

  const resolved = destination || resolvePilotFeedbackUrl(null);
  if (!onSubmitFeedback && !resolved.isConfigured) {
    return { status: 'unconfigured' };
  }

  const reportText = formatBetaReport(mode, values, context);
  const payload = buildBetaSubmissionPayload(mode, values, context);

  if (inFlightRef) {
    inFlightRef.current = true;
  }

  try {
    if (typeof onSubmitFeedback === 'function') {
      await onSubmitFeedback(payload, reportText);
      return { status: 'submitted', reportText };
    }

    if (resolved.mode === 'endpoint' && resolved.url) {
      if (typeof fetchImpl !== 'function') {
        throw new Error('Submission transport unavailable.');
      }
      const response = await fetchImpl(resolved.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response || !response.ok) {
        throw new Error(`Submission rejected with status ${response?.status || 'unknown'}`);
      }
      return { status: 'submitted', reportText };
    }

    if (resolved.mode === 'external-form' && resolved.url) {
      const copied = typeof copyToClipboard === 'function' ? await copyToClipboard(reportText) : false;
      const opened = typeof openExternalUrl === 'function' ? Boolean(openExternalUrl(resolved.url)) : false;
      return {
        status: opened ? 'external-opened' : 'external-blocked',
        reportText,
        copied,
      };
    }

    return { status: 'unconfigured' };
  } catch {
    return {
      status: 'error',
      reportText,
      errorMessage: "We couldn't submit your feedback. Please try again.",
    };
  } finally {
    if (inFlightRef) {
      inFlightRef.current = false;
    }
  }
}
