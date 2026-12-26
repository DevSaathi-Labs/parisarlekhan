'use client';

import { useState, useEffect, useCallback } from 'react';
import { StatusAlert } from '@/components/common/status-alert.jsx';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/client.js';
import {
  getCurrentAdminRole,
  signInAdminWithPassword,
  signOutAdmin,
} from '@/lib/offers/repository.js';
import styles from './admin-offers.module.css';

/**
 * Protects administrative offer routes using existing Supabase Authentication
 * paired with server-side `admin_roles` verification. Note that Postgres RLS
 * and Edge Functions remain the authoritative server-side enforcement layer.
 */
export function AdminAuthGate({ children, injectedClient = null }) {
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState('');
  const [adminSession, setAdminSession] = useState(null);
  const [unauthorizedUser, setUnauthorizedUser] = useState(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const checkSession = useCallback(async () => {
    const canQuery = Boolean(injectedClient) || isSupabaseConfigured();
    if (!canQuery) {
      setConfigured(false);
      setLoading(false);
      return;
    }

    setConfigured(true);
    setLoading(true);
    try {
      const supabase = injectedClient || getSupabaseClient();
      const { data } = await supabase.auth.getUser();
      const user = data?.user || null;

      if (!user) {
        setAdminSession(null);
        setUnauthorizedUser(null);
        setUserEmail('');
        return;
      }

      setUserEmail(user.email || user.id);
      const roleInfo = await getCurrentAdminRole(supabase);
      if (!roleInfo) {
        setAdminSession(null);
        setUnauthorizedUser(user);
      } else {
        setUnauthorizedUser(null);
        setAdminSession({ user, role: roleInfo.role, userId: roleInfo.userId });
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to check session.');
    } finally {
      setLoading(false);
    }
  }, [injectedClient]);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setAuthError(null);

    try {
      const supabase = injectedClient || getSupabaseClient();
      await signInAdminWithPassword(email, password, supabase);
      setPassword('');
      await checkSession();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid administrator credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      const supabase = injectedClient || getSupabaseClient();
      await signOutAdmin(supabase);
    } finally {
      setAdminSession(null);
      setUnauthorizedUser(null);
      setUserEmail('');
    }
  };

  if (!configured) {
    return (
      <div className={styles.pageWrap}>
        <div className={styles.authCard}>
          <span className={styles.eyebrow}>ADMINISTRATION · DEVSAATHI LABS</span>
          <h1 className={styles.title}>Admin console not connected</h1>
          <h2 className={styles.srOnly}>Configuration status</h2>
          <p className={styles.mutedText}>
            Configure <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> and apply migrations{' '}
            <code>0001</code>–<code>0008</code> before signing in.
          </p>
          <a href="/offers" className={styles.secondaryBtn}>
            Return to Student Offers
          </a>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className={styles.pageWrap}>
        <div className={styles.authCard}>
          <span className={styles.eyebrow}>ADMINISTRATION · DEVSAATHI LABS</span>
          <h1 className={styles.title}>Verifying session&hellip;</h1>
          <h2 className={styles.srOnly}>Authentication check</h2>
          <p className={styles.mutedText}>Checking Supabase Auth session and admin role.</p>
        </div>
      </div>
    );
  }

  if (unauthorizedUser) {
    return (
      <div className={styles.pageWrap}>
        <div className={styles.authCard}>
          <span className={styles.eyebrow}>ACCESS DENIED · 403</span>
          <h1 className={styles.title}>Unauthorized account</h1>
          <h2 className={styles.srOnly}>Role requirement</h2>
          <p className={styles.mutedText}>
            Signed in as <strong>{userEmail}</strong>, which does not hold an active role in{' '}
            <code>public.admin_roles</code>. All admin mutations are blocked server-side.
          </p>
          <div className={styles.btnRow}>
            <button type="button" onClick={handleSignOut} className={styles.secondaryBtn}>
              Sign out
            </button>
            <a href="/offers" className={styles.secondaryBtn}>
              Back to public site
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (!adminSession) {
    return (
      <div className={styles.pageWrap}>
        <div className={styles.authCard}>
          <span className={styles.eyebrow}>ADMINISTRATION · DEVSAATHI LABS</span>
          <h1 className={styles.title}>Administrator sign-in</h1>
          <h2 className={styles.srOnly}>Credentials form</h2>
          <p className={styles.mutedText}>
            Sign in with your Supabase Auth administrator credentials to manage offers, source
            evidence, verification records, and reports.
          </p>

          {authError && (
            <StatusAlert type="error" message={authError} reportHref={null} />
          )}

          <form onSubmit={handleLogin} className={styles.fieldGroup} style={{ gap: '0.9rem' }}>
            <div className={styles.fieldGroup}>
              <label htmlFor="admin-email" className={styles.fieldLabel}>
                Admin email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={styles.input}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="admin-password" className={styles.fieldLabel}>
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={styles.input}
              />
            </div>

            <button type="submit" disabled={submitting} className={styles.primaryBtn}>
              {submitting ? 'Signing in...' : 'Sign in to Admin Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return children({
    adminSession,
    userEmail,
    onSignOut: handleSignOut,
    supabase: injectedClient || getSupabaseClient(),
  });
}
