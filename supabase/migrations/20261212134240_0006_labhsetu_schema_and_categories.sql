-- ============================================================================
-- LabhSetu (DevSaathi Labs) — 15 Categories, Normalized Rich Offer Schema,
-- 10 Offer Types, Phase 4 Internal Workflow States & Server Publish Gate
-- Migration: 0006_labhsetu_schema_and_categories.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Canonical 15 Categories (Phase 1)
-- ----------------------------------------------------------------------------

-- Normalize legacy category slugs before seeding canonical 15 categories
UPDATE public.categories SET slug = 'development-tools', name = 'Development Tools'
WHERE slug = 'developer-tools';
UPDATE public.categories SET slug = 'cloud-hosting', name = 'Cloud & Hosting'
WHERE slug = 'cloud-infrastructure';
UPDATE public.categories SET slug = 'productivity', name = 'Productivity'
WHERE slug = 'productivity-notes';
UPDATE public.categories SET slug = 'learning-education', name = 'Learning & Education'
WHERE slug = 'learning-courses';
UPDATE public.categories SET slug = 'ai-machine-learning', name = 'AI & Machine Learning'
WHERE slug = 'data-science-ml';

INSERT INTO public.categories (slug, name, description, sort_order)
VALUES
  ('ai-machine-learning', 'AI & Machine Learning', 'AI assistants, coding copilots, language models, and notebook platforms for students.', 1),
  ('cloud-hosting', 'Cloud & Hosting', 'Cloud compute credits, web hosting, databases, domains, and deployment platforms.', 2),
  ('design-creative', 'Design & Creative', 'UI/UX design, CAD, 3D modeling, vector assets, and creative software.', 3),
  ('development-tools', 'Development Tools', 'IDEs, code hosting, terminal tools, APIs, testing, and developer monitoring.', 4),
  ('food-dining', 'Food & Dining', 'Student dining offers, campus food delivery plans, and verified cafe discounts.', 5),
  ('health-wellness', 'Health & Wellness', 'Mindfulness, meditation, fitness, and student wellbeing apps.', 6),
  ('learning-education', 'Learning & Education', 'Interactive coding tracks, courses, certification prep, and academic libraries.', 7),
  ('marketing-growth', 'Marketing & Growth', 'Email APIs, analytics, social scheduling, and student project outreach tools.', 8),
  ('media-entertainment', 'Media & Entertainment', 'Student streaming plans, news subscriptions, library cinema, and creator platforms.', 9),
  ('productivity', 'Productivity', 'Note-taking, whiteboarding, academic writing, and document workspaces.', 10),
  ('science-research', 'Science & Research', 'Technical computing, LaTeX typesetting, journals, and data analysis software.', 11),
  ('security-privacy', 'Security & Privacy', 'Password managers, encrypted email, and VPN privacy plans for students.', 12),
  ('shopping-lifestyle', 'Shopping & Lifestyle', 'Verified student portals, education hardware pricing, and retail discounts.', 13),
  ('student-memberships', 'Student Memberships', 'Developer packs, campus chapters, and international student organizations.', 14),
  ('travel-finance', 'Travel & Finance', 'Student bank accounts, budgeting tools, international student cards, and airfare concessions.', 15)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  sort_order = EXCLUDED.sort_order;

-- ----------------------------------------------------------------------------
-- 2. Extend Offers Table with Complete LabhSetu Model (Phase 2, 3, 4)
-- ----------------------------------------------------------------------------

ALTER TABLE public.offers
  ADD COLUMN IF NOT EXISTS provider_name text,
  ADD COLUMN IF NOT EXISTS short_description text
    CHECK (short_description IS NULL OR char_length(short_description) <= 320),
  ADD COLUMN IF NOT EXISTS full_description text
    CHECK (full_description IS NULL OR char_length(full_description) <= 6000),
  ADD COLUMN IF NOT EXISTS offer_type text NOT NULL DEFAULT 'student_discount'
    CHECK (offer_type IN (
      'free_for_verified_students',
      'free_trial',
      'free_credits',
      'student_discount',
      'special_student_pricing',
      'free_general_plan',
      'institution_dependent_access',
      'student_membership',
      'seasonal_offer',
      'limited_time_promotion'
    )),
  ADD COLUMN IF NOT EXISTS benefit_value text
    CHECK (benefit_value IS NULL OR char_length(benefit_value) <= 160),
  ADD COLUMN IF NOT EXISTS benefit_currency text
    CHECK (benefit_currency IS NULL OR benefit_currency ~ '^[A-Z]{3}$'),
  ADD COLUMN IF NOT EXISTS plan_name text
    CHECK (plan_name IS NULL OR char_length(plan_name) <= 160),
  ADD COLUMN IF NOT EXISTS included_features text[] NOT NULL DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS benefit_duration text
    CHECK (benefit_duration IS NULL OR char_length(benefit_duration) <= 160),
  ADD COLUMN IF NOT EXISTS offer_is_completely_free boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS free_trial_duration text
    CHECK (free_trial_duration IS NULL OR char_length(free_trial_duration) <= 120),
  ADD COLUMN IF NOT EXISTS excluded_countries text[] NOT NULL DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS eligible_student_types text[] NOT NULL DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS eligible_institution_types text[] NOT NULL DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS minimum_age integer
    CHECK (minimum_age IS NULL OR (minimum_age BETWEEN 13 AND 35)),
  ADD COLUMN IF NOT EXISTS student_email_required boolean,
  ADD COLUMN IF NOT EXISTS accepted_email_domains text[] NOT NULL DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS document_verification_available boolean,
  ADD COLUMN IF NOT EXISTS verification_provider text
    CHECK (verification_provider IS NULL OR char_length(verification_provider) <= 120),
  ADD COLUMN IF NOT EXISTS institution_partnership_required boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS payment_method_required boolean,
  ADD COLUMN IF NOT EXISTS payment_card_required boolean,
  ADD COLUMN IF NOT EXISTS price_during_offer numeric(12, 2),
  ADD COLUMN IF NOT EXISTS price_after_offer numeric(12, 2),
  ADD COLUMN IF NOT EXISTS billing_currency text
    CHECK (billing_currency IS NULL OR billing_currency ~ '^[A-Z]{3}$'),
  ADD COLUMN IF NOT EXISTS auto_renewal boolean,
  ADD COLUMN IF NOT EXISTS cancellation_required boolean,
  ADD COLUMN IF NOT EXISTS renewal_conditions text
    CHECK (renewal_conditions IS NULL OR char_length(renewal_conditions) <= 1000),
  ADD COLUMN IF NOT EXISTS usage_limits text
    CHECK (usage_limits IS NULL OR char_length(usage_limits) <= 1000),
  ADD COLUMN IF NOT EXISTS credit_expiry text
    CHECK (credit_expiry IS NULL OR char_length(credit_expiry) <= 240),
  ADD COLUMN IF NOT EXISTS claim_deadline timestamptz,
  ADD COLUMN IF NOT EXISTS expiry_reason_none text
    CHECK (expiry_reason_none IS NULL OR char_length(expiry_reason_none) <= 400),
  ADD COLUMN IF NOT EXISTS official_verification_url text
    CHECK (official_verification_url IS NULL OR official_verification_url ~* '^https://[^\s/$.?#].[^\s]*$'),
  ADD COLUMN IF NOT EXISTS evidence_notes text
    CHECK (evidence_notes IS NULL OR char_length(evidence_notes) <= 2000),
  ADD COLUMN IF NOT EXISTS source_reviewed_by text
    CHECK (source_reviewed_by IS NULL OR char_length(source_reviewed_by) <= 160),
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'DRAFT'
    CHECK (review_status IN (
      'DRAFT',
      'NEEDS_VERIFICATION',
      'SOURCE_CHECKED',
      'ACTIVE',
      'PAUSED',
      'EXPIRED',
      'NEEDS_RECHECK'
    )),
  ADD COLUMN IF NOT EXISTS availability_status text NOT NULL DEFAULT 'UNKNOWN'
    CHECK (availability_status IN (
      'INDIA_AVAILABLE',
      'GLOBAL',
      'REGIONAL',
      'US_ONLY',
      'INSTITUTION_ONLY',
      'UNAVAILABLE_IN_INDIA',
      'UNKNOWN'
    )),
  ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_status_change timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS internal_admin_notes text
    CHECK (internal_admin_notes IS NULL OR char_length(internal_admin_notes) <= 2000);

-- Allow incomplete DRAFT / NEEDS_VERIFICATION candidates before review while requiring
-- validated HTTPS links before publishing ACTIVE offers.
ALTER TABLE public.offers
  ALTER COLUMN official_claim_url DROP NOT NULL;

ALTER TABLE public.offers
  DROP CONSTRAINT IF EXISTS offers_official_claim_url_check;
ALTER TABLE public.offers
  ADD CONSTRAINT offers_official_claim_url_check
  CHECK (official_claim_url IS NULL OR official_claim_url ~* '^https://[^\s/$.?#].[^\s]*$');

ALTER TABLE public.offer_reports
  DROP CONSTRAINT IF EXISTS offer_reports_report_reason_check;
ALTER TABLE public.offer_reports
  ADD CONSTRAINT offer_reports_report_reason_check
  CHECK (report_reason IN (
    'expired',
    'broken_link',
    'eligibility_changed',
    'benefit_changed',
    'inaccurate_terms',
    'region_restriction',
    'other'
  ));

-- Normalize existing review_status values with publication_status/verification_status
UPDATE public.offers
SET
  review_status = CASE
    WHEN publication_status = 'published' AND verification_status IN ('official_source_checked', 'eligibility_checked', 'recently_rechecked') THEN 'ACTIVE'
    WHEN verification_status = 'expired' THEN 'EXPIRED'
    WHEN verification_status = 'needs_review' THEN 'NEEDS_RECHECK'
    WHEN publication_status IN ('unpublished', 'archived') THEN 'PAUSED'
    WHEN verification_status IN ('official_source_checked', 'eligibility_checked', 'recently_rechecked') THEN 'SOURCE_CHECKED'
    ELSE 'DRAFT'
  END,
  is_published = (publication_status = 'published' AND verification_status IN ('official_source_checked', 'eligibility_checked', 'recently_rechecked')),
  availability_status = CASE
    WHEN 'IN' = ANY (country_availability) THEN 'INDIA_AVAILABLE'
    WHEN is_global = true THEN 'GLOBAL'
    ELSE 'REGIONAL'
  END
WHERE review_status = 'DRAFT';

CREATE INDEX IF NOT EXISTS idx_offers_labhsetu_active_catalog
  ON public.offers (review_status, is_published, availability_status, is_featured, last_checked_at DESC);

-- ----------------------------------------------------------------------------
-- 3. Normalized Country Eligibility Matrix Table
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.offer_countries (
  offer_id          uuid NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
  country_code      text NOT NULL CHECK (country_code ~ '^(GLOBAL|[A-Z]{2})$'),
  availability_type text NOT NULL DEFAULT 'eligible'
                      CHECK (availability_type IN ('eligible', 'excluded')),
  note              text CHECK (note IS NULL OR char_length(note) <= 300),
  created_at        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (offer_id, country_code, availability_type)
);

ALTER TABLE public.offer_countries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.offer_countries FROM anon;
GRANT SELECT ON public.offer_countries TO authenticated, anon;
GRANT INSERT, UPDATE, DELETE ON public.offer_countries TO authenticated;

CREATE POLICY "offer_countries_public_read"
  ON public.offer_countries FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.offers o
      WHERE o.id = offer_countries.offer_id
        AND o.review_status = 'ACTIVE'
        AND o.is_published = true
    )
    OR (SELECT public.is_offer_admin())
  );

CREATE POLICY "offer_countries_admin_write"
  ON public.offer_countries FOR ALL
  TO authenticated
  USING ((SELECT public.is_offer_admin()))
  WITH CHECK ((SELECT public.is_offer_admin()));

-- ----------------------------------------------------------------------------
-- 4. Phase 4 Strict Database Publish & Transition Gate
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.offers_enforce_workflow()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  allowed boolean := false;
  has_source boolean := false;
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

  -- Enforce LabhSetu Phase 4 publishing gate whenever ACTIVE or published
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

    IF NEW.updated_by IS NULL THEN
      RAISE EXCEPTION 'Cannot publish ACTIVE offer without administrator approval (updated_by)';
    END IF;

    SELECT EXISTS (
      SELECT 1 FROM public.offer_sources s WHERE s.offer_id = NEW.id
    ) INTO has_source;

    IF NOT has_source THEN
      RAISE EXCEPTION 'Cannot publish ACTIVE offer without at least one recorded offer_sources evidence entry';
    END IF;
  END IF;

  -- Synchronize legacy publication_status cleanly
  NEW.is_published := (NEW.review_status = 'ACTIVE' AND NEW.publication_status = 'published');

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Safe Public Views (ONLY ACTIVE + is_published, Real Counts per Category)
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
  (o.next_review_at IS NOT NULL AND o.next_review_at <= now()) AS is_review_overdue,
  COALESCE(o.provider_name, b.name) AS provider_name,
  o.short_description,
  o.full_description,
  o.offer_type,
  o.benefit_value,
  o.benefit_currency,
  o.plan_name,
  o.included_features,
  o.benefit_duration,
  o.offer_is_completely_free,
  o.free_trial_duration,
  o.excluded_countries,
  o.eligible_student_types,
  o.eligible_institution_types,
  o.minimum_age,
  o.student_email_required,
  o.accepted_email_domains,
  o.document_verification_available,
  o.verification_provider,
  o.institution_partnership_required,
  o.payment_method_required,
  o.payment_card_required,
  o.price_during_offer,
  o.price_after_offer,
  o.billing_currency,
  o.auto_renewal,
  o.cancellation_required,
  o.renewal_conditions,
  o.usage_limits,
  o.credit_expiry,
  o.claim_deadline,
  o.expiry_reason_none,
  o.official_verification_url,
  o.review_status,
  o.availability_status,
  o.is_featured,
  o.created_at
FROM public.offers o
JOIN public.brands b ON b.id = o.brand_id
JOIN public.categories c ON c.id = o.category_id
WHERE o.review_status = 'ACTIVE'
  AND o.is_published = true
  AND o.publication_status = 'published'
  AND o.verification_status <> 'archived';

CREATE OR REPLACE VIEW public.public_categories_view
WITH (security_barrier = true)
AS
SELECT
  c.id,
  c.slug,
  c.name,
  c.description,
  c.sort_order,
  COUNT(o.id)::integer AS active_offer_count
FROM public.categories c
LEFT JOIN public.offers o
  ON o.category_id = c.id
  AND o.review_status = 'ACTIVE'
  AND o.is_published = true
  AND o.publication_status = 'published'
  AND o.verification_status <> 'archived'
  AND (o.expires_at IS NULL OR o.expires_at > now())
GROUP BY c.id, c.slug, c.name, c.description, c.sort_order
ORDER BY c.sort_order ASC, c.name ASC;

GRANT SELECT ON public.public_offers_view TO anon, authenticated;
GRANT SELECT ON public.public_categories_view TO anon, authenticated;
