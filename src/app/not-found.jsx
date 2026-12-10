import { SITE_CONFIG } from '@/config/site.js';
import { Button } from '@/components/common/button.jsx';
import { Icon } from '@/components/common/icon.jsx';
import styles from './not-found.module.css';

export const metadata = {
  title: 'Page Not Found',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <div className={styles.iconWrapper}>
          <Icon name="alert-circle" size={40} />
        </div>
        <span className={styles.statusCode}>404</span>
        <h1 className={styles.title}>Page Not Found</h1>
        <p className={styles.description}>
          The requested tool or page does not exist or may have been relocated.
        </p>
        <div className={styles.actions}>
          <Button href="/" variant="primary" size="md">
            Return to Homepage
          </Button>
          <Button href="/tools" variant="secondary" size="md">
            Browse All Tools
          </Button>
        </div>
      </div>
    </div>
  );
}
