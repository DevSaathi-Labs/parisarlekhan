// Shared server-side helpers for Supabase Edge Functions.
// Uses SUPABASE_SERVICE_ROLE_KEY strictly inside server execution; never expose to frontend.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export interface AdminContext {
  userId: string;
  role: 'super_admin' | 'admin' | 'reviewer';
  serviceClient: ReturnType<typeof createClient>;
}

const ALLOWED_CORS_ORIGINS = new Set([
  'https://www.devsaathilabs.com',
  'https://devsaathilabs.com',
  'http://localhost:3000',
  'http://localhost:3002',
]);

export function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const allowOrigin = ALLOWED_CORS_ORIGINS.has(origin)
    ? origin
    : 'https://www.devsaathilabs.com';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

export function jsonResponse(
  body: unknown,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export function createServiceClient() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing server SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Authenticates the caller JWT via Supabase Auth and verifies an active row
 * in `public.admin_roles`. Never trusts client-supplied user IDs or roles.
 */
export async function requireServerAdmin(
  req: Request,
  allowedRoles: Array<'super_admin' | 'admin' | 'reviewer'> = ['super_admin', 'admin', 'reviewer'],
): Promise<AdminContext> {
  const authHeader = req.headers.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) {
    throw Object.assign(new Error('Missing bearer authorization token.'), { status: 401 });
  }

  const serviceClient = createServiceClient();
  const { data: userData, error: authError } = await serviceClient.auth.getUser(match[1]);
  if (authError || !userData?.user) {
    throw Object.assign(new Error('Invalid or expired authentication session.'), { status: 401 });
  }

  const { data: roleRow, error: roleError } = await serviceClient
    .from('admin_roles')
    .select('user_id, role, is_active')
    .eq('user_id', userData.user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (roleError || !roleRow || !allowedRoles.includes(roleRow.role)) {
    throw Object.assign(new Error('Insufficient administrative permissions.'), { status: 403 });
  }

  return {
    userId: userData.user.id,
    role: roleRow.role,
    serviceClient,
  };
}

function isPrivateOrReservedHost(rawHost: string): boolean {
  const host = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;

  if (
    host === 'localhost' ||
    host === 'localhost.localdomain' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }

  // Reject single-integer or hex IP representations (e.g. 2130706433, 0x7f000001)
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }

  // Block IPv6 unique-local (fc00::/7), link-local (fe80::/10), and IPv4-mapped ranges
  if (host.includes(':')) {
    if (
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe8') ||
      host.startsWith('fe9') ||
      host.startsWith('fea') ||
      host.startsWith('feb') ||
      host.startsWith('::ffff:127.') ||
      host.startsWith('::ffff:10.') ||
      host.startsWith('::ffff:192.168.') ||
      host.startsWith('::ffff:169.254.')
    ) {
      return true;
    }
    return false;
  }

  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const octets = ipv4.slice(1).map((n) => Number(n));
    if (octets.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  }

  return !host.includes('.');
}

export function validateStrictHttpsUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048 || /[\u0000-\u001F\u007F\s]/.test(trimmed)) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (isPrivateOrReservedHost(parsed.hostname)) {
      return null;
    }
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeText(value: unknown, maxLength = 1000): string | null {
  if (typeof value !== 'string') return null;
  const clean = value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
  return clean.length > 0 ? clean : null;
}
