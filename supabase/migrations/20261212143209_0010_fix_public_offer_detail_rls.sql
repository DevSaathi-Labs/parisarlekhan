-- ============================================================================
-- Fix anonymous read policies on offer_institutions and offer_countries
-- Migration: 0010_fix_public_offer_detail_rls.sql
--
-- Root cause:
--   `anon` intentionally has no direct SELECT grant on `public.offers` or
--   EXECUTE grant on `public.is_offer_admin()`. Evaluating `EXISTS (SELECT 1
--   FROM public.offers ...)` or `public.is_offer_admin()` directly inside
--   `offer_institutions_public_read` / `offer_countries_public_read` caused
--   401 / 42501 (`permission denied for table offers`) on offer detail pages.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_offer_publicly_visible(target_offer_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.offers o
    WHERE o.id = target_offer_id
      AND o.review_status = 'ACTIVE'
      AND o.is_published = true
      AND o.publication_status = 'published'
      AND o.verification_status <> 'archived'
      AND (o.expires_at IS NULL OR o.expires_at > now())
  );
$$;

REVOKE ALL ON FUNCTION public.is_offer_publicly_visible(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_offer_publicly_visible(uuid) TO anon, authenticated, service_role;

-- Separate anon vs authenticated policies so anon never calls is_offer_admin()
DROP POLICY IF EXISTS "offer_institutions_public_read" ON public.offer_institutions;
DROP POLICY IF EXISTS "offer_institutions_anon_read" ON public.offer_institutions;
DROP POLICY IF EXISTS "offer_institutions_authenticated_read" ON public.offer_institutions;

CREATE POLICY "offer_institutions_anon_read"
  ON public.offer_institutions FOR SELECT
  TO anon
  USING (public.is_offer_publicly_visible(offer_id));

CREATE POLICY "offer_institutions_authenticated_read"
  ON public.offer_institutions FOR SELECT
  TO authenticated
  USING (
    public.is_offer_publicly_visible(offer_id)
    OR (SELECT public.is_offer_admin())
  );

DROP POLICY IF EXISTS "offer_countries_public_read" ON public.offer_countries;
DROP POLICY IF EXISTS "offer_countries_anon_read" ON public.offer_countries;
DROP POLICY IF EXISTS "offer_countries_authenticated_read" ON public.offer_countries;

CREATE POLICY "offer_countries_anon_read"
  ON public.offer_countries FOR SELECT
  TO anon
  USING (public.is_offer_publicly_visible(offer_id));

CREATE POLICY "offer_countries_authenticated_read"
  ON public.offer_countries FOR SELECT
  TO authenticated
  USING (
    public.is_offer_publicly_visible(offer_id)
    OR (SELECT public.is_offer_admin())
  );

-- Defense-in-depth privilege tightening for anon on public reference/join tables
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.institutions FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.offer_institutions FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.offer_countries FROM anon;
