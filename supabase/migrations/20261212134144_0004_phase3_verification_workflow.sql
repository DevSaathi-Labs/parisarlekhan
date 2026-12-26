-- ============================================================================
-- Phase 3: DevSaathi Labs Student Offers — Controlled Verification Workflow,
-- Immutable Audit Logs & Publishing Safeguards
-- Migration: 0004_phase3_verification_workflow.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Normalize Existing Verification Statuses & Enforce Phase 3 States
-- ----------------------------------------------------------------------------

UPDATE public.offers
SET verification_status = CASE
  WHEN verification_status = 'pending' THEN 'unconfirmed'
  WHEN verification_status = 'verified' THEN 'eligibility_checked'
  ELSE verification_status
END
WHERE verification_status IN ('pending', 'verified');

UPDATE public.offer_verification_logs
SET previous_status = CASE
  WHEN previous_status = 'pending' THEN 'unconfirmed'
  WHEN previous_status = 'verified' THEN 'eligibility_checked'
  ELSE previous_status
END
WHERE previous_status IN ('pending', 'verified');

UPDATE public.offer_verification_logs
SET new_status = CASE
  WHEN new_status = 'pending' THEN 'unconfirmed'
  WHEN new_status = 'verified' THEN 'eligibility_checked'
  ELSE new_status
END
WHERE new_status IN ('pending', 'verified');

ALTER TABLE public.offers
  DROP CONSTRAINT IF EXISTS offers_verification_status_check;

ALTER TABLE public.offers
  ALTER COLUMN verification_status SET DEFAULT 'unconfirmed';

ALTER TABLE public.offers
  ADD CONSTRAINT offers_verification_status_check
  CHECK (verification_status IN (
    'unconfirmed',
    'official_source_checked',
    'eligibility_checked',
    'recently_rechecked',
    'needs_review',
    'expired',
    'archived'
  ));

ALTER TABLE public.offer_verification_logs
  DROP CONSTRAINT IF EXISTS offer_verification_logs_previous_status_check,
  DROP CONSTRAINT IF EXISTS offer_verification_logs_new_status_check;

ALTER TABLE public.offer_verification_logs
  ADD CONSTRAINT offer_verification_logs_previous_status_check
    CHECK (previous_status IS NULL OR previous_status IN (
      'unconfirmed',
      'official_source_checked',
      'eligibility_checked',
      'recently_rechecked',
      'needs_review',
      'expired',
      'archived'
    )),
  ADD CONSTRAINT offer_verification_logs_new_status_check
    CHECK (new_status IN (
      'unconfirmed',
      'official_source_checked',
      'eligibility_checked',
      'recently_rechecked',
      'needs_review',
      'expired',
      'archived'
    ));

-- Expand verification logs to capture full auditable verification snapshots
ALTER TABLE public.offer_verification_logs
  ADD COLUMN IF NOT EXISTS official_source_url text
    CHECK (official_source_url IS NULL OR official_source_url ~* '^https://[^\s/$.?#].[^\s]*$'),
  ADD COLUMN IF NOT EXISTS source_type text
    CHECK (source_type IS NULL OR source_type IN (
      'official_offer_page',
      'official_pricing',
      'official_terms',
      'official_announcement',
      'vendor_confirmation',
      'screenshot_evidence'
    )),
  ADD COLUMN IF NOT EXISTS what_was_checked text
    CHECK (what_was_checked IS NULL OR char_length(what_was_checked) <= 1000),
  ADD COLUMN IF NOT EXISTS eligibility_snapshot text
    CHECK (eligibility_snapshot IS NULL OR char_length(eligibility_snapshot) <= 2000),
  ADD COLUMN IF NOT EXISTS country_availability_snapshot text[],
  ADD COLUMN IF NOT EXISTS reviewer_label text
    CHECK (reviewer_label IS NULL OR char_length(reviewer_label) <= 160);

-- Make verification history append-only for all non-owner client roles
REVOKE UPDATE, DELETE ON public.offer_verification_logs FROM anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Database Trigger: Controlled Transitions & Publish Guard
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.offers_enforce_workflow()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  allowed boolean := false;
  has_source boolean := false;
BEGIN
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

  -- Publishing gate: an offer cannot be published without verification + source evidence
  IF NEW.publication_status = 'published' THEN
    IF NEW.verification_status NOT IN ('official_source_checked', 'eligibility_checked', 'recently_rechecked') THEN
      RAISE EXCEPTION 'Cannot publish offer while verification_status is "%"', NEW.verification_status;
    END IF;

    IF NEW.last_checked_at IS NULL THEN
      RAISE EXCEPTION 'Cannot publish offer before recording a verification check';
    END IF;

    SELECT EXISTS (
      SELECT 1 FROM public.offer_sources s WHERE s.offer_id = NEW.id
    ) INTO has_source;

    IF NOT has_source THEN
      RAISE EXCEPTION 'Cannot publish offer without at least one recorded offer_sources evidence entry';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_offers_enforce_workflow ON public.offers;
CREATE TRIGGER trg_offers_enforce_workflow
  BEFORE UPDATE ON public.offers
  FOR EACH ROW
  EXECUTE FUNCTION public.offers_enforce_workflow();

-- ----------------------------------------------------------------------------
-- 3. Immutable Admin Audit Log Table & RLS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role    text NOT NULL,
  action_type   text NOT NULL CHECK (char_length(btrim(action_type)) BETWEEN 2 AND 80),
  target_table  text NOT NULL CHECK (char_length(btrim(target_table)) BETWEEN 2 AND 80),
  target_id     uuid,
  summary       text NOT NULL CHECK (char_length(btrim(summary)) BETWEEN 2 AND 500),
  metadata      jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_actor_time
  ON public.admin_audit_logs (actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created
  ON public.admin_audit_logs (created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.admin_audit_logs FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.admin_audit_logs FROM authenticated;
GRANT SELECT ON public.admin_audit_logs TO authenticated;

CREATE POLICY "admin_audit_logs_admin_select"
  ON public.admin_audit_logs FOR SELECT
  TO authenticated
  USING ((SELECT public.is_offer_admin()));
