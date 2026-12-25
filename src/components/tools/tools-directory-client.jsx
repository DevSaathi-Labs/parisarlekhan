'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import Link from 'next/link';
import { TOOLS_REGISTRY, TOOL_CATEGORIES } from '@/config/tools.js';
import { ToolCard } from '@/components/common/tool-card.jsx';
import { Icon } from '@/components/common/icon.jsx';
import styles from '@/app/tools/tools.module.css';

export function ToolsDirectoryClient() {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchInputRef = useRef(null);

  const searchExpanded = isSearchOpen || searchQuery.length > 0;

  useEffect(() => {
    if (searchExpanded) {
      searchInputRef.current?.focus();
    }
  }, [searchExpanded]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      event.preventDefault();
      setIsSearchOpen(true);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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
        <h1 className={styles.title}>ParisarLekhan PDF &amp; Document Tools</h1>
        <p className={styles.subtitle}>
          Every tool executes directly on your machine.
        </p>
      </header>

      <div className={styles.smartAssignmentRow}>
        <Link href="/smart-assignment" className={styles.smartAssignmentBtn}>
          Smart Assignment
        </Link>
      </div>

      {/* Filter and Search Controls */}
      <div className={styles.controls} role="search" aria-label="Tool filters">
        <div className={styles.categoryTabs} role="tablist" aria-label="Tool Categories">
          {TOOL_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat.id}
              className={`${styles.tab} ${selectedCategory === cat.id ? styles.activeTab : ''}`}
              onClick={() => setSelectedCategory(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {searchExpanded ? (
          <div className={styles.searchBox}>
            <Icon name="search" size={16} className={styles.searchIcon} aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              className={styles.searchInput}
              placeholder="Search tools..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onBlur={() => {
                if (searchQuery.trim() === '') {
                  setIsSearchOpen(false);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setSearchQuery('');
                  setIsSearchOpen(false);
                }
              }}
              aria-label="Search tools"
            />
            <button
              type="button"
              className={styles.clearSearch}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setSearchQuery('');
                setIsSearchOpen(false);
              }}
              aria-label="Close search"
            >
              ✕
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={styles.searchIconBtn}
            onClick={() => setIsSearchOpen(true)}
            aria-label="Search tools"
            aria-expanded="false"
            title="Search tools"
          >
            <Icon name="search" size={18} aria-hidden="true" />
          </button>
        )}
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
