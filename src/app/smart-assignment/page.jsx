import { SITE_CONFIG } from '@/config/site.js';
import { SmartAssignmentShell } from '@/components/operations/smart-assignment-shell.jsx';
import styles from './smart-assignment.module.css';

export const metadata = {
  title: `Smart Assignment — ${SITE_CONFIG.name}`,
  description: 'Assemble, prepare, and verify student homework, lab records, and project reports for submission entirely in your browser.',
};

export default function SmartAssignmentPage() {
  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.breadcrumbs}>
          <a href="/" className={styles.backLink}>
            &larr; Home
          </a>
          <span className={styles.separator}>/</span>
          <span className={styles.current}>Smart Assignment</span>
        </div>

        <div className={styles.headerContent}>
          <div className={styles.titleBadge}>
            <span>STUDENT SUBMISSION BUILDER</span>
          </div>
          <h1 className={styles.title}>Smart Assignment Workspace</h1>
          <p className={styles.subtitle}>
            Organize handwritten notes, scan photos, and problem set PDFs into a single, clean submission-ready PDF. All processing executes 100% locally in your browser.
          </p>
        </div>
      </header>

      <section className={styles.workspace} aria-label="Smart Assignment Workspace">
        <SmartAssignmentShell />
      </section>
    </article>
  );
}
