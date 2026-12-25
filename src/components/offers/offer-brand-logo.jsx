'use client';

import { useState, useMemo } from 'react';
import { validateAndNormalizeHttpsUrl } from '@/utils/url-safety.js';

const THIRD_PARTY_PORTAL_HOSTS = new Set([
  'myunidays.com',
  'www.myunidays.com',
  'studentbeans.com',
  'www.studentbeans.com',
  'sheerid.com',
  'services.sheerid.com',
  'id.me',
  'www.id.me',
]);

function extractSafeHostname(rawUrl, allowPortalHost = false) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const check = validateAndNormalizeHttpsUrl(rawUrl, { stripTrackingParams: false });
  if (!check.valid || !check.url) return null;
  try {
    const parsed = new URL(check.url);
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || !host.includes('.')) return null;
    if (!allowPortalHost && THIRD_PARTY_PORTAL_HOSTS.has(host)) return null;
    return host.replace(/^www\./, '');
  } catch {
    return null;
  }
}

export function resolveOfferLogoCandidates(offer) {
  const candidates = [];
  const seen = new Set();

  const pushUnique = (url) => {
    if (url && !seen.has(url)) {
      seen.add(url);
      candidates.push(url);
    }
  };

  // 1. Explicit verified brand_logo_url from Supabase if valid HTTPS
  if (offer?.brand_logo_url) {
    const explicit = validateAndNormalizeHttpsUrl(offer.brand_logo_url, {
      stripTrackingParams: false,
    });
    if (explicit.valid && explicit.url) {
      pushUnique(explicit.url);
    }
  }

  // 2. Official company favicon derived from verified provider URL
  const hostname =
    extractSafeHostname(offer?.brand_website_url, true) ||
    extractSafeHostname(offer?.official_claim_url, false) ||
    extractSafeHostname(offer?.official_source_url, false);

  if (hostname) {
    pushUnique(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=128`);
    pushUnique(`https://icons.duckduckgo.com/ip3/${encodeURIComponent(hostname)}.ico`);
  }

  return candidates;
}

/**
 * Renders the official company logo inside a circular badge with graceful
 * multi-source fallback to the provider initial letter.
 */
export function OfferBrandLogo({
  offer,
  brandName = 'Provider',
  size = 28,
  imgClassName = '',
  fallbackClassName = '',
}) {
  const candidates = useMemo(() => resolveOfferLogoCandidates(offer), [offer]);
  const [attemptIndex, setAttemptIndex] = useState(0);
  const currentSrc = attemptIndex < candidates.length ? candidates[attemptIndex] : null;
  const brandInitial = String(brandName || 'S').trim().charAt(0).toUpperCase() || 'S';

  if (!currentSrc) {
    return (
      <span className={fallbackClassName} aria-hidden="true">
        {brandInitial}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={currentSrc}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={imgClassName}
      onError={() => setAttemptIndex((prev) => prev + 1)}
    />
  );
}
