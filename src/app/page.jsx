import { SITE_CONFIG } from '@/config/site.js';
import { LIMITS } from '@/config/limits.js';
import { TOOLS_REGISTRY } from '@/config/tools.js';
import { ToolCard } from '@/components/common/tool-card.jsx';
import { Button } from '@/components/common/button.jsx';
import { Icon } from '@/components/common/icon.jsx';
import { MoonVisual } from '@/components/home/moon-visual.jsx';
import { Starfield } from '@/components/home/starfield.jsx';
import styles from './page.module.css';

export default function HomePage() {
  const supportedTools = TOOLS_REGISTRY.filter((tool) => tool.status === 'available');

  return (
    <div className={styles.page}>
      {/* 1. Cinematic Dark Hero Section */}
      <section className={styles.heroSection} aria-labelledby="hero-title">
        <Starfield />

        <div className={styles.heroContainer}>
          <div className={styles.heroContent}>
            {/* Editorial Eyebrow */}
            <div className={styles.heroEyebrow}>
              <span>STUDENT WORKSPACE</span>
            </div>

            {/* Editorial Headline */}
            <h1 id="hero-title" className={styles.heroTitle}>
              Your reliable<br />
              partner for<br />
              <em className={styles.editorialHighlight}>late nights</em> and<br />
              tight deadlines.
            </h1>

            {/* Subtitle / Product Value Prop */}
            <p className={styles.heroSubtitle}>
              When the clock is ticking, you don't have time for slow websites and a dozen open tabs. ParisarLekhan brings your essential document tools and Smart Assignment into one focused workspace—so you can prepare and organise documents with less friction.
            </p>

            {/* Primary & Secondary Call to Actions */}
            <div className={styles.heroActions}>
              <Button href="/smart-assignment" variant="primary" size="lg" className={styles.primaryCta}>
                Open Smart Assignment
              </Button>
              <Button href="#tools" variant="outline" size="lg" className={styles.secondaryCta}>
                Explore PDF Tools
              </Button>
            </div>

            {/* Brand Philosophy Statement & Verified Processing Information */}
            <div className={styles.heroMotto}>
              <span className={styles.mottoSymbol}>&#x25C8;</span>
              <span className={styles.mottoText}>Every phase has its light.</span>
              <span className={styles.mottoDivider}>&middot;</span>
              <span className={styles.mottoSub}>Local document processing &middot; No document uploads</span>
            </div>
          </div>

          {/* Detailed Moon Visual */}
          <div className={styles.heroVisual}>
            <MoonVisual />
          </div>
        </div>

        {/* Bottom subtle gradient taper transitioning from dark hero to clean light body */}
        <div className={styles.heroTaper} />
      </section>

      {/* 2. Supported Document Tools Section */}
      <section id="tools" className={styles.toolsSection} aria-labelledby="tools-heading">
        <div className={styles.container}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionPill}>WORKSPACE UTILITIES</div>
            <h2 id="tools-heading" className={styles.sectionTitle}>
              Document tools engineered for reliability
            </h2>
            <p className={styles.sectionSubtitle}>
              Single-purpose PDF utilities that execute directly inside your browser memory. No queues, no subscriptions, and zero file transfers.
            </p>
          </div>

          <div className={styles.toolsGrid}>
            {supportedTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>

          <div className={styles.allToolsLinkRow}>
            <Button href="/tools" variant="outline" size="md">
              View Tool Directory &amp; Status Specifications
              <Icon name="arrow-right" size={14} />
            </Button>
          </div>
        </div>
      </section>

      {/* 3. Three-Step How It Works Section */}
      <section className={styles.stepsSection} aria-labelledby="how-it-works-heading">
        <div className={styles.container}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionPill}>WORKFLOW</div>
            <h2 id="how-it-works-heading" className={styles.sectionTitle}>
              Simple, transparent, in-browser process
            </h2>
            <p className={styles.sectionSubtitle}>
              Three intentional steps from selection to finished output.
            </p>
          </div>

          <div className={styles.stepsGrid}>
            <div className={styles.stepCard}>
              <div className={styles.stepNumber}>01</div>
              <h3 className={styles.stepTitle}>Select or Drop Files</h3>
              <p className={styles.stepText}>
                Choose documents or drag them directly into the tool dropzone. Files are validated locally for signatures, corrupt streams, and size limits.
              </p>
            </div>

            <div className={styles.stepCard}>
              <div className={styles.stepNumber}>02</div>
              <h3 className={styles.stepTitle}>Configure &amp; Preview</h3>
              <p className={styles.stepText}>
                Set page ranges, rotate angles, adjust overlay text, or arrange document sequence. Visual thumbnails preview your changes before applying.
              </p>
            </div>

            <div className={styles.stepCard}>
              <div className={styles.stepNumber}>03</div>
              <h3 className={styles.stepTitle}>Process &amp; Save</h3>
              <p className={styles.stepText}>
                The client engine compiles your output in browser RAM. Verify before/after metrics and download your finished document immediately.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Privacy & Document-Handling Architecture */}
      <section className={styles.privacySection} aria-labelledby="privacy-heading">
        <div className={styles.container}>
          <div className={styles.privacyCard}>
            <div className={styles.privacyHeader}>
              <div className={styles.privacyBadge}>
                <Icon name="shield" size={18} />
                <span>Zero Server Upload Architecture</span>
              </div>
              <h2 id="privacy-heading" className={styles.privacyTitle}>
                Your documents never leave your machine
              </h2>
              <p className={styles.privacyDesc}>
                Most web-based PDF converters upload your confidential agreements, academic records, and identification documents to remote cloud servers. ParisarLekhan works differently.
              </p>
            </div>

            <div className={styles.privacyGrid}>
              <div className={styles.privacyFeature}>
                <div className={styles.featureIcon}>
                  <Icon name="lock" size={20} />
                </div>
                <h3 className={styles.featureTitle}>100% In-Memory Execution</h3>
                <p className={styles.featureText}>
                  File reading, stream decoding, and rendering occur in WebAssembly and browser memory via HTML5 Typed Arrays.
                </p>
              </div>

              <div className={styles.privacyFeature}>
                <div className={styles.featureIcon}>
                  <Icon name="shield" size={20} />
                </div>
                <h3 className={styles.featureTitle}>Zero Network Transmission</h3>
                <p className={styles.featureText}>
                  Your documents, filenames, and contents generate zero outgoing HTTP requests. Network isolation is verified in our test suites.
                </p>
              </div>

              <div className={styles.privacyFeature}>
                <div className={styles.featureIcon}>
                  <Icon name="check" size={20} />
                </div>
                <h3 className={styles.featureTitle}>Immediate Memory Disposal</h3>
                <p className={styles.featureText}>
                  Object URLs are revoked upon download, and canvas buffers are cleared immediately when tabs or tools close.
                </p>
              </div>
            </div>

            <div className={styles.privacyFooter}>
              <span>Want complete details?</span>
              <a href="/privacy" className={styles.privacyLink}>
                Read our full Privacy Policy &amp; Hosting Disclosures &rarr;
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Practical Use Cases Section */}
      <section className={styles.useCasesSection} aria-labelledby="usecases-heading">
        <div className={styles.container}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionPill}>APPLICATIONS</div>
            <h2 id="usecases-heading" className={styles.sectionTitle}>
              Designed for daily academic &amp; professional utility
            </h2>
            <p className={styles.sectionSubtitle}>
              Focused tools for situations where privacy, simplicity, and speed are essential.
            </p>
          </div>

          <div className={styles.useCasesGrid}>
            <div className={styles.useCaseCard}>
              <div className={styles.useCaseTag}>Students &amp; Researchers</div>
              <h3 className={styles.useCaseTitle}>Thesis, Coursework &amp; Lecture Notes</h3>
              <p className={styles.useCaseText}>
                Combine scanned handwritten assignments into organized PDFs, extract specific journal reference pages, and number project submissions cleanly.
              </p>
            </div>

            <div className={styles.useCaseCard}>
              <div className={styles.useCaseTag}>Professionals &amp; Freelancers</div>
              <h3 className={styles.useCaseTitle}>Invoices, Proposals &amp; Reports</h3>
              <p className={styles.useCaseText}>
                Resize documents to standard A4 or Letter sizes, convert image receipts into unified PDF packets, and apply confidential status stamps.
              </p>
            </div>

            <div className={styles.useCaseCard}>
              <div className={styles.useCaseTag}>Privacy-Sensitive Work</div>
              <h3 className={styles.useCaseTitle}>Financial &amp; Legal Records</h3>
              <p className={styles.useCaseText}>
                Organize bank statements, tax forms, and legal agreements without risking third-party data scraping or cloud storage exposures.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Short Brand Philosophy Section (Moon-Inspired) */}
      <section className={styles.philosophySection} aria-labelledby="philosophy-heading">
        <div className={styles.container}>
          <div className={styles.philosophyCard}>
            <div className={styles.philosophyAura} />
            <div className={styles.philosophyContent}>
              <div className={styles.philosophyPill}>
                <span>PHILOSOPHY</span>
              </div>
              <h2 id="philosophy-heading" className={styles.philosophyTitle}>
                Quiet guidance through every phase.
              </h2>
              <blockquote className={styles.philosophyQuote}>
                &ldquo;The moon changes its phases, yet never disappears. It continues to reflect light through every phase.&rdquo;
              </blockquote>
              <p className={styles.philosophyText}>
                Work is not always linear. Projects evolve, requirements shift, and documents pass through draft, review, and final release. ParisarLekhan is built to be a steady, quiet companion across each phase&mdash;resilient, dependable, and unobtrusive.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Operational Limits Transparency & FAQ Section */}
      <section id="faq" className={styles.faqSection} aria-labelledby="faq-heading">
        <div className={styles.container}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionPill}>BOUNDARIES &amp; FAQ</div>
            <h2 id="faq-heading" className={styles.sectionTitle}>
              Platform boundaries and common questions
            </h2>
            <p className={styles.sectionSubtitle}>
              Honest specifications on browser memory limits, encryption standards, and format handling.
            </p>
          </div>

          {/* Limits Metrics */}
          <div className={styles.limitsStats}>
            <div className={styles.statBox}>
              <span className={styles.statNum}>{Math.round(LIMITS.MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB</span>
              <span className={styles.statLabel}>Single File Limit</span>
            </div>
            <div className={styles.statBox}>
              <span className={styles.statNum}>{LIMITS.MAX_PAGE_COUNT}</span>
              <span className={styles.statLabel}>Max Document Pages</span>
            </div>
            <div className={styles.statBox}>
              <span className={styles.statNum}>{LIMITS.MAX_MERGE_FILE_COUNT}</span>
              <span className={styles.statLabel}>Batch Merge Limit</span>
            </div>
            <div className={styles.statBox}>
              <span className={styles.statNum}>100%</span>
              <span className={styles.statLabel}>In-Browser Memory</span>
            </div>
          </div>

          <div className={styles.faqList}>
            <div className={styles.faqItem}>
              <h3 className={styles.faqQuestion}>Why are password-protected PDFs rejected?</h3>
              <p className={styles.faqAnswer}>
                ParisarLekhan operates 100% inside your web browser. Standard ISO 32000-1 AES-256 encryption requires native cryptographic subsystems that cannot yet be reliably or safely executed in pure JavaScript without potential security flaws or heavy unverified binaries. We refuse to upload your password or document to an external cloud server to unlock it.
              </p>
            </div>

            <div className={styles.faqItem}>
              <h3 className={styles.faqQuestion}>Why did my compressed PDF not shrink in file size?</h3>
              <p className={styles.faqAnswer}>
                Unlike web tools that silently rasterize your vector pages into low-resolution pictures or fake their compression metrics, ParisarLekhan compares exact before-and-after bytes. In structural mode, if your document already uses optimized streams, resaving it cannot safely reduce it further. We honestly disclose when no savings are achieved rather than corrupting your file.
              </p>
            </div>

            <div className={styles.faqItem}>
              <h3 className={styles.faqQuestion}>What happens if my document exceeds 50 MB or 300 pages?</h3>
              <p className={styles.faqAnswer}>
                To prevent your browser tab from crashing due to memory limits, documents exceeding 50 MB or 300 pages are stopped at file intake. If you have a large book or research thesis, we recommend splitting it into chapters or using the Split PDF tool on smaller batches.
              </p>
            </div>

            <div className={styles.faqItem}>
              <h3 className={styles.faqQuestion}>Which browsers and devices are supported?</h3>
              <p className={styles.faqAnswer}>
                ParisarLekhan is designed for modern evergreen browsers with WebAssembly, Web Workers, and HTML5 Canvas support. This includes Google Chrome (v90+), Mozilla Firefox (v90+), Microsoft Edge (v90+), and Apple Safari (v15+) on desktop, tablet, and mobile devices.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Final Call to Action */}
      <section className={styles.ctaSection} aria-labelledby="cta-heading">
        <div className={styles.container}>
          <div className={styles.ctaCard}>
            <h2 id="cta-heading" className={styles.ctaTitle}>
              Ready to process your documents with quiet confidence?
            </h2>
            <p className={styles.ctaText}>
              No sign-up required. Select any tool to begin working immediately in your browser.
            </p>
            <div className={styles.ctaActions}>
              <Button href="#tools" variant="primary" size="lg" className={styles.primaryCta}>
                Open PDF Tools
                <Icon name="arrow-right" size={16} />
              </Button>
              <Button href="/feedback" variant="outline" size="lg" className={styles.ctaFeedbackBtn}>
                Share Beta Feedback
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
