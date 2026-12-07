/**
 * @fileoverview Editorial "Who We Build For" section for the DevSaathi Labs homepage.
 */

import { Icon } from '@/components/common/icon.jsx';
import styles from './audience-section.module.css';

export const AUDIENCE_ITEMS = Object.freeze([
  {
    number: '01',
    id: 'students',
    label: 'STUDENTS',
    icon: 'graduation-cap',
    heading: 'More time to learn.',
    description:
      'Simpler document prep and assignments, leaving more room to focus on learning.',
    surface: 'light',
    dotTone: 'terracotta',
  },
  {
    number: '02',
    id: 'professionals',
    label: 'PROFESSIONALS',
    icon: 'briefcase-business',
    heading: 'Less time on routine.',
    description:
      'Fast, dependable document tools that remove friction from daily work.',
    surface: 'white',
    dotTone: 'orange',
  },
]);

export function AudienceSection() {
  return (
    <section
      id="audience"
      className={styles.audienceSection}
      aria-labelledby="audience-heading"
    >
      <div className={styles.container}>
        <header className={styles.headerGrid}>
          <div className={styles.headerMain}>
            <span className={styles.eyebrow}>
              <span className={styles.eyebrowMark} aria-hidden="true" />
              WHO WE BUILD FOR
            </span>
            <h2 id="audience-heading" className={styles.heading}>
              Different needs. One goal: make work easier.
            </h2>
          </div>

          <p className={styles.subcopy}>
            Less time on routine tasks, more time on what matters.
          </p>
        </header>

        <div className={styles.columns}>
          {AUDIENCE_ITEMS.map((item) => (
            <article
              key={item.id}
              className={`${styles.column} ${
                item.surface === 'light' ? styles.columnLight : styles.columnWhite
              }`}
            >
              <div className={styles.columnTop}>
                <div className={styles.labelGroup}>
                  <span className={styles.numeral}>{item.number}</span>
                  <span className={styles.dividerSlash} aria-hidden="true">
                    /
                  </span>
                  <span className={styles.audienceLabel}>{item.label}</span>
                  <span
                    className={`${styles.accentDot} ${
                      item.dotTone === 'terracotta'
                        ? styles.dotTerracotta
                        : styles.dotOrange
                    }`}
                    aria-hidden="true"
                  />
                </div>

                <div
                  className={`${styles.iconBadge} ${
                    item.surface === 'light'
                      ? styles.iconBadgeSecondary
                      : styles.iconBadgeSoft
                  }`}
                  aria-hidden="true"
                >
                  <Icon name={item.icon} size={20} />
                </div>
              </div>

              <div className={styles.columnBody}>
                <h3 className={styles.blockTitle}>{item.heading}</h3>
                <p className={styles.blockCopy}>{item.description}</p>
              </div>

              <span
                className={`${styles.bottomRule} ${
                  item.surface === 'light'
                    ? styles.bottomRuleBlue
                    : styles.bottomRuleNeutral
                }`}
                aria-hidden="true"
              />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
