import { SITE_CONFIG, buildPageMetadata } from '@/config/site.js';
import { COMPANY_PRODUCTS } from '@/config/products.js';
import { ResponsiveHeroBanner } from '@/components/ui/responsive-hero-banner.jsx';
import { ProductCard } from '@/components/home/product-card.jsx';
import { AudienceSection } from '@/components/home/audience-section.jsx';
import styles from './page.module.css';

export const metadata = {
  ...buildPageMetadata({
    title: 'DevSaathi Labs — Private, Browser-Based PDF Tools',
    description:
      'Private, browser-based PDF tools by DevSaathi Labs. Merge, split, compress, convert, and edit PDFs locally with zero uploads.',
    path: '/',
    ogImage: '/og-image.jpg',
  }),
  title: {
    absolute: 'DevSaathi Labs — Private, Browser-Based PDF Tools',
  },
};

export default function HomePage() {
  const availableProducts = COMPANY_PRODUCTS.filter(
    (item) => item.status === 'live' || item.status === 'available',
  );
  const isSingleProduct = availableProducts.length === 1;
  const hasAdditionalProducts = availableProducts.length > 1;

  const homeJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'DevSaathi Labs',
      url: SITE_CONFIG.canonicalUrl,
      logo: `${SITE_CONFIG.canonicalUrl}/logo.png`,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'DevSaathi Labs',
      url: SITE_CONFIG.canonicalUrl,
    },
  ];

  return (
    <div className={styles.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd) }}
      />
      {/* SECTION 1-4 — Header & Hero Banner */}
      <ResponsiveHeroBanner />

      {/* SECTION 5 — Product Discovery */}
      <section id="products" className={styles.productsSection} aria-labelledby="products-heading">
        <div className={styles.container}>
          <header className={styles.sectionHeader}>
            <span className={styles.sectionIndex}>OUR PRODUCTS</span>
            <h2 id="products-heading" className={styles.sectionTitle}>
              Tools that make everyday work simpler.
            </h2>
            <p className={styles.sectionCopy}>
              Practical digital products built for students and professionals.
            </p>
          </header>

          <div
            className={
              isSingleProduct ? styles.productCatalogFeatured : styles.productCatalogGrid
            }
          >
            {availableProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                variant={isSingleProduct ? 'featured' : 'grid'}
              />
            ))}
          </div>

          {/* Future Product Collection */}
          {!hasAdditionalProducts && (
            <div className={styles.futureCollection}>
              <h3 className={styles.futureHeading}>ParisarLekhan is just the first.</h3>
              <p className={styles.futureText}>
                More independent digital tools are in development.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* SECTION 7 — Audience */}
      <AudienceSection />

      {/* SECTION 8 — About & Company Philosophy */}
      <section id="about" className={styles.aboutSection} aria-labelledby="about-heading">
        <div className={styles.container}>
          <div className={styles.aboutInner}>
            <span className={styles.aboutEyebrow}>ABOUT DEVSAATHI LABS</span>
            <h2 id="about-heading" className={styles.aboutHeadline}>
              Technology should serve people.
            </h2>
            <p className={styles.aboutBody}>
              We build practical digital tools for students and professionals. Each product starts with an everyday task worth making easier. Our goal is simple: reduce unnecessary effort, save time, and make room for what matters.
            </p>
            <div className={styles.aboutSignatureRow}>
              <span className={styles.aboutAccentRule} aria-hidden="true" />
              <span className={styles.aboutSignature}>with you, with your dreams.</span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 9 — Contact (#contact) */}
      <section id="contact" className={styles.contactSection} aria-labelledby="contact-heading">
        <div className={styles.container}>
          <div className={styles.contactGrid}>
            <div className={styles.contactCopyCol}>
              <span className={styles.contactEyebrow}>Write directly to us.</span>
              <h2 id="contact-heading" className={styles.contactHeading}>
                Do you want tool for your problem/questions or feedback?
              </h2>
              <p className={styles.contactLead}>
                We&apos;d like to hear from you. Write directly to the DevSaathi Labs team.
              </p>
            </div>

            <div className={styles.contactActions}>
              <a href="/contact" className={styles.contactPrimaryBtn}>
                <span>Write directly to us &rarr;</span>
              </a>
              <a href={`mailto:${SITE_CONFIG.supportEmail}`} className={styles.contactEmail}>
                {SITE_CONFIG.supportEmail}
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
