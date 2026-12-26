import { pathToFileURL } from 'node:url';

function inspectJwtRole(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
    return typeof payload?.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

export function validateBuildEnv(env = process.env) {
  const errors = [];
  const isProd = env.NODE_ENV === 'production';

  if (isProd && String(env.NEXT_PUBLIC_DEBUG || '').toLowerCase() === 'true') {
    errors.push('NEXT_PUBLIC_DEBUG must not be true in production.');
  }

  const anonKey = (env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
  if (anonKey) {
    if (anonKey.startsWith('sb_secret_') || inspectJwtRole(anonKey) === 'service_role') {
      errors.push('NEXT_PUBLIC_SUPABASE_ANON_KEY must never hold a service_role or sb_secret_ key.');
    }
  }

  for (const key of ['NEXT_PUBLIC_SITE_URL', 'NEXT_PUBLIC_SUPABASE_URL']) {
    const val = (env[key] || '').trim();
    if (val && isProd && !val.startsWith('https://')) {
      errors.push(`${key} must use https:// in production (got "${val}").`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`[validate-env] Environment validation failed:\n- ${errors.join('\n- ')}`);
  }
  return true;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  validateBuildEnv(process.env);
  console.log('[validate-env] PASSED');
}
