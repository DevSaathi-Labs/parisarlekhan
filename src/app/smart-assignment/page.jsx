import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import { SmartAssignmentShell } from '@/components/operations/smart-assignment-shell.jsx';
import { ToolErrorBoundary } from '@/components/common/tool-error-boundary.jsx';
import styles from './smart-assignment.module.css';

export const metadata = buildPageMetadata({
  title: 'Smart Assignment',
  description: 'Assemble, reorder, format, and verify student homework, lab records, and project PDFs for submission directly in your browser.',
  path: '/smart-assignment',
  ogImage: '/og-image.jpg',
});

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
          <h1 className={styles.title}>Prepare your assignment.</h1>
          <p className={styles.subtitle}>
            Combine your PDFs and photos, organise pages, and check your document before downloading.
          </p>
        </div>
      </header>

      <section className={styles.workspace} aria-label="Smart Assignment Workspace">
        <ToolErrorBoundary toolName="Smart Assignment">
          <SmartAssignmentShell />
        </ToolErrorBoundary>
      </section>
    </article>
  );
}
