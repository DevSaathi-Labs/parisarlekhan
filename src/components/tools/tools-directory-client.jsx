'use client';

import { useState, useMemo } from 'react';
import { TOOLS_REGISTRY, TOOL_CATEGORIES } from '@/config/tools.js';
import { ToolCard } from '@/components/common/tool-card.jsx';
import { Icon } from '@/components/common/icon.jsx';
import styles from '@/app/tools/tools.module.css';

export function ToolsDirectoryClient() {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTools = useMemo(() => {
    return TOOLS_REGISTRY.filter((tool) => {
      const matchesCategory =
        selectedCategory === 'all' || tool.category === selectedCategory;

      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        query === '' ||
        tool.name.toLowerCase().includes(query) ||
        tool.description.toLowerCase().includes(query) ||
        tool.acceptedTypes.some((ext) => ext.toLowerCase().includes(query));

      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.badge}>Tool Directory</div>
        <h1 className={styles.title}>All PDF &amp; Document Tools</h1>
        <p className={styles.subtitle}>
          Browse the complete collection of privacy-first PDF utilities. Every tool executes directly on your machine.
        </p>
      </header>

      {/* Filter and Search Controls */}
      <div className={styles.controls} role="search" aria-label="Tool filters">
        <div className={styles.searchBox}>
          <Icon name="search" size={18} className={styles.searchIcon} ariaLabel="Search icon" />
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Search by name, capability, or file format..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search tools"
          />
          {searchQuery && (
            <button
              type="button"
              className={styles.clearSearch}
              onClick={() => setSearchQuery('')}
              aria-label="Clear search input"
            >
              ✕
            </button>
          )}
        </div>

        <div className={styles.categoryTabs} role="tablist" aria-label="Tool Categories">
          {TOOL_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              role="tab"
              aria-selected={selectedCategory === cat.id}
              className={`${styles.tab} ${selectedCategory === cat.id ? styles.activeTab : ''}`}
              onClick={() => setSelectedCategory(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter Results Summary */}
      <div className={styles.resultsBar}>
        <span className={styles.resultsCount}>
          Showing <strong>{filteredTools.length}</strong> of {TOOLS_REGISTRY.length} tools
        </span>
        {(searchQuery || selectedCategory !== 'all') && (
          <button
            type="button"
            className={styles.resetFilter}
            onClick={() => {
              setSelectedCategory('all');
              setSearchQuery('');
            }}
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Grid of Tools */}
      {filteredTools.length > 0 ? (
        <div className={styles.toolsGrid}>
          {filteredTools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      ) : (
        <div className={styles.emptyState} role="status">
          <Icon name="alert-circle" size={32} className={styles.emptyIcon} />
          <h2 className={styles.emptyTitle}>No matching tools found</h2>
          <p className={styles.emptyText}>
            No utilities matched &ldquo;{searchQuery}&rdquo;. Try checking for typos or searching for general keywords like &ldquo;split&rdquo; or &ldquo;merge&rdquo;.
          </p>
          <button
            type="button"
            className={styles.resetButton}
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
            }}
          >
            Clear all filters
          </button>
        </div>
      )}
    </div>
  );
}
