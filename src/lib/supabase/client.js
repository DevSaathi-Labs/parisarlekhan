/**
 * @fileoverview Singleton Supabase browser/anon client for DevSaathi Labs.
 * Enforces public-key-only initialization and blocks accidental usage of
 * privileged `service_role` keys in frontend bundles.
 */

import { createClient } from '@supabase/supabase-js';
import { validateAndNormalizeHttpsUrl } from '@/utils/url-safety.js';

let cachedClient = null;
let cachedConfigSignature = null;

/**
 * Decodes the middle payload segment of a JWT (without verifying signature)
 * solely as a client-side safety guard to reject server `service_role` tokens.
 *
 * @param {string} key
 * @returns {string | null}
 */
export function inspectJwtRoleClaim(key) {
  if (typeof key !== 'string') return null;
  const parts = key.split('.');
  if (parts.length !== 3) return null;

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json =
      typeof atob === 'function'
        ? atob(padded)
        : Buffer.from(padded, 'base64').toString('utf8');
    const payload = JSON.parse(json);
    return typeof payload?.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

const DEFAULT_PUBLIC_SUPABASE_URL = 'https://yktaikdjzhjkkoupzfcs.supabase.co';
const DEFAULT_PUBLIC_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_F-YwKaWWv8wgbm6agQSFSg_wLoMznxj';

/**
 * Validates public Supabase environment configuration.
 *
 * @param {{ url?: string, anonKey?: string }} [overrides]
 * @returns {{ configured: boolean, url: string | null, anonKey: string | null, error: string | null }}
 */
export function readPublicSupabaseConfig(overrides = {}) {
  const envUrl =
    typeof process !== 'undefined' && process.env && process.env.NEXT_PUBLIC_SUPABASE_URL
      ? process.env.NEXT_PUBLIC_SUPABASE_URL
      : '';
  const envKey =
    typeof process !== 'undefined' && process.env && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      : '';

  const rawUrl =
    overrides.url !== undefined ? overrides.url : envUrl || DEFAULT_PUBLIC_SUPABASE_URL;

  const rawKey =
    overrides.anonKey !== undefined
      ? overrides.anonKey
      : envKey || DEFAULT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  const trimmedUrl = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  const trimmedKey = typeof rawKey === 'string' ? rawKey.trim() : '';

  if (!trimmedUrl || !trimmedKey) {
    return {
      configured: false,
      url: null,
      anonKey: null,
      error: 'Supabase environment variables are not configured.',
    };
  }

  const allowLocalHttpDev =
    typeof process !== 'undefined' &&
    process.env &&
    process.env.NODE_ENV !== 'production';

  const urlCheck = validateAndNormalizeHttpsUrl(trimmedUrl, {
    allowLocalHttpDev,
    stripHash: true,
    stripTrackingParams: false,
  });

  if (!urlCheck.valid) {
    return {
      configured: false,
      url: null,
      anonKey: null,
      error: `Invalid NEXT_PUBLIC_SUPABASE_URL: ${urlCheck.error}`,
    };
  }

  const jwtRole = inspectJwtRoleClaim(trimmedKey);
  if (jwtRole === 'service_role' || trimmedKey.startsWith('sb_secret_')) {
    return {
      configured: false,
      url: null,
      anonKey: null,
      error: 'Privileged service_role or secret keys must never be used in frontend client config.',
    };
  }

  return {
    configured: true,
    url: urlCheck.url,
    anonKey: trimmedKey,
    error: null,
  };
}

/**
 * Returns true when valid public Supabase credentials exist.
 *
 * @returns {boolean}
 */
export function isSupabaseConfigured() {
  return readPublicSupabaseConfig().configured;
}

/**
 * Returns the shared browser Supabase client configured strictly with the
 * public anon/publishable key and safe auth defaults.
 *
 * @param {{ url?: string, anonKey?: string }} [overrides]
 * @returns {import('@supabase/supabase-js').SupabaseClient}
 */
export function getSupabaseClient(overrides = {}) {
  const cfg = readPublicSupabaseConfig(overrides);
  if (!cfg.configured || !cfg.url || !cfg.anonKey) {
    throw new Error(cfg.error || 'Supabase client is not configured.');
  }

  const signature = `${cfg.url}|${cfg.anonKey.slice(0, 12)}`;
  if (cachedClient && cachedConfigSignature === signature) {
    return cachedClient;
  }

  cachedConfigSignature = signature;
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return cachedClient;
}

export function resetSupabaseClientForTests() {
  cachedClient = null;
  cachedConfigSignature = null;
}
