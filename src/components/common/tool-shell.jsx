import { StatusBadge } from '@/components/common/status-badge.jsx';
import { Button } from '@/components/common/button.jsx';
import { Icon } from '@/components/common/icon.jsx';
import { ToolIcon } from '@/components/common/tool-icon.jsx';
import { ToolErrorBoundary } from '@/components/common/tool-error-boundary.jsx';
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
            <ToolIcon tool={tool} variant="header" />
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
          <div className={styles.unavailableNotice} role="region" aria-label={`${tool.name} — Under development`}>
            <div className={styles.noticeIcon}>
              <Icon name="alert-circle" size={32} />
            </div>
            <div className={styles.noticeContent}>
              <h2 className={styles.noticeTitle}>Under development</h2>
              <p className={styles.noticeText}>
                {tool.usageGuidance || 'This tool is under development and is not available in the pilot.'}
              </p>
              <div className={styles.actionRow}>
                <Button href="/tools" variant="secondary" size="md">
                  Explore Available Tools
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className={styles.activeArea}>
            <ToolErrorBoundary toolName={tool.name}>
              {children}
            </ToolErrorBoundary>
          </div>
        )}
      </section>

      {/* Information and specifications sidebar / section */}
      <footer className={styles.specifications}>
        <h2 className={styles.specsTitle}>Tool Specifications &amp; Privacy</h2>
        <div className={styles.specsGrid}>
          <div className={styles.specItem}>
            <span className={styles.specLabel}>Processing Engine</span>
            <span className={styles.specValue}>{tool.processingCapability || 'Client-Side Browser Engine'}</span>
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
            <span className={styles.specLabel}>Source Files</span>
            <span className={styles.specValue}>Read-only (originals never modified)</span>
          </div>
        </div>
      </footer>
    </article>
  );
}
