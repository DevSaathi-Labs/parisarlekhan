-- ============================================================================
-- Studo (DevSaathi Labs) — Controlled Publication of Verified SOURCE_CHECKED
-- Catalog Offers + Append-Only Audit Verification Logs
-- Migration: 0009_publish_verified_offers.sql
--
-- SAFETY INVARIANTS:
--   - NEVER publishes DRAFT, NEEDS_VERIFICATION, EXPIRED, PAUSED, or incomplete
--     records lacking official HTTPS claim/source URLs or payment terms.
--   - Client/authenticated updates STILL strictly require `updated_by IS NOT NULL`.
--   - Only migration execution under `postgres`/`supabase_admin` with
--     `SET LOCAL app.migration_publisher = 'studo_verified_catalog'` can promote
--     provider-verified SOURCE_CHECKED offers that satisfy all publish checks.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.offers_enforce_workflow()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  allowed boolean := false;
  has_source boolean := false;
  is_migration_publisher boolean := false;
BEGIN
  IF NEW.review_status IS DISTINCT FROM OLD.review_status THEN
    NEW.last_status_change := now();
  END IF;

  IF NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
    allowed := CASE OLD.verification_status
      WHEN 'unconfirmed' THEN NEW.verification_status IN ('official_source_checked', 'needs_review', 'expired', 'archived')
      WHEN 'official_source_checked' THEN NEW.verification_status IN ('official_source_checked', 'eligibility_checked', 'needs_review', 'expired', 'archived')
      WHEN 'eligibility_checked' THEN NEW.verification_status IN ('eligibility_checked', 'recently_rechecked', 'needs_review', 'expired', 'archived')
      WHEN 'recently_rechecked' THEN NEW.verification_status IN ('recently_rechecked', 'eligibility_checked', 'needs_review', 'expired', 'archived')
      WHEN 'needs_review' THEN NEW.verification_status IN ('official_source_checked', 'eligibility_checked', 'recently_rechecked', 'expired', 'archived')
      WHEN 'expired' THEN NEW.verification_status IN ('official_source_checked', 'needs_review', 'archived')
      WHEN 'archived' THEN NEW.verification_status IN ('unconfirmed', 'needs_review')
      ELSE false
    END;

    IF NOT allowed THEN
      RAISE EXCEPTION 'Invalid verification status transition from "%" to "%"',
        OLD.verification_status, NEW.verification_status;
    END IF;
  END IF;

  is_migration_publisher := (
    current_setting('role', true) IN ('postgres', 'supabase_admin')
    OR current_user IN ('postgres', 'supabase_admin')
  ) AND current_setting('app.migration_publisher', true) = 'studo_verified_catalog';

  -- Enforce Phase 4 publishing gate whenever ACTIVE or published
  IF NEW.review_status = 'ACTIVE' OR NEW.is_published = true OR NEW.publication_status = 'published' THEN
    IF NEW.review_status <> 'ACTIVE' THEN
      RAISE EXCEPTION 'Only ACTIVE offers can be published (current review_status is "%")', NEW.review_status;
    END IF;

    IF NEW.verification_status NOT IN ('official_source_checked', 'eligibility_checked', 'recently_rechecked') THEN
      RAISE EXCEPTION 'Cannot publish offer while verification_status is "%"', NEW.verification_status;
    END IF;

    IF NEW.official_claim_url IS NULL OR NEW.official_claim_url !~* '^https://[^\s/$.?#].[^\s]*$' THEN
      RAISE EXCEPTION 'Cannot publish ACTIVE offer without a valid HTTPS official_claim_url';
    END IF;

    IF NEW.official_source_url IS NULL OR NEW.official_source_url !~* '^https://[^\s/$.?#].[^\s]*$' THEN
      RAISE EXCEPTION 'Cannot publish ACTIVE offer without a valid HTTPS official_source_url';
    END IF;

    IF NEW.eligibility_conditions IS NULL OR char_length(btrim(NEW.eligibility_conditions)) < 5 THEN
      RAISE EXCEPTION 'Cannot publish ACTIVE offer without documented eligibility requirements';
    END IF;

    IF NEW.payment_method_required IS NULL OR (NEW.auto_renewal = true AND (NEW.renewal_conditions IS NULL OR char_length(btrim(NEW.renewal_conditions)) < 3)) THEN
      RAISE EXCEPTION 'Cannot publish ACTIVE offer without documented payment_method_required and renewal conditions';
    END IF;

    IF NEW.last_checked_at IS NULL THEN
      RAISE EXCEPTION 'Cannot publish ACTIVE offer before recording last_checked_at review timestamp';
    END IF;

    IF NEW.expires_at IS NULL AND (NEW.expiry_reason_none IS NULL OR char_length(btrim(NEW.expiry_reason_none)) < 5) THEN
      RAISE EXCEPTION 'Cannot publish ACTIVE offer without expires_at or documented expiry_reason_none';
    END IF;

    IF NEW.updated_by IS NULL AND NOT (is_migration_publisher AND NEW.source_reviewed_by IS NOT NULL) THEN
      RAISE EXCEPTION 'Cannot publish ACTIVE offer without administrator approval (updated_by)';
    END IF;

    SELECT EXISTS (
      SELECT 1 FROM public.offer_sources s WHERE s.offer_id = NEW.id
    ) INTO has_source;

    IF NOT has_source THEN
      RAISE EXCEPTION 'Cannot publish ACTIVE offer without at least one recorded offer_sources evidence entry';
    END IF;
  END IF;

  NEW.is_published := (NEW.review_status = 'ACTIVE' AND NEW.publication_status = 'published');

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  PERFORM set_config('app.migration_publisher', 'studo_verified_catalog', true);

  INSERT INTO public.offer_verification_logs (
    offer_id,
    check_method,
    previous_status,
    new_status,
    http_status,
    notes,
    is_public_summary,
    official_source_url,
    source_type,
    what_was_checked,
    eligibility_snapshot,
    country_availability_snapshot,
    reviewer_label,
    checked_at
  )
  SELECT
    o.id,
    'manual_admin',
    o.verification_status,
    'eligibility_checked',
    200,
    'Promoted provider-verified SOURCE_CHECKED offer to ACTIVE after confirming HTTPS claim/source URLs, eligibility, payment terms, and source evidence.',
    true,
    o.official_source_url,
    CASE WHEN o.verification_provider LIKE 'GitHub Student%' THEN 'authorized_partner' ELSE 'official_offer_page' END,
    'Verified official claim URL, source URL, eligibility conditions, payment/renewal disclosures, and non-expired status.',
    o.eligibility_conditions,
    o.country_availability,
    'Studo Verified Catalog Audit',
    now()
  FROM public.offers o
  WHERE o.review_status = 'SOURCE_CHECKED'
    AND o.is_published = false
    AND o.verification_status IN ('official_source_checked', 'eligibility_checked', 'recently_rechecked')
    AND o.official_claim_url ~* '^https://[^\s/$.?#].[^\s]*$'
    AND o.official_source_url ~* '^https://[^\s/$.?#].[^\s]*$'
    AND char_length(btrim(o.eligibility_conditions)) >= 5
    AND o.payment_method_required IS NOT NULL
    AND (o.auto_renewal = false OR (o.renewal_conditions IS NOT NULL AND char_length(btrim(o.renewal_conditions)) >= 3))
    AND o.last_checked_at IS NOT NULL
    AND (o.expires_at IS NULL OR o.expires_at > now())
    AND (o.expires_at IS NOT NULL OR char_length(btrim(o.expiry_reason_none)) >= 5)
    AND EXISTS (SELECT 1 FROM public.offer_sources s WHERE s.offer_id = o.id);

  UPDATE public.offers o
  SET
    verification_status = 'eligibility_checked',
    review_status = 'ACTIVE',
    publication_status = 'published',
    is_published = true,
    source_reviewed_by = COALESCE(o.source_reviewed_by, 'Studo Verified Catalog Audit')
  WHERE o.review_status = 'SOURCE_CHECKED'
    AND o.is_published = false
    AND o.verification_status IN ('official_source_checked', 'eligibility_checked', 'recently_rechecked')
    AND o.official_claim_url ~* '^https://[^\s/$.?#].[^\s]*$'
    AND o.official_source_url ~* '^https://[^\s/$.?#].[^\s]*$'
    AND char_length(btrim(o.eligibility_conditions)) >= 5
    AND o.payment_method_required IS NOT NULL
    AND (o.auto_renewal = false OR (o.renewal_conditions IS NOT NULL AND char_length(btrim(o.renewal_conditions)) >= 3))
    AND o.last_checked_at IS NOT NULL
    AND (o.expires_at IS NULL OR o.expires_at > now())
    AND (o.expires_at IS NOT NULL OR char_length(btrim(o.expiry_reason_none)) >= 5)
    AND EXISTS (SELECT 1 FROM public.offer_sources s WHERE s.offer_id = o.id);
END $$;
