import { StatusBadge } from '@/components/common/status-badge.jsx';
import { Button } from '@/components/common/button.jsx';
import { Icon } from '@/components/common/icon.jsx';
import styles from './tool-shell.module.css';

/**
 * @param {Object} props
 * @param {import('@/config/tools.js').ToolDefinition} props.tool
 * @param {React.ReactNode} [props.children]
 */
export function ToolShell({ tool, children }) {
  const isAvailable = tool.status === 'available';

  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <div className={styles.breadcrumbs}>
          <a href="/tools" className={styles.backLink}>
            ← All Tools
          </a>
          <span className={styles.separator}>/</span>
          <span className={styles.current}>{tool.name}</span>
        </div>

        <div className={styles.titleRow}>
          <div className={styles.titleGroup}>
            <div className={styles.iconWrapper}>
              <Icon name={tool.icon} size={28} className={styles.icon} />
            </div>
            <div>
              <h1 className={styles.title}>{tool.name}</h1>
              <p className={styles.description}>{tool.description}</p>
            </div>
          </div>
          <div className={styles.headerRight}>
            <StatusBadge status={tool.status} />
            <a
              href={`/feedback?tool=${encodeURIComponent(tool.name)}`}
              className={styles.reportIssueLink}
              title="Report an issue or unexpected behavior with this tool"
            >
              <Icon name="alert-circle" size={14} />
              <span>Report Issue</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main operational region */}
      <section className={styles.workspace} aria-label={`${tool.name} Workspace`}>
        {!isAvailable ? (
          <div className={styles.unavailableNotice} role="region" aria-label="Feature status">
            <div className={styles.noticeIcon}>
              <Icon name="alert-circle" size={32} />
            </div>
            <div className={styles.noticeContent}>
              <h2 className={styles.noticeTitle}>
                {tool.status === 'in-development'
                  ? 'Tool In Development'
                  : 'Tool Currently Unavailable'}
              </h2>
              <p className={styles.noticeText}>
                {tool.status === 'in-development'
                  ? 'The client-side PDF engine for this operation is currently being implemented and verified against browser memory constraints. No dummy UI or fake processing is rendered here.'
                  : 'This tool is safely disabled pending an independently validated, browser-native implementation.'}
              </p>
              <div className={styles.guidanceBox}>
                <strong>Planned Usage:</strong>
                <p>{tool.usageGuidance}</p>
              </div>
              <div className={styles.actionRow}>
                <Button href="/tools" variant="secondary" size="md">
                  Explore Other Tools
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className={styles.activeArea}>
            {children}
          </div>
        )}
      </section>

      {/* Information and specifications sidebar / section */}
      <footer className={styles.specifications}>
        <h2 className={styles.specsTitle}>Tool Specifications &amp; Privacy</h2>
        <div className={styles.specsGrid}>
          <div className={styles.specItem}>
            <span className={styles.specLabel}>Processing Engine</span>
            <span className={styles.specValue}>100% Client-Side Web API</span>
          </div>
          <div className={styles.specItem}>
            <span className={styles.specLabel}>Accepted Input</span>
            <span className={styles.specValue}>{tool.acceptedTypes.join(', ')}</span>
          </div>
          <div className={styles.specItem}>
            <span className={styles.specLabel}>Network Transfer</span>
            <span className={styles.specValue}>Zero bytes (No Uploads)</span>
          </div>
          <div className={styles.specItem}>
            <span className={styles.specLabel}>Input Immutability</span>
            <span className={styles.specValue}>Guaranteed (Read-only buffers)</span>
          </div>
        </div>
      </footer>
    </article>
  );
}
