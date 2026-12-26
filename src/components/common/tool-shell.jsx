import { StatusBadge } from '@/components/common/status-badge.jsx';
import { Button } from '@/components/common/button.jsx';
import { Icon } from '@/components/common/icon.jsx';
import { ToolIcon } from '@/components/common/tool-icon.jsx';
import { ToolErrorBoundary } from '@/components/common/tool-error-boundary.jsx';
import { Breadcrumbs } from '@/components/common/breadcrumbs.jsx';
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

/**
 * Splits a benefit string like "Zero uploads: PDF bytes stay local."
 * into an emphasized lead-in heading and calm supporting sentence.
 */
function splitBenefitCopy(text) {
  if (typeof text !== 'string') return { lead: null, body: String(text || '') };
  const idx = text.indexOf(': ');
  if (idx > 0 && idx <= 56) {
    const lead = text.slice(0, idx).trim();
    const rawBody = text.slice(idx + 2).trim();
    const body = rawBody ? rawBody[0].toUpperCase() + rawBody.slice(1) : '';
    return { lead, body };
  }
  return { lead: null, body: text };
}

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
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: 'Tools', href: '/tools' },
            { label: tool.name },
          ]}
        />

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
              href="/tools/contact"
              className={styles.reportIssueLink}
              title="Contact ParisarLekhan support or report an issue with this tool"
            >
              <span>Report Issue</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main operational region */}
      <section className={styles.workspace} aria-label={`${tool.name} Workspace`}>
        {!isAvailable ? (
          <div className={styles.unavailableNotice} role="region" aria-label={`${tool.name} — Under development`}>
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

      {/* Concise editorial guide & related tools */}
      <footer className={styles.footerSections}>
        {seoContent && (
          <section aria-label={`${tool.name} Guide`} className={styles.guideGrid}>
            <div className={styles.guideColumn}>
              <div className={styles.guideHeadingGroup}>
                <span className={styles.guideEyebrowSteps}>Step by step</span>
                <h2 className={styles.guideTitle}>How to use {tool.name}</h2>
              </div>
              <ol className={styles.stepList}>
                {seoContent.steps.map((step, i) => (
                  <li key={i} className={styles.stepItem}>
                    <span className={styles.stepNumber} aria-hidden="true">
                      {i + 1}
                    </span>
                    <span className={styles.stepText}>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className={styles.guideColumn}>
              <div className={styles.guideHeadingGroup}>
                <span className={styles.guideEyebrowBenefits}>Key benefits</span>
                <h2 className={styles.guideTitle}>Why use {tool.name}</h2>
              </div>
              <ul className={styles.benefitList}>
                {seoContent.whyUse.map((point, i) => {
                  const { lead, body } = splitBenefitCopy(point);
                  return (
                    <li key={i} className={styles.benefitItem}>
                      <span className={styles.benefitIconWrap} aria-hidden="true">
                        <Icon name="check" size={14} className={styles.benefitIcon} />
                      </span>
                      <div className={styles.benefitCopy}>
                        {lead && <span className={styles.benefitLead}>{lead}</span>}
                        <span className={styles.benefitText}>{body}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        )}

        <nav aria-label="Related PDF Tools" className={styles.relatedSection}>
          <h2 className={styles.relatedTitle}>Related Tools</h2>
          <div className={styles.relatedGrid}>
            {getRelatedTools(tool).map((rel) => (
              <a
                key={rel.slug}
                href={`/tools/${rel.slug}`}
                className={styles.relatedLink}
              >
                {rel.name}
              </a>
            ))}
          </div>
        </nav>
      </footer>
    </article>
  );
}
