-- ============================================================================
-- Phase 4: DevSaathi Labs Student Offers — Trust, Source Verification &
-- Conservative Scheduled Recheck Mechanism
-- Migration: 0005_phase4_trust_and_rechecks.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Support Authorized Partner Sources & Source Review Timestamps
-- ----------------------------------------------------------------------------

ALTER TABLE public.offer_sources
  DROP CONSTRAINT IF EXISTS offer_sources_source_type_check;

ALTER TABLE public.offer_sources
  ADD CONSTRAINT offer_sources_source_type_check
  CHECK (source_type IN (
    'official_offer_page',
    'official_pricing',
    'official_terms',
    'official_announcement',
    'authorized_partner',
    'vendor_confirmation',
    'screenshot_evidence'
  ));

ALTER TABLE public.offer_sources
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.offer_verification_logs
  DROP CONSTRAINT IF EXISTS offer_verification_logs_source_type_check;

ALTER TABLE public.offer_verification_logs
  ADD CONSTRAINT offer_verification_logs_source_type_check
  CHECK (source_type IS NULL OR source_type IN (
    'official_offer_page',
    'official_pricing',
    'official_terms',
    'official_announcement',
    'authorized_partner',
    'vendor_confirmation',
    'screenshot_evidence'
  ));

ALTER TABLE public.offer_verification_logs
  ADD COLUMN IF NOT EXISTS check_findings jsonb NOT NULL DEFAULT '{}'::jsonb;

-- ----------------------------------------------------------------------------
-- 2. Scheduled Recheck Metadata & Review Flag Fields on Offers
-- ----------------------------------------------------------------------------

ALTER TABLE public.offers
  ADD COLUMN IF NOT EXISTS review_interval_days integer NOT NULL DEFAULT 30
    CHECK (review_interval_days BETWEEN 7 AND 365),
  ADD COLUMN IF NOT EXISTS source_content_hash text
    CHECK (source_content_hash IS NULL OR char_length(source_content_hash) <= 128),
  ADD COLUMN IF NOT EXISTS last_auto_check_at timestamptz,
  ADD COLUMN IF NOT EXISTS auto_check_outcome text
    CHECK (auto_check_outcome IS NULL OR auto_check_outcome IN (
      'unchanged_signal',
      'flagged_source_missing',
      'flagged_claim_broken',
      'flagged_content_changed',
      'flagged_offer_withdrawn',
      'flagged_access_control',
      'flagged_expired',
      'flagged_transient_error'
    )),
  ADD COLUMN IF NOT EXISTS flag_reason text
    CHECK (flag_reason IS NULL OR char_length(flag_reason) <= 500);

CREATE INDEX IF NOT EXISTS idx_offers_recheck_due
  ON public.offers (next_review_at, last_auto_check_at)
  WHERE publication_status = 'published'
    AND verification_status IN ('official_source_checked', 'eligibility_checked', 'recently_rechecked');

-- ----------------------------------------------------------------------------
-- 3. Public Views: Expose Overdue Review Flag & Source Review Timestamp
--    (appended after existing columns so CREATE OR REPLACE VIEW stays compatible)
-- ----------------------------------------------------------------------------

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
  o.search_tsv,
  (o.next_review_at IS NOT NULL AND o.next_review_at <= now()) AS is_review_overdue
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
  s.captured_at,
  s.reviewed_at
FROM public.offer_sources s
JOIN public.offers o ON o.id = s.offer_id
WHERE s.is_public = true
  AND o.publication_status = 'published'
  AND o.verification_status <> 'archived';

GRANT SELECT ON public.public_offers_view TO anon, authenticated;
GRANT SELECT ON public.public_offer_sources_view TO anon, authenticated;
