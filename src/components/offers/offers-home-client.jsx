'use client';

import { OffersDirectoryClient } from '@/components/offers/offers-directory-client.jsx';

/**
 * Main Studo discovery experience mounted at `/offers`.
 * Puts search, category browsing, filters, and live offers front and center
 * without redundant category grids or marketing copy.
 */
export function OffersHomeClient({ injectedClient = null }) {
  return <OffersDirectoryClient mode="home" injectedClient={injectedClient} />;
}
