import { SITE_CONFIG } from '@/config/site.js';
import { COMPANY_PRODUCTS } from '@/config/products.js';
import { ResponsiveHeroBanner } from '@/components/ui/responsive-hero-banner.jsx';
import { ProductCard } from '@/components/home/product-card.jsx';
import { AudienceSection } from '@/components/home/audience-section.jsx';
import styles from './page.module.css';

export const metadata = {
  title: {
    absolute: 'DevSaathi Labs — with you, with your dreams.',
  },
  description:
    'At DevSaathi Labs, we build digital tools that make everyday tasks easier, save you time, and help you focus on what matters most.',
};

export default function HomePage() {
  const availableProducts = COMPANY_PRODUCTS.filter(
    (item) => item.status === 'live' || item.status === 'available',
  );
  const isSingleProduct = availableProducts.length === 1;
  const hasAdditionalProducts = availableProducts.length > 1;

  return (
    <div className={styles.page}>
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
            <span className={styles.aboutEyebrow}>ABOUT</span>
            <h2 id="about-heading" className={styles.aboutHeadline}>
              Technology should serve people.
            </h2>
            <p className={styles.aboutBody}>
              Useful software removes unnecessary complexity, saves time, and lets you focus on what matters.
            </p>
            <div className={styles.aboutSignatureRow}>
              <span className={styles.aboutAccentRule} aria-hidden="true" />
              <span className={styles.aboutSignature}>with you, with your dreams.</span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 9 — Compact Contact Band */}
      <section id="contact" className={styles.contactSection} aria-labelledby="contact-heading">
        <div className={styles.container}>
          <div className={styles.contactBar}>
            <div className={styles.contactCopyCol}>
              <span className={styles.sectionIndex}>CONTACT</span>
              <h2 id="contact-heading" className={styles.contactHeading}>
                Have a problem worth solving?
              </h2>
            </div>

            <div className={styles.contactActions}>
              <a href="/contact" className={styles.contactPrimaryBtn}>
                <span>Contact DevSaathi Labs &rarr;</span>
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
