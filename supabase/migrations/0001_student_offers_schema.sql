-- ============================================================================
-- Phase 1: DevSaathi Labs Student Offers — Core Relational Schema
-- Migration: 0001_student_offers_schema.sql
--
-- Design invariants:
--   - Normalized tables for brands, categories, institutions, offers,
--     offer_institutions, offer_sources, offer_verification_logs,
--     offer_reports, and admin_roles.
--   - Strict CHECK constraints on slugs, HTTPS URLs, enums, and date ranges.
--   - Zero invented offer data or hardcoded expiry dates.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Shared trigger helpers
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.offers_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.offers_normalize_country_codes()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  normalized text[];
  code text;
BEGIN
  IF NEW.country_availability IS NULL OR cardinality(NEW.country_availability) = 0 THEN
    RAISE EXCEPTION 'country_availability must contain at least one country code or GLOBAL';
  END IF;

  normalized := ARRAY[]::text[];
  FOREACH code IN ARRAY NEW.country_availability LOOP
    code := upper(btrim(code));
    IF code !~ '^(GLOBAL|[A-Z]{2})$' THEN
      RAISE EXCEPTION 'Invalid country code "%" in country_availability; expected GLOBAL or ISO 3166-1 alpha-2', code;
    END IF;
    IF NOT (code = ANY (normalized)) THEN
      normalized := array_append(normalized, code);
    END IF;
  END LOOP;

  NEW.country_availability := normalized;
  NEW.is_global := ('GLOBAL' = ANY (normalized));
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. Brands
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.brands (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE
                CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name        text NOT NULL
                CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  website_url text NOT NULL
                CHECK (website_url ~* '^https://[^\s/$.?#].[^\s]*$'),
  logo_url    text
                CHECK (logo_url IS NULL OR logo_url ~* '^https://[^\s/$.?#].[^\s]*$'),
  description text
                CHECK (description IS NULL OR char_length(description) <= 1000),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_brands_updated_at
  BEFORE UPDATE ON public.brands
  FOR EACH ROW
  EXECUTE FUNCTION public.offers_set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Categories
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.categories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE
                CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name        text NOT NULL
                CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  description text
                CHECK (description IS NULL OR char_length(description) <= 500),
  sort_order  integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW
  EXECUTE FUNCTION public.offers_set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Institutions (only linked when documented eligibility specifies schools)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.institutions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug         text NOT NULL UNIQUE
                 CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name         text NOT NULL
                 CHECK (char_length(btrim(name)) BETWEEN 2 AND 160),
  country_code text NOT NULL
                 CHECK (country_code ~ '^[A-Z]{2}$'),
  domain       text
                 CHECK (domain IS NULL OR domain ~* '^[a-z0-9.-]+\.[a-z]{2,}$'),
  official_url text
                 CHECK (official_url IS NULL OR official_url ~* '^https://[^\s/$.?#].[^\s]*$'),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_institutions_updated_at
  BEFORE UPDATE ON public.institutions
  FOR EACH ROW
  EXECUTE FUNCTION public.offers_set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Offers
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.offers (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                   text NOT NULL UNIQUE
                           CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name                   text NOT NULL
                           CHECK (char_length(btrim(name)) BETWEEN 2 AND 160),
  description            text NOT NULL
                           CHECK (char_length(btrim(description)) BETWEEN 10 AND 4000),
  brand_id               uuid NOT NULL REFERENCES public.brands(id) ON DELETE RESTRICT,
  category_id            uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  benefit_type           text NOT NULL
                           CHECK (benefit_type IN (
                             'free_plan',
                             'discount',
                             'credits',
                             'extended_trial',
                             'license',
                             'bundle',
                             'other'
                           )),
  benefit_details        text NOT NULL
                           CHECK (char_length(btrim(benefit_details)) BETWEEN 2 AND 500),
  country_availability   text[] NOT NULL DEFAULT ARRAY['GLOBAL']
                           CHECK (cardinality(country_availability) >= 1),
  is_global              boolean NOT NULL DEFAULT true,
  eligibility_conditions text NOT NULL
                           CHECK (char_length(btrim(eligibility_conditions)) BETWEEN 5 AND 2000),
  official_source_url    text NOT NULL
                           CHECK (official_source_url ~* '^https://[^\s/$.?#].[^\s]*$'),
  official_claim_url     text NOT NULL
                           CHECK (official_claim_url ~* '^https://[^\s/$.?#].[^\s]*$'),
  terms_url              text
                           CHECK (terms_url IS NULL OR terms_url ~* '^https://[^\s/$.?#].[^\s]*$'),
  starts_at              timestamptz,
  expires_at             timestamptz,
  verification_status    text NOT NULL DEFAULT 'pending'
                           CHECK (verification_status IN (
                             'pending',
                             'verified',
                             'needs_review',
                             'expired',
                             'archived'
                           )),
  last_checked_at        timestamptz,
  next_review_at         timestamptz,
  publication_status     text NOT NULL DEFAULT 'draft'
                           CHECK (publication_status IN (
                             'draft',
                             'published',
                             'unpublished',
                             'archived'
                           )),
  created_by             uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by             uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  search_tsv             tsvector GENERATED ALWAYS AS (
                           to_tsvector(
                             'english',
                             coalesce(name, '') || ' ' ||
                             coalesce(description, '') || ' ' ||
                             coalesce(benefit_details, '') || ' ' ||
                             coalesce(eligibility_conditions, '')
                           )
                         ) STORED,
  CONSTRAINT chk_offers_dates_order
    CHECK (expires_at IS NULL OR starts_at IS NULL OR expires_at >= starts_at),
  CONSTRAINT chk_offers_review_order
    CHECK (next_review_at IS NULL OR last_checked_at IS NULL OR next_review_at >= last_checked_at)
);

CREATE TRIGGER trg_offers_updated_at
  BEFORE UPDATE ON public.offers
  FOR EACH ROW
  EXECUTE FUNCTION public.offers_set_updated_at();

CREATE TRIGGER trg_offers_normalize_countries
  BEFORE INSERT OR UPDATE OF country_availability ON public.offers
  FOR EACH ROW
  EXECUTE FUNCTION public.offers_normalize_country_codes();

-- ----------------------------------------------------------------------------
-- 5. Offer <-> Institutions eligibility mapping (optional per offer)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.offer_institutions (
  offer_id         uuid NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
  institution_id   uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  eligibility_note text CHECK (eligibility_note IS NULL OR char_length(eligibility_note) <= 500),
  created_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (offer_id, institution_id)
);

-- ----------------------------------------------------------------------------
-- 6. Offer Sources & Evidence
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.offer_sources (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id            uuid NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
  source_url          text NOT NULL
                        CHECK (source_url ~* '^https://[^\s/$.?#].[^\s]*$'),
  source_type         text NOT NULL
                        CHECK (source_type IN (
                          'official_offer_page',
                          'official_pricing',
                          'official_terms',
                          'official_announcement',
                          'vendor_confirmation',
                          'screenshot_evidence'
                        )),
  evidence_note       text CHECK (evidence_note IS NULL OR char_length(evidence_note) <= 1000),
  storage_object_path text CHECK (storage_object_path IS NULL OR char_length(storage_object_path) <= 500),
  is_public           boolean NOT NULL DEFAULT true,
  captured_by         uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  captured_at         timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 7. Verification Logs (immutable audit trail)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.offer_verification_logs (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id          uuid NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
  checked_by        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  check_method      text NOT NULL
                      CHECK (check_method IN ('manual_admin', 'scheduled_recheck', 'report_triage')),
  previous_status   text
                      CHECK (previous_status IS NULL OR previous_status IN (
                        'pending', 'verified', 'needs_review', 'expired', 'archived'
                      )),
  new_status        text NOT NULL
                      CHECK (new_status IN (
                        'pending', 'verified', 'needs_review', 'expired', 'archived'
                      )),
  http_status       integer CHECK (http_status IS NULL OR (http_status BETWEEN 100 AND 599)),
  notes             text CHECK (notes IS NULL OR char_length(notes) <= 1000),
  is_public_summary boolean NOT NULL DEFAULT false,
  checked_at        timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 8. Offer Reports (student issue feedback & triage)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.offer_reports (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id             uuid NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
  report_reason        text NOT NULL
                         CHECK (report_reason IN (
                           'expired',
                           'broken_link',
                           'eligibility_changed',
                           'benefit_changed',
                           'inaccurate_terms',
                           'other'
                         )),
  details              text CHECK (details IS NULL OR char_length(details) <= 1000),
  reporter_fingerprint text CHECK (reporter_fingerprint IS NULL OR char_length(reporter_fingerprint) <= 128),
  triage_status        text NOT NULL DEFAULT 'open'
                         CHECK (triage_status IN ('open', 'in_review', 'resolved', 'dismissed')),
  resolution_note      text CHECK (resolution_note IS NULL OR char_length(resolution_note) <= 1000),
  resolved_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at          timestamptz,
  created_at           timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 9. Administrative Roles (backed by Supabase auth.users)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.admin_roles (
  user_id    uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role       text NOT NULL DEFAULT 'editor'
               CHECK (role IN ('super_admin', 'admin', 'reviewer')),
  is_active  boolean NOT NULL DEFAULT true,
  granted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_admin_roles_updated_at
  BEFORE UPDATE ON public.admin_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.offers_set_updated_at();

-- ----------------------------------------------------------------------------
-- Performance & Lookup Indexes
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_brands_name ON public.brands (name);
CREATE INDEX IF NOT EXISTS idx_categories_sort ON public.categories (sort_order, name);
CREATE INDEX IF NOT EXISTS idx_institutions_country ON public.institutions (country_code, name);

CREATE INDEX IF NOT EXISTS idx_offers_public_catalog
  ON public.offers (category_id, verification_status, last_checked_at DESC)
  WHERE publication_status = 'published';

CREATE INDEX IF NOT EXISTS idx_offers_brand ON public.offers (brand_id);
CREATE INDEX IF NOT EXISTS idx_offers_country_gin ON public.offers USING GIN (country_availability);
CREATE INDEX IF NOT EXISTS idx_offers_search_tsv ON public.offers USING GIN (search_tsv);
CREATE INDEX IF NOT EXISTS idx_offers_next_review
  ON public.offers (next_review_at)
  WHERE publication_status = 'published' AND next_review_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_offer_sources_offer
  ON public.offer_sources (offer_id, captured_at DESC);
CREATE INDEX IF NOT EXISTS idx_offer_verification_logs_offer
  ON public.offer_verification_logs (offer_id, checked_at DESC);
CREATE INDEX IF NOT EXISTS idx_offer_reports_open
  ON public.offer_reports (triage_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_offer_reports_fingerprint_recent
  ON public.offer_reports (reporter_fingerprint, created_at DESC)
  WHERE reporter_fingerprint IS NOT NULL;
