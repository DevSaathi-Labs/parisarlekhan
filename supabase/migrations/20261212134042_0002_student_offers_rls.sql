-- ============================================================================
-- Phase 1: DevSaathi Labs Student Offers — RLS, Authorization & Public Views
-- Migration: 0002_student_offers_rls.sql
--
-- Security posture:
--   - Row Level Security enabled on every student-offers table.
--   - Server-side admin check via SECURITY DEFINER helper tied to auth.uid().
--   - Base tables revoking direct anonymous access where private/audit fields
--     exist (offers, offer_sources, offer_verification_logs, offer_reports,
--     admin_roles).
--   - Public reads go through constrained read-only views exposing ONLY
--     published, non-archived rows and safe public columns.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Server-side Administrative Role Helpers (Supabase Auth backed)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_offer_admin(check_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_roles ar
    WHERE ar.user_id = check_user_id
      AND ar.is_active = true
      AND ar.role IN ('super_admin', 'admin', 'reviewer')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_offer_editor(check_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_roles ar
    WHERE ar.user_id = check_user_id
      AND ar.is_active = true
      AND ar.role IN ('super_admin', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_offer_super_admin(check_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_roles ar
    WHERE ar.user_id = check_user_id
      AND ar.is_active = true
      AND ar.role = 'super_admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_offer_admin(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_offer_editor(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_offer_super_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_offer_admin(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_offer_editor(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_offer_super_admin(uuid) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Enable Row Level Security on All Tables
-- ----------------------------------------------------------------------------

ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_verification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 3. RLS Policies
-- ----------------------------------------------------------------------------

-- Brands: public read, admin write
CREATE POLICY "brands_public_read"
  ON public.brands FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "brands_admin_insert"
  ON public.brands FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_offer_editor()));

CREATE POLICY "brands_admin_update"
  ON public.brands FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_offer_editor()))
  WITH CHECK ((SELECT public.is_offer_editor()));

CREATE POLICY "brands_admin_delete"
  ON public.brands FOR DELETE
  TO authenticated
  USING ((SELECT public.is_offer_super_admin()));

-- Categories: public read, admin write
CREATE POLICY "categories_public_read"
  ON public.categories FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "categories_admin_write"
  ON public.categories FOR ALL
  TO authenticated
  USING ((SELECT public.is_offer_editor()))
  WITH CHECK ((SELECT public.is_offer_editor()));

-- Institutions: public read when referenced, admin write
CREATE POLICY "institutions_public_read"
  ON public.institutions FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "institutions_admin_write"
  ON public.institutions FOR ALL
  TO authenticated
  USING ((SELECT public.is_offer_editor()))
  WITH CHECK ((SELECT public.is_offer_editor()));

-- Offers: public reads ONLY published non-archived offers; admins can read/write all
CREATE POLICY "offers_public_read_published"
  ON public.offers FOR SELECT
  TO anon, authenticated
  USING (
    (publication_status = 'published' AND verification_status <> 'archived')
    OR (SELECT public.is_offer_admin())
  );

CREATE POLICY "offers_admin_insert"
  ON public.offers FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_offer_editor()));

CREATE POLICY "offers_admin_update"
  ON public.offers FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_offer_admin()))
  WITH CHECK ((SELECT public.is_offer_admin()));

CREATE POLICY "offers_admin_delete"
  ON public.offers FOR DELETE
  TO authenticated
  USING ((SELECT public.is_offer_super_admin()));

-- Offer Institutions: public read only for published offers, admin write
CREATE POLICY "offer_institutions_public_read"
  ON public.offer_institutions FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.offers o
      WHERE o.id = offer_id
        AND o.publication_status = 'published'
        AND o.verification_status <> 'archived'
    )
    OR (SELECT public.is_offer_admin())
  );

CREATE POLICY "offer_institutions_admin_write"
  ON public.offer_institutions FOR ALL
  TO authenticated
  USING ((SELECT public.is_offer_editor()))
  WITH CHECK ((SELECT public.is_offer_editor()));

-- Offer Sources: public read only if marked is_public on a published offer
CREATE POLICY "offer_sources_public_read"
  ON public.offer_sources FOR SELECT
  TO anon, authenticated
  USING (
    (
      is_public = true
      AND EXISTS (
        SELECT 1 FROM public.offers o
        WHERE o.id = offer_id
          AND o.publication_status = 'published'
          AND o.verification_status <> 'archived'
      )
    )
    OR (SELECT public.is_offer_admin())
  );

CREATE POLICY "offer_sources_admin_write"
  ON public.offer_sources FOR ALL
  TO authenticated
  USING ((SELECT public.is_offer_editor()))
  WITH CHECK ((SELECT public.is_offer_editor()));

-- Verification Logs: admins read/insert; public sees only public summaries via view
CREATE POLICY "verification_logs_read_policy"
  ON public.offer_verification_logs FOR SELECT
  TO authenticated
  USING (
    (SELECT public.is_offer_admin())
    OR (
      is_public_summary = true
      AND EXISTS (
        SELECT 1 FROM public.offers o
        WHERE o.id = offer_id
          AND o.publication_status = 'published'
          AND o.verification_status <> 'archived'
      )
    )
  );

CREATE POLICY "verification_logs_admin_insert"
  ON public.offer_verification_logs FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_offer_admin()));

-- Offer Reports: zero public read or direct table write (public reports use
-- rate-limited Edge Function / service_role only); admins triage & resolve
CREATE POLICY "offer_reports_admin_select"
  ON public.offer_reports FOR SELECT
  TO authenticated
  USING ((SELECT public.is_offer_admin()));

CREATE POLICY "offer_reports_admin_update"
  ON public.offer_reports FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_offer_admin()))
  WITH CHECK ((SELECT public.is_offer_admin()));

-- Admin Roles: self-read active status; only super_admin or service_role writes
CREATE POLICY "admin_roles_self_or_super_select"
  ON public.admin_roles FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR (SELECT public.is_offer_super_admin())
  );

CREATE POLICY "admin_roles_super_admin_write"
  ON public.admin_roles FOR ALL
  TO authenticated
  USING ((SELECT public.is_offer_super_admin()))
  WITH CHECK ((SELECT public.is_offer_super_admin()));

-- ----------------------------------------------------------------------------
-- 4. Safe Public Read Views & Minimal Privileges
-- ----------------------------------------------------------------------------

-- Prevent anonymous PostgREST queries from inspecting internal audit/staff
-- columns (`created_by`, `updated_by`, `storage_object_path`, `checked_by`, etc.)
REVOKE ALL ON public.offers FROM anon;
REVOKE ALL ON public.offer_sources FROM anon;
REVOKE ALL ON public.offer_verification_logs FROM anon;
REVOKE ALL ON public.offer_reports FROM anon, authenticated;
REVOKE ALL ON public.admin_roles FROM anon;

-- Grant authenticated admins table privileges bounded by RLS policies above
GRANT SELECT, INSERT, UPDATE, DELETE ON public.brands TO authenticated;
GRANT SELECT ON public.brands TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT SELECT ON public.categories TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.institutions TO authenticated;
GRANT SELECT ON public.institutions TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.offer_institutions TO authenticated;
GRANT SELECT ON public.offer_institutions TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.offers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.offer_sources TO authenticated;
GRANT SELECT, INSERT ON public.offer_verification_logs TO authenticated;
GRANT SELECT, UPDATE ON public.offer_reports TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_roles TO authenticated;

-- Public catalog view: exposes strictly safe fields for published offers
CREATE OR REPLACE VIEW public.public_offers_view
WITH (security_barrier = true)
AS
SELECT
  o.id,
  o.slug,
  o.name,
  o.description,
  b.id AS brand_id,
  b.slug AS brand_slug,
  b.name AS brand_name,
  b.website_url AS brand_website_url,
  b.logo_url AS brand_logo_url,
  c.id AS category_id,
  c.slug AS category_slug,
  c.name AS category_name,
  o.benefit_type,
  o.benefit_details,
  o.country_availability,
  o.is_global,
  o.eligibility_conditions,
  o.official_source_url,
  o.official_claim_url,
  o.terms_url,
  o.starts_at,
  o.expires_at,
  o.verification_status,
  o.last_checked_at,
  o.updated_at,
  o.search_tsv
FROM public.offers o
JOIN public.brands b ON b.id = o.brand_id
JOIN public.categories c ON c.id = o.category_id
WHERE o.publication_status = 'published'
  AND o.verification_status <> 'archived';

CREATE OR REPLACE VIEW public.public_offer_sources_view
WITH (security_barrier = true)
AS
SELECT
  s.id,
  s.offer_id,
  s.source_url,
  s.source_type,
  s.evidence_note,
  s.captured_at
FROM public.offer_sources s
JOIN public.offers o ON o.id = s.offer_id
WHERE s.is_public = true
  AND o.publication_status = 'published'
  AND o.verification_status <> 'archived';

CREATE OR REPLACE VIEW public.public_offer_verifications_view
WITH (security_barrier = true)
AS
SELECT
  v.id,
  v.offer_id,
  v.check_method,
  v.new_status,
  v.checked_at
FROM public.offer_verification_logs v
JOIN public.offers o ON o.id = v.offer_id
WHERE v.is_public_summary = true
  AND o.publication_status = 'published'
  AND o.verification_status <> 'archived';

GRANT SELECT ON public.public_offers_view TO anon, authenticated;
GRANT SELECT ON public.public_offer_sources_view TO anon, authenticated;
GRANT SELECT ON public.public_offer_verifications_view TO anon, authenticated;
