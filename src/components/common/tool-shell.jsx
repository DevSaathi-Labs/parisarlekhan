import { StatusBadge } from '@/components/common/status-badge.jsx';
import { Button } from '@/components/common/button.jsx';
import { Icon } from '@/components/common/icon.jsx';
import { ToolIcon } from '@/components/common/tool-icon.jsx';
import { ToolErrorBoundary } from '@/components/common/tool-error-boundary.jsx';
import { TOOLS_REGISTRY, getToolBySlug } from '@/config/tools.js';
import { TOOL_SEO_CONTENT } from '@/config/tool-seo-content.js';
import styles from './tool-shell.module.css';

const RELATED_TOOL_SLUGS = Object.freeze({
  'merge-pdf': ['split-pdf', 'organize-pdf', 'compress-pdf', 'rotate-pdf'],
  'split-pdf': ['merge-pdf', 'extract-pages', 'remove-pages', 'organize-pdf'],
  'organize-pdf': ['merge-pdf', 'split-pdf', 'remove-pages', 'rotate-pdf'],
  'extract-pages': ['split-pdf', 'remove-pages', 'organize-pdf', 'merge-pdf'],
  'remove-pages': ['organize-pdf', 'extract-pages', 'split-pdf', 'merge-pdf'],
  'rotate-pdf': ['organize-pdf', 'crop-pdf', 'resize-pdf', 'merge-pdf'],
  'crop-pdf': ['resize-pdf', 'rotate-pdf', 'edit-pdf', 'compress-pdf'],
  'resize-pdf': ['crop-pdf', 'compress-pdf', 'rotate-pdf', 'merge-pdf'],
  'compress-pdf': ['pdf-to-jpg', 'resize-pdf', 'merge-pdf', 'jpg-to-pdf'],
  'add-page-numbers': ['add-watermark', 'edit-pdf', 'organize-pdf', 'merge-pdf'],
  'add-watermark': ['add-page-numbers', 'edit-pdf', 'compress-pdf', 'merge-pdf'],
  'edit-pdf': ['add-watermark', 'add-page-numbers', 'crop-pdf', 'merge-pdf'],
  'pdf-to-jpg': ['pdf-to-png', 'compress-pdf', 'jpg-to-pdf', 'pdf-to-word'],
  'pdf-to-png': ['pdf-to-jpg', 'jpg-to-pdf', 'compress-pdf', 'pdf-to-word'],
  'jpg-to-pdf': ['scan-to-pdf', 'pdf-to-jpg', 'compress-pdf', 'merge-pdf'],
  'scan-to-pdf': ['jpg-to-pdf', 'compress-pdf', 'edit-pdf', 'pdf-to-word'],
  'pdf-to-word': ['pdf-to-powerpoint', 'pdf-to-excel', 'html-to-pdf', 'compress-pdf'],
  'pdf-to-powerpoint': ['pdf-to-word', 'pdf-to-excel', 'pdf-to-jpg', 'compress-pdf'],
  'pdf-to-excel': ['pdf-to-word', 'pdf-to-powerpoint', 'extract-pages', 'compress-pdf'],
  'html-to-pdf': ['pdf-to-word', 'merge-pdf', 'compress-pdf', 'add-page-numbers'],
});

function getRelatedTools(tool) {
  const mapped = (RELATED_TOOL_SLUGS[tool.slug] || [])
    .map((slug) => getToolBySlug(slug))
    .filter((t) => t && t.status === 'available' && t.slug !== tool.slug);
  if (mapped.length >= 3) return mapped.slice(0, 4);
  const fallback = TOOLS_REGISTRY.filter(
    (t) => t.status === 'available' && t.slug !== tool.slug && !mapped.some((m) => m.slug === t.slug)
  );
  return [...mapped, ...fallback].slice(0, 4);
}

/**
 * @param {Object} props
 * @param {import('@/config/tools.js').ToolDefinition} props.tool
 * @param {React.ReactNode} [props.children]
 */
export function ToolShell({ tool, children }) {
  const isAvailable = tool.status === 'available';
  const seoContent = isAvailable ? TOOL_SEO_CONTENT[tool.slug] : null;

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

        <nav aria-label="Related PDF Tools" style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)' }}>
          <h2 className={styles.specsTitle}>Related Tools</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.5rem' }}>
            {getRelatedTools(tool).map((rel) => (
              <a
                key={rel.slug}
                href={`/tools/${rel.slug}`}
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                }}
              >
                {rel.name} Tool
              </a>
            ))}
          </div>
        </nav>

        {seoContent && (
          <section
            aria-label={`${tool.name} Guide and FAQ`}
            style={{
              marginTop: '1.75rem',
              paddingTop: '1.25rem',
              borderTop: '1px solid var(--color-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
              lineHeight: 1.65,
              color: 'var(--color-text-muted)',
              fontSize: '0.9375rem',
            }}
          >
            <div>
              <h2 className={styles.specsTitle}>About {tool.name}</h2>
              <p>{seoContent.intro}</p>
            </div>

            <div>
              <h2 className={styles.specsTitle}>How to {tool.name}</h2>
              <ol style={{ paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {seoContent.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>

            <div>
              <h2 className={styles.specsTitle}>Why use {tool.name}</h2>
              <ul style={{ paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {seoContent.whyUse.map((point, i) => (
                  <li key={i}>{point}</li>
                ))}
              </ul>
            </div>

            {seoContent.limitsNote && (
              <div>
                <h2 className={styles.specsTitle}>Limits &amp; Compatibility</h2>
                <p>{seoContent.limitsNote}</p>
              </div>
            )}

            <div>
              <h2 className={styles.specsTitle}>Frequently Asked Questions</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginTop: '0.5rem' }}>
                {seoContent.faqs.map((faq, i) => (
                  <div key={i}>
                    <h3 style={{ fontSize: '0.975rem', fontWeight: 600, color: 'var(--color-text-main)', marginBottom: '0.2rem' }}>
                      {faq.q}
                    </h3>
                    <p>{faq.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </footer>
    </article>
  );
}
