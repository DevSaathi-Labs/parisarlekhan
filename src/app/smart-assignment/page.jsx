import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import { SmartAssignmentShell } from '@/components/operations/smart-assignment-shell.jsx';
import styles from './smart-assignment.module.css';

export const metadata = buildPageMetadata({
  title: `Smart Assignment — ${SITE_CONFIG.name}`,
  description: 'Assemble, prepare, and verify student homework, lab records, and project reports for submission entirely in your browser.',
  path: '/smart-assignment',
  ogImage: '/images/products/smart-assignment.png',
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
        <SmartAssignmentShell />
      </section>
    </article>
  );
}
