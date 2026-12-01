# Beta Feedback & Issue Report Setup Guide

## 1. Environment Configuration (`NEXT_PUBLIC_BETA_FEEDBACK_URL`)

ParisarLekhan reads the feedback destination from `NEXT_PUBLIC_BETA_FEEDBACK_URL` (with fallback to `NEXT_PUBLIC_PILOT_FEEDBACK_URL`) in [src/config/site.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/config/site.js) and validates it via `resolvePilotFeedbackUrl` in [src/utils/feedback-helpers.js](file:///d:/OneDrive/Desktop/parisarlekhan/src/utils/feedback-helpers.js).

- **Owner-supplied Beta Form URL (`external-form` mode)**: `https://forms.gle/YDdbKAoACJeVnjWbA`
- **Owner-supplied Support Email (Not Anonymous)**: `feedback.devsaathilabs@gmail.com`
- **Override via `.env.local` / Hosting Dashboard**:
  - Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_BETA_FEEDBACK_URL=` to an `https://` Google Forms URL or verified JSON POST endpoint (leave blank in `.env.example`).
  - If `NEXT_PUBLIC_BETA_FEEDBACK_URL` and `NEXT_PUBLIC_PILOT_FEEDBACK_URL` are explicitly overridden with an empty string or an invalid/non-HTTPS URL, `/feedback` displays an honest configuration notice and falls back to the clearly labeled non-anonymous email option instead of pretending to submit.

---

## 2. Google Form Setup Requirements (Owner Checklist)

Before inviting students to submit feedback through the linked Google Form (`https://forms.gle/YDdbKAoACJeVnjWbA`), verify in Google Forms **Settings** and **Questions** that the form meets every requirement below:

1. **No File-Upload Question**: Do **not** include any file upload field (Google Forms file-upload fields force Google sign-in and risk students uploading confidential PDFs or personal documents).
2. **No Sign-In Required**: Under **Settings -> Responses -> Requires sign-in**, ensure *"Limit to 1 response"* is **OFF** (unless intentionally chosen and explicitly disclosed to students).
3. **Do Not Collect Email Addresses Automatically**: Under **Settings -> Responses -> Collect email addresses**, set to **Do not collect** so feedback remains genuinely anonymous.
4. **Optional Contact Field Only**: Include an optional short-answer field at the end labeled *"Optional contact permission & email/handle (leave blank for anonymous feedback)"* only for students who explicitly choose to be contacted.
5. **Clear Data Usage Disclosure**: Add a header note at the top of the Google Form explaining:
   - What information is collected (tool tested, device category, browser, task outcome, ratings, bug steps, suggestions).
   - How it will be used (improving compatibility and reliability before broader release).
   - Reminder never to paste document contents, filenames, roll numbers, or passwords.

---

## 3. Recommended Google Form Questions

- **Tool used** (dropdown / multiple choice, including `Smart Assignment` and individual PDF tools)
- **Device category** (`Android phone`, `iPhone`, `Tablet`, `Laptop`, `Desktop`)
- **Browser** (`Chrome`, `Safari`, `Edge`, `Firefox`, `Other`)
- **Task outcome** (`Completed`, `Partially completed`, `Failed`)
- **Ease-of-use rating** (`1` to `5`)
- **Output-quality rating** (`N/A` or `1` to `5`)
- **Problem description and reproduction steps** (paragraph)
- **Optional suggestion** (paragraph)
- **Optional contact permission / details** (short answer, strictly optional)
