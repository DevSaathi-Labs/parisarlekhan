/**
 * @fileoverview Editorial "Who We Build For" section for the DevSaathi Labs homepage.
 */

import styles from './audience-section.module.css';

export const AUDIENCE_ITEMS = Object.freeze([
  {
    id: 'students',
    index: '01',
    label: 'FOR STUDENTS',
    heading: 'More room to learn.',
    description:
      'Spend less time preparing documents and assignments, and more time learning.',
  },
  {
    id: 'professionals',
    index: '02',
    label: 'FOR PROFESSIONALS',
    heading: 'Simpler everyday work.',
    description:
      'Handle routine document tasks with less effort and keep your focus on the work ahead.',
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
        <header className={styles.header}>
          <span className={styles.eyebrow}>WHO WE BUILD FOR</span>
          <h2 id="audience-heading" className={styles.heading}>
            Our aim is to save your time!
          </h2>
          <p className={styles.subcopy}>
            Practical tools for students and professionals, built around the
            tasks they do every day.
          </p>
        </header>

        <div className={styles.panelsGroup}>
          {AUDIENCE_ITEMS.map((item) => (
            <article key={item.id} className={styles.panel}>
              <span className={styles.panelIndex} aria-hidden="true">
                {item.index}
              </span>
              <span className={styles.panelLabel}>{item.label}</span>
              <h3 className={styles.panelHeading}>{item.heading}</h3>
              <p className={styles.panelCopy}>{item.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
