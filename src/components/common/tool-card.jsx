'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ToolIcon } from './tool-icon.jsx';
import { StatusBadge } from './status-badge.jsx';
import { prefetchToolEngine } from '@/utils/prefetch-engine.js';
import styles from './tool-card.module.css';

/**
 * @param {Object} props
 * @param {import('@/config/tools.js').ToolDefinition} props.tool
 */
export function ToolCard({ tool }) {
  const [shouldPrefetch, setShouldPrefetch] = useState(false);
  const isDisabled = tool.status !== 'available';
  const ariaStatus = isDisabled ? ' (Under development)' : '';
  const href = `/tools/${tool.slug}`;

  const handlePrefetch = () => {
    if (!shouldPrefetch) setShouldPrefetch(true);
    prefetchToolEngine(tool.slug);
  };

  return (
    <Link
      href={href}
      prefetch={shouldPrefetch ? true : false}
      className={styles.card}
      style={{ '--tool-accent': tool.iconFg || '#0042FF' }}
      aria-label={`${tool.name}${ariaStatus} — ${tool.description}`}
      onMouseEnter={handlePrefetch}
      onFocus={handlePrefetch}
    >
      <div className={styles.header}>
        <ToolIcon tool={tool} variant="card" />
        <StatusBadge status={tool.status} />
      </div>

      <h2 className={styles.title}>{tool.name}</h2>
      <p className={styles.description}>{tool.description}</p>
    </Link>
  );
}
