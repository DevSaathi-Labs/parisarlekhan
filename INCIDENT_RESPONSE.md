# Incident Response, Observability & Recovery (`INCIDENT_RESPONSE.md`)

## 1. Roles & Contacts
- **Incident Commander / Primary Contact:** DevSaathi Labs Engineering (`feedback.devsaathilabs@gmail.com`)
- **Security Contact:** `https://www.devsaathilabs.com/.well-known/security.txt`

## 2. Isolation & Containment Steps
1. **Frontend / Static CDN:** Promote the last known-good Vercel deployment (`vercel rollback <url>`) and purge edge cache. If a service worker issue occurs, keep `public/sw.js` kill-switch deployed.
2. **Admin / Database:** Revoke compromised admin sessions in Supabase Auth, set `is_active = false` on compromised `public.admin_roles` rows, and disable `scheduled-recheck` if abused.
3. **Evidence Preservation:** Export `public.admin_audit_logs`, Supabase Edge Function logs, Vercel access logs, and Git commit/CI logs before rotating or deleting resources.

## 3. Key Rotation Checklist (`NEEDS-HUMAN`)
1. Rotate `SUPABASE_SERVICE_ROLE_KEY` and `anon` key in Supabase Dashboard -> Project Settings -> API.
2. Rotate `REPORT_HASH_SALT` and `RECHECK_CRON_SECRET` in Supabase Edge Function secrets.
3. Rotate GitHub PATs / deploy tokens and Vercel tokens; invalidate active admin sessions.

## 4. Alert Rules (To Configure in Vercel / Supabase / Cloudflare — `NEEDS-HUMAN`)
- Spike in `4xx`/`5xx` (> 5% of requests over 5 minutes).
- Repeated failed admin logins (>= 5 within 10 minutes).
- New row inserted into `public.admin_roles` or `role` escalation update.
- Unusual Supabase Postgres egress (> 2x daily baseline) or Vercel bandwidth/spend spike.

## 5. Error Tracking & PII Scrubbing (`NEEDS-HUMAN`)
- If Sentry or similar error tracking is connected, configure `beforeSend` to strip `Authorization`, `Cookie`, `password`, `token`, `email`, and request bodies before transmission.

## 6. 3-2-1 Backup & Restore Strategy (`NEEDS-HUMAN` — `NOT VERIFIED` locally)
- **3-2-1 Rule:** Maintain 3 copies of Supabase Postgres (`offers`, `brands`, `categories`, `offer_sources`, `offer_verification_logs`, `admin_audit_logs`), on 2 media types (Supabase managed PITR/daily backups + encrypted offline `pg_dump` export), with 1 immutable off-site copy (Object Lock / WORM bucket).
- **Restore Verification:** Periodically restore the latest encrypted `pg_dump` into a staging Supabase project and verify row counts and RLS policies. *(Not executed in this workspace: `NOT VERIFIED`.)*

## 7. Breach Notification Duties
- **India Digital Personal Data Protection (DPDP) Act, 2023:** Notify the Data Protection Board of India and affected individuals without undue delay upon becoming aware of a personal data breach.
- **GDPR (EU/EEA users, if applicable):** Notify the relevant supervisory authority within **72 hours** of becoming aware of a personal data breach involving EU residents, and notify affected individuals without undue delay if high risk exists.

## 8. External Communication Template
> **Subject:** Security Notice from DevSaathi Labs
> On [DATE], we identified [BRIEF SUMMARY]. We immediately [CONTAINMENT ACTION]. Based on our investigation, [DATA IMPACTED OR NOT IMPACTED]. No user PDFs or documents are ever uploaded to our servers. We have [REMEDIATION STEPS]. Contact `feedback.devsaathilabs@gmail.com` with any questions.
