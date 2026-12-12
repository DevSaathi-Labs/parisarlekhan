'use client';

import { useState } from 'react';
import {
  adminCreateBrand,
  adminCreateCategory,
  adminUpdateBrand,
  adminUpdateCategory,
} from '@/lib/offers/repository';
import { validateAndNormalizeHttpsUrl } from '@/utils/url-safety.js';
import styles from './admin-offers.module.css';

const EMPTY_BRAND = {
  id: null,
  slug: '',
  name: '',
  website_url: '',
  logo_url: '',
  description: '',
};

const EMPTY_CATEGORY = {
  id: null,
  slug: '',
  name: '',
  description: '',
  sort_order: 10,
};

export function AdminTaxonomyPanel({
  brands = [],
  categories = [],
  supabase,
  onChanged,
}) {
  const [brandForm, setBrandForm] = useState(EMPTY_BRAND);
  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY);
  const [brandBusy, setBrandBusy] = useState(false);
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [brandMessage, setBrandMessage] = useState('');
  const [brandError, setBrandError] = useState('');
  const [categoryMessage, setCategoryMessage] = useState('');
  const [categoryError, setCategoryError] = useState('');

  const handleSaveBrand = async (event) => {
    event.preventDefault();
    setBrandBusy(true);
    setBrandError('');
    setBrandMessage('');

    try {
      const payload = {
        slug: brandForm.slug,
        name: brandForm.name,
        website_url: brandForm.website_url,
        logo_url: brandForm.logo_url || null,
        description: brandForm.description || null,
      };

      if (brandForm.id) {
        await adminUpdateBrand(brandForm.id, payload, supabase);
        setBrandMessage('Brand updated.');
      } else {
        await adminCreateBrand(payload, supabase);
        setBrandMessage('Brand created.');
      }
      setBrandForm(EMPTY_BRAND);
      if (onChanged) await onChanged();
    } catch (err) {
      setBrandError(err?.message || 'Unable to save brand.');
    } finally {
      setBrandBusy(false);
    }
  };

  const handleSaveCategory = async (event) => {
    event.preventDefault();
    setCategoryBusy(true);
    setCategoryError('');
    setCategoryMessage('');

    try {
      const payload = {
        slug: categoryForm.slug,
        name: categoryForm.name,
        description: categoryForm.description || null,
        sort_order: Number(categoryForm.sort_order) || 10,
      };

      if (categoryForm.id) {
        await adminUpdateCategory(categoryForm.id, payload, supabase);
        setCategoryMessage('Category updated.');
      } else {
        await adminCreateCategory(payload, supabase);
        setCategoryMessage('Category created.');
      }
      setCategoryForm(EMPTY_CATEGORY);
      if (onChanged) await onChanged();
    } catch (err) {
      setCategoryError(err?.message || 'Unable to save category.');
    } finally {
      setCategoryBusy(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <section className={styles.panelCard}>
        <h2 className={styles.panelHeading}>
          {brandForm.id ? 'Edit Brand' : 'Create Brand'}
        </h2>
        <form className={styles.formGrid} onSubmit={handleSaveBrand}>
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="brand-name">
              Brand name
            </label>
            <input
              id="brand-name"
              className={styles.input}
              required
              value={brandForm.name}
              onChange={(e) =>
                setBrandForm((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="e.g. GitHub"
            />
          </div>
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="brand-slug">
              Slug
            </label>
            <input
              id="brand-slug"
              className={styles.input}
              required
              value={brandForm.slug}
              onChange={(e) =>
                setBrandForm((prev) => ({ ...prev, slug: e.target.value }))
              }
              placeholder="e.g. github"
            />
          </div>
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="brand-website">
              Official website URL
            </label>
            <input
              id="brand-website"
              type="url"
              className={styles.input}
              required
              value={brandForm.website_url}
              onChange={(e) =>
                setBrandForm((prev) => ({ ...prev, website_url: e.target.value }))
              }
              placeholder="https://example.com"
            />
          </div>
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="brand-logo">
              Logo URL (optional)
            </label>
            <input
              id="brand-logo"
              type="url"
              className={styles.input}
              value={brandForm.logo_url}
              onChange={(e) =>
                setBrandForm((prev) => ({ ...prev, logo_url: e.target.value }))
              }
              placeholder="https://example.com/logo.svg"
            />
          </div>
          <div className={`${styles.fieldGroup} ${styles.fullSpan}`}>
            <label className={styles.fieldLabel} htmlFor="brand-desc">
              Description (optional)
            </label>
            <textarea
              id="brand-desc"
              className={styles.textarea}
              value={brandForm.description}
              onChange={(e) =>
                setBrandForm((prev) => ({ ...prev, description: e.target.value }))
              }
            />
          </div>
          {brandError && (
            <p className={`${styles.fullSpan} ${styles.dangerBtn}`} role="alert" style={{ padding: '8px 12px', borderRadius: '6px' }}>
              {brandError}
            </p>
          )}
          {brandMessage && (
            <p className={`${styles.fullSpan} ${styles.mutedText}`} role="status">
              {brandMessage}
            </p>
          )}
          <div className={`${styles.btnRow} ${styles.fullSpan}`}>
            <button type="submit" className={styles.primaryBtn} disabled={brandBusy}>
              {brandBusy ? 'Saving...' : brandForm.id ? 'Update brand' : 'Add brand'}
            </button>
            {brandForm.id && (
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setBrandForm(EMPTY_BRAND)}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>

        <div className={styles.tableWrap} style={{ marginTop: '18px' }}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Brand</th>
                <th>Slug</th>
                <th>Website</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {brands.length === 0 ? (
                <tr>
                  <td colSpan={4} className={styles.mutedText}>
                    No brands added yet.
                  </td>
                </tr>
              ) : (
                brands.map((brand) => {
                  const checkedSite = brand.website_url
                    ? validateAndNormalizeHttpsUrl(brand.website_url)
                    : null;
                  const safeSite = checkedSite?.valid ? checkedSite.url : null;
                  return (
                    <tr key={brand.id}>
                      <td>{brand.name}</td>
                      <td>{brand.slug}</td>
                      <td>
                        {safeSite ? (
                          <a
                            href={safeSite}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.inlineLink}
                          >
                            {safeSite}
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={styles.secondaryBtn}
                          onClick={() =>
                            setBrandForm({
                              id: brand.id,
                              slug: brand.slug || '',
                              name: brand.name || '',
                              website_url: brand.website_url || '',
                              logo_url: brand.logo_url || '',
                              description: brand.description || '',
                            })
                          }
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.panelCard}>
        <h2 className={styles.panelHeading}>
          {categoryForm.id ? 'Edit Category' : 'Create Category'}
        </h2>
        <form className={styles.formGrid} onSubmit={handleSaveCategory}>
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="cat-name">
              Category name
            </label>
            <input
              id="cat-name"
              className={styles.input}
              required
              value={categoryForm.name}
              onChange={(e) =>
                setCategoryForm((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="e.g. Developer Tools"
            />
          </div>
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="cat-slug">
              Slug
            </label>
            <input
              id="cat-slug"
              className={styles.input}
              required
              value={categoryForm.slug}
              onChange={(e) =>
                setCategoryForm((prev) => ({ ...prev, slug: e.target.value }))
              }
              placeholder="e.g. developer-tools"
            />
          </div>
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="cat-sort">
              Sort order
            </label>
            <input
              id="cat-sort"
              type="number"
              min={0}
              className={styles.input}
              value={categoryForm.sort_order}
              onChange={(e) =>
                setCategoryForm((prev) => ({ ...prev, sort_order: e.target.value }))
              }
            />
          </div>
          <div className={`${styles.fieldGroup} ${styles.fullSpan}`}>
            <label className={styles.fieldLabel} htmlFor="cat-desc">
              Description (optional)
            </label>
            <textarea
              id="cat-desc"
              className={styles.textarea}
              value={categoryForm.description}
              onChange={(e) =>
                setCategoryForm((prev) => ({ ...prev, description: e.target.value }))
              }
            />
          </div>
          {categoryError && (
            <p className={`${styles.fullSpan} ${styles.dangerBtn}`} role="alert" style={{ padding: '8px 12px', borderRadius: '6px' }}>
              {categoryError}
            </p>
          )}
          {categoryMessage && (
            <p className={`${styles.fullSpan} ${styles.mutedText}`} role="status">
              {categoryMessage}
            </p>
          )}
          <div className={`${styles.btnRow} ${styles.fullSpan}`}>
            <button type="submit" className={styles.primaryBtn} disabled={categoryBusy}>
              {categoryBusy
                ? 'Saving...'
                : categoryForm.id
                  ? 'Update category'
                  : 'Add category'}
            </button>
            {categoryForm.id && (
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setCategoryForm(EMPTY_CATEGORY)}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>

        <div className={styles.tableWrap} style={{ marginTop: '18px' }}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Category</th>
                <th>Slug</th>
                <th>Order</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {categories.length === 0 ? (
                <tr>
                  <td colSpan={4} className={styles.mutedText}>
                    No categories added yet.
                  </td>
                </tr>
              ) : (
                categories.map((cat) => (
                  <tr key={cat.id}>
                    <td>{cat.name}</td>
                    <td>{cat.slug}</td>
                    <td>{cat.sort_order ?? 0}</td>
                    <td>
                      <button
                        type="button"
                        className={styles.secondaryBtn}
                        onClick={() =>
                          setCategoryForm({
                            id: cat.id,
                            slug: cat.slug || '',
                            name: cat.name || '',
                            description: cat.description || '',
                            sort_order: cat.sort_order ?? 10,
                          })
                        }
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
