'use client';

import Link from 'next/link';
import styles from '@/components/offers/offers-pages.module.css';

/**
 * Compute visible page tokens for pagination.
 * Shows all pages when totalPages <= 7; otherwise shows 1, totalPages,
 * currentPage +/- 1, and 'ellipsis' tokens for skipped ranges.
 *
 * @param {number} currentPage 1-based current page
 * @param {number} totalPages 1-based total pages
 * @returns {Array<number | 'ellipsis-left' | 'ellipsis-right'>}
 */
export function getPaginationItems(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const safeCurrent = Math.min(Math.max(1, currentPage), totalPages);
  const items = [1];

  let start = Math.max(2, safeCurrent - 1);
  let end = Math.min(totalPages - 1, safeCurrent + 1);

  if (safeCurrent <= 3) {
    start = 2;
    end = Math.min(totalPages - 1, 4);
  } else if (safeCurrent >= totalPages - 2) {
    start = Math.max(2, totalPages - 3);
    end = totalPages - 1;
  }

  if (start > 2) {
    items.push('ellipsis-left');
  }

  for (let p = start; p <= end; p += 1) {
    items.push(p);
  }

  if (end < totalPages - 1) {
    items.push('ellipsis-right');
  }

  items.push(totalPages);
  return items;
}

export function OffersPagination({
  currentPage,
  totalPages,
  buildHref,
  onPageChange,
}) {
  if (totalPages <= 1) {
    return null;
  }

  const safeCurrent = Math.min(Math.max(1, currentPage), totalPages);
  const items = getPaginationItems(safeCurrent, totalPages);
  const isFirst = safeCurrent <= 1;
  const isLast = safeCurrent >= totalPages;

  const handleLinkClick = (event, targetPage) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    if (targetPage !== safeCurrent) {
      onPageChange(targetPage);
    }
  };

  return (
    <nav className={styles.paginationNav} aria-label="Pagination">
      {isFirst ? (
        <button
          type="button"
          className={`${styles.paginationBtn} ${styles.paginationBtnDisabled}`}
          disabled
          aria-disabled="true"
          aria-label="Previous page"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
      ) : (
        <Link
          href={buildHref(safeCurrent - 1)}
          onClick={(e) => handleLinkClick(e, safeCurrent - 1)}
          className={styles.paginationBtn}
          aria-label="Previous page"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </Link>
      )}

      <div className={styles.paginationDesktopList}>
        {items.map((item) => {
          if (typeof item !== 'number') {
            return (
              <span
                key={item}
                className={styles.paginationEllipsis}
                aria-hidden="true"
              >
                &hellip;
              </span>
            );
          }

          const isActive = item === safeCurrent;
          return (
            <Link
              key={item}
              href={buildHref(item)}
              onClick={(e) => handleLinkClick(e, item)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={`Page ${item}`}
              className={`${styles.paginationPage} ${
                isActive ? styles.paginationPageActive : ''
              }`}
            >
              {item}
            </Link>
          );
        })}
      </div>

      <span className={styles.paginationMobileIndicator} aria-live="polite">
        Page {safeCurrent} of {totalPages}
      </span>

      {isLast ? (
        <button
          type="button"
          className={`${styles.paginationBtn} ${styles.paginationBtnDisabled}`}
          disabled
          aria-disabled="true"
          aria-label="Next page"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      ) : (
        <Link
          href={buildHref(safeCurrent + 1)}
          onClick={(e) => handleLinkClick(e, safeCurrent + 1)}
          className={styles.paginationBtn}
          aria-label="Next page"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </Link>
      )}
    </nav>
  );
}
