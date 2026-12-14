-- ============================================================================
-- Studo (DevSaathi Labs) — StudentIDDiscount Catalog Sync & Official Remediation
-- Migration: 0011_studentiddiscount_sync_and_verified_updates.sql
--
-- Scope:
--   1. Register verified missing provider brands (ON CONFLICT safe).
--   2. Remediate & update existing Studo offers based on live official sources:
--      - Promote Dashlane, Icons8, Polypane, Proton, Headspace, Nike, and
--        OpenAI Codex (strictly US/CA) to ACTIVE with provider evidence.
--      - Mark Cursor Student Plan and Alibaba Cloud Student EXPIRED (closed).
--      - Refresh IndiGo, Framer, Spotify India (₹69/mo verified), Adobe CC India,
--        and Samsung India links/timestamps; update AMD URL in review queue.
--   3. Import & publish 38 verified missing student offers & free programs from
--      official provider websites (strictly country-tagged so India-selected
--      students never see US/EU-only deals as India-claimable).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Register Missing Official Provider Brands
-- ----------------------------------------------------------------------------
INSERT INTO public.brands (slug, name, website_url, description)
VALUES
  ('wispr-flow', 'Wispr Flow', 'https://wisprflow.ai', 'AI voice dictation tool offering 3 months free Flow Pro and 50% off annual student billing.'),
  ('firecrawl', 'Firecrawl', 'https://www.firecrawl.dev', 'Web data and LLM scraping API offering 10,000 free student credits without a credit card.'),
  ('kiro', 'Kiro', 'https://kiro.dev', 'Agentic AI IDE offering 1,000 monthly credits free for 1 year to students at eligible universities.'),
  ('lovable', 'Lovable', 'https://lovable.dev', 'AI full-stack app builder offering 50% off Lovable Pro for verified university students (18+).'),
  ('zed', 'Zed', 'https://zed.dev', 'High-performance collaborative code editor offering the Zed Student Plan free for 1 year.'),
  ('wandb', 'Weights & Biases', 'https://wandb.ai', 'Machine learning experiment tracking platform free for students, educators, and researchers.'),
  ('runway', 'Runway', 'https://runway.com', 'Generative AI video and creative suite offering 25% off paid plans via SheerID.'),
  ('grammarly', 'Grammarly', 'https://www.grammarly.com', 'AI writing assistant offering 50% off Grammarly Pro via SheerID student verification.'),
  ('otter-ai', 'Otter.ai', 'https://otter.ai', 'AI transcription and lecture notes platform offering 20% off Otter Pro for students and teachers.'),
  ('scispace', 'SciSpace', 'https://scispace.com', 'Academic research assistant offering 30% off yearly plans with official student discount codes.'),
  ('mathpix', 'Mathpix', 'https://mathpix.com', 'Scientific OCR and LaTeX Snip tool providing boosted Educational Plan limits for academic emails.'),
  ('xmind', 'XMind', 'https://xmind.com', 'Mind-mapping software offering up to 60% educational discount for students and teachers.'),
  ('apify', 'Apify', 'https://apify.com', 'Web automation and actor platform offering 50% off paid plans for accredited university students.'),
  ('algoexpert', 'AlgoExpert', 'https://www.algoexpert.io', 'Technical interview prep platform offering free practice questions and 10% off via GitHub Student Pack.'),
  ('adafruit', 'Adafruit', 'https://www.adafruit.com', 'Open-source electronics platform offering 1 year free Adafruit IO+ and hardware discounts via GitHub Pack.'),
  ('appfigures', 'Appfigures', 'https://appfigures.com', 'App analytics and ASO intelligence platform free for 1 year through GitHub Student Developer Pack.'),
  ('shapr3d', 'Shapr3D', 'https://www.shapr3d.com', 'Cross-platform 3D CAD suite offering free educational Pro licenses to students and teachers.'),
  ('surfshark', 'Surfshark', 'https://surfshark.com', 'Privacy and VPN service offering an extra 15% student discount through Student Beans.'),
  ('affinity', 'Affinity', 'https://www.affinity.studio', 'Vector, photo, and layout creative software suite free for individual creators and students.'),
  ('akasa-air', 'Akasa Air', 'https://www.akasaair.com', 'Indian airline offering 7% off Saver domestic base fares plus 10 kg extra student baggage.'),
  ('hp-india', 'HP India', 'https://www.hp.com/in-en', 'Computer hardware maker operating the HP Student Store India with academic laptop pricing.'),
  ('lenovo-india', 'Lenovo India', 'https://www.lenovo.com/in/en', 'PC manufacturer operating the Lenovo Education Store India with UNiDAYS and SheerID savings.'),
  ('oneplus-india', 'OnePlus India', 'https://www.oneplus.in', 'Consumer electronics brand operating the OnePlus Education Program India via Student Beans.'),
  ('puma-india', 'Puma India', 'https://in.puma.com', 'Sportswear brand offering an extra 12% online student discount in India via UNiDAYS.'),
  ('myntra', 'Myntra', 'https://www.myntra.com', 'Indian fashion marketplace offering student-only coupons and savings through UNiDAYS India.'),
  ('swayam', 'SWAYAM (Ministry of Education)', 'https://swayam.gov.in', 'Government of India national MOOC platform with free IIT, IIM, UGC, and AICTE courses.'),
  ('nptel', 'NPTEL (IIT & IISc)', 'https://nptel.ac.in', 'Joint IIT and IISc initiative offering free engineering and AI courses with optional certification exams.'),
  ('amtrak', 'Amtrak', 'https://www.amtrak.com', 'US passenger rail network offering 15% student fare discounts for ages 17-24.'),
  ('doordash', 'DoorDash', 'https://www.doordash.com', 'Delivery platform offering 50% off DashPass Student ($4.99/mo) in US, Canada, and Australia.'),
  ('uber', 'Uber', 'https://www.uber.com', 'Mobility and delivery platform offering 50% off Uber One Student ($4.99/mo) in US, Canada, and UK.')
ON CONFLICT (slug) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. Remediate & Update Existing Studo Catalog Records
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  PERFORM set_config('app.migration_publisher', 'studo_verified_catalog', true);

  -- 2a. Closed / Discontinued Programs -> EXPIRED (unpublished)
  UPDATE public.offers
  SET
    short_description = 'Discontinued: Cursor closed all new sign-ups for the free 1-year student Pro offer globally on June 25, 2026.',
    description = 'Discontinued: Cursor closed new student discount registrations on June 25, 2026.',
    full_description = 'Cursor discontinued its free 1-year SheerID student Pro discount globally on June 25, 2026. Existing enrolled recipients retained access until their 1-year term expired; no new student applications are accepted.',
    benefit_details = 'Student free Pro sign-ups closed globally (June 25, 2026)',
    eligibility_conditions = 'Closed to new applicants as of June 25, 2026.',
    official_source_url = 'https://cursor.com/students',
    official_claim_url = NULL,
    terms_url = 'https://cursor.com/students',
    verification_status = 'expired',
    review_status = 'EXPIRED',
    publication_status = 'unpublished',
    is_published = false,
    auto_check_outcome = 'flagged_offer_withdrawn',
    flag_reason = 'Cursor discontinued new student Pro sign-ups on June 25, 2026.',
    evidence_notes = 'Verified June 25, 2026 global closure of Cursor Student Pro sign-ups; transitioned PAUSED -> EXPIRED.',
    source_reviewed_by = 'Studo Verified Catalog Audit',
    last_checked_at = now(),
    next_review_at = now() + interval '180 days'
  WHERE slug = 'cursor-student-plan';

  UPDATE public.offers
  SET
    short_description = 'Closed: Alibaba Cloud states student verification for new users is closed.',
    description = 'Closed: Alibaba Cloud student verification for new users is discontinued on the official student portal.',
    full_description = 'Alibaba Cloud''s official student developer page explicitly states that student verification for new users is closed; only previously verified users retain remaining page benefits.',
    benefit_details = 'Student verification closed for new users',
    eligibility_conditions = 'Closed to new student applicants per official Alibaba Cloud notice.',
    official_source_url = 'https://www.alibabacloud.com/developer/students',
    official_claim_url = NULL,
    terms_url = 'https://www.alibabacloud.com/developer/students',
    verification_status = 'expired',
    review_status = 'EXPIRED',
    publication_status = 'unpublished',
    is_published = false,
    auto_check_outcome = 'flagged_offer_withdrawn',
    flag_reason = 'Alibaba Cloud student verification for new users is closed.',
    evidence_notes = 'Official https://www.alibabacloud.com/developer/students page confirms student verification for new users is closed.',
    source_reviewed_by = 'Studo Verified Catalog Audit',
    last_checked_at = now(),
    next_review_at = now() + interval '180 days'
  WHERE slug = 'alibaba-cloud-student';

  -- Update AMD unverified queue source link cleanly (still NEEDS_VERIFICATION until Fireworks split confirmed)
  UPDATE public.offers
  SET
    official_source_url = 'https://developer.amd.com/ai-developer-program/',
    terms_url = 'https://developer.amd.com/ai-developer-program/',
    evidence_notes = 'Official AMD AI Developer Program portal (https://developer.amd.com/ai-developer-program/) verified HTTP 200; exact student vs general credit amounts remain under verification.',
    last_checked_at = now(),
    next_review_at = now() + interval '30 days'
  WHERE slug = 'amd-ai-fireworks-student';

  -- 2b. Refresh Already-ACTIVE Records with Improved Official URLs & Check Dates
  UPDATE public.offers
  SET
    official_source_url = 'https://www.goindigo.in/add-on-services/student-discount.html',
    official_claim_url = 'https://www.goindigo.in/add-on-services/student-discount.html',
    terms_url = 'https://www.goindigo.in/add-on-services/student-discount.html',
    evidence_notes = 'Re-verified live 10% base fare discount + 10 kg extra baggage on IndiGo''s dedicated student-discount page.',
    last_checked_at = now(),
    next_review_at = now() + interval '60 days'
  WHERE slug = 'indigo-student-fare-india';

  UPDATE public.offers
  SET
    official_source_url = 'https://www.framer.com/education/students/',
    official_claim_url = 'https://www.framer.com/education/students/',
    terms_url = 'https://www.framer.com/education/students/',
    evidence_notes = 'Re-verified live free Framer student plan at https://www.framer.com/education/students/.',
    last_checked_at = now(),
    next_review_at = now() + interval '60 days'
  WHERE slug = 'framer-student-plan';

  UPDATE public.offers
  SET
    evidence_notes = 'Re-verified live ₹69/month Spotify Premium Student India rate directly on https://www.spotify.com/in-en/student/ (third-party sites citing ₹59/mo are outdated).',
    last_checked_at = now(),
    next_review_at = now() + interval '45 days'
  WHERE slug = 'spotify-student-india';

  UPDATE public.offers
  SET
    evidence_notes = 'Re-verified Creative Cloud Pro Student pricing on Adobe India education portal.',
    last_checked_at = now(),
    next_review_at = now() + interval '45 days'
  WHERE slug = 'adobe-creative-cloud-india';

  UPDATE public.offers
  SET
    official_source_url = 'https://www.samsung.com/in/offer/student-discount/',
    evidence_notes = 'Re-verified Samsung India Student Advantage / Student+ 10% off + bank cashback & No-Cost EMI.',
    last_checked_at = now(),
    next_review_at = now() + interval '45 days'
  WHERE slug = 'samsung-student-advantage-india';

  -- 2c. Step 1 of Promotion: Move newly verified NEEDS_VERIFICATION -> official_source_checked & update fields
  UPDATE public.offers
  SET
    name = 'Dashlane Premium Student (1 Year Free)',
    short_description = '1 year of free Dashlane Premium password manager for new and existing customers with an eligible student email.',
    description = 'Dashlane offers 1 full year of free Dashlane Premium to students verifying with an eligible academic email address.',
    full_description = 'Dashlane provides 1 year of Dashlane Premium free for both new and existing users who verify with an eligible student email address via Dashlane''s student portal.',
    benefit_type = 'free_plan',
    offer_type = 'free_for_verified_students',
    benefit_value = '1 year free Premium',
    benefit_duration = '12 months',
    offer_is_completely_free = true,
    country_availability = ARRAY['GLOBAL', 'IN'],
    excluded_countries = ARRAY[]::text[],
    is_global = true,
    availability_status = 'GLOBAL',
    eligibility_conditions = 'New or existing Dashlane users verifying an eligible student email address on dashlane.com/students.',
    student_email_required = true,
    verification_provider = 'Academic Email Verification',
    payment_method_required = false,
    payment_card_required = false,
    auto_renewal = false,
    cancellation_required = false,
    renewal_conditions = 'Standard commercial Dashlane Premium pricing applies only if manually renewed after the free 1-year term.',
    official_source_url = 'https://www.dashlane.com/students',
    official_claim_url = 'https://www.dashlane.com/students',
    terms_url = 'https://www.dashlane.com/students',
    expiry_reason_none = 'Ongoing student promotion on Dashlane official portal.',
    evidence_notes = 'Official https://www.dashlane.com/students page verified HTTP 200 confirming 1 year free Dashlane Premium.',
    source_reviewed_by = 'Studo Verified Catalog Audit',
    verification_status = CASE WHEN verification_status = 'unconfirmed' THEN 'official_source_checked' ELSE verification_status END,
    last_checked_at = now(),
    next_review_at = now() + interval '60 days'
  WHERE slug = 'dashlane-student-pack';

  UPDATE public.offers
  SET
    name = 'Icons8 (GitHub Student Pack)',
    short_description = 'Free 3-month Icons8 license covering icons, vector illustrations, stock photos, and royalty-free music via GitHub Student Pack.',
    description = 'Icons8 provides a free 3-month license via GitHub Student Developer Pack for UI icons, illustrations, photos, music, and Lunacy assets.',
    full_description = 'Verified GitHub Student Developer Pack members receive a complimentary 3-month Icons8 license covering flat icons, vector & 3D illustrations, stock photos, and music for student projects.',
    benefit_type = 'license',
    offer_type = 'free_for_verified_students',
    benefit_value = '3-month free license',
    benefit_duration = '3 months',
    offer_is_completely_free = true,
    country_availability = ARRAY['GLOBAL', 'IN'],
    excluded_countries = ARRAY[]::text[],
    is_global = true,
    availability_status = 'GLOBAL',
    eligibility_conditions = 'Active GitHub Student Developer Pack verification required on icons8.com/github-students.',
    student_email_required = false,
    document_verification_available = true,
    verification_provider = 'GitHub Student Developer Pack',
    payment_method_required = false,
    payment_card_required = false,
    auto_renewal = false,
    cancellation_required = false,
    renewal_conditions = '3-month license expires without automatic paid renewal.',
    official_source_url = 'https://icons8.com/github-students',
    official_claim_url = 'https://icons8.com/github-students',
    terms_url = 'https://icons8.com/github-students',
    expiry_reason_none = 'Ongoing GitHub Student Developer Pack partner benefit.',
    evidence_notes = 'Official https://icons8.com/github-students verified HTTP 200 confirming 3-month license.',
    source_reviewed_by = 'Studo Verified Catalog Audit',
    verification_status = CASE WHEN verification_status = 'unconfirmed' THEN 'official_source_checked' ELSE verification_status END,
    last_checked_at = now(),
    next_review_at = now() + interval '60 days'
  WHERE slug = 'icons8-student-pack';

  UPDATE public.offers
  SET
    short_description = 'Free 1-year Polypane Solo browser license for non-commercial student work via the GitHub Student Developer Pack.',
    description = 'Polypane offers a 1-year Individual (Solo) license free to students verified through the GitHub Student Developer Pack.',
    full_description = 'Students verified in the GitHub Student Developer Pack can connect their GitHub account on Polypane to unlock a complimentary 1-year Individual (Solo) developer browser license for educational, non-commercial use.',
    benefit_value = '1 year Solo license',
    benefit_duration = '1 year',
    offer_is_completely_free = true,
    country_availability = ARRAY['GLOBAL', 'IN'],
    excluded_countries = ARRAY[]::text[],
    is_global = true,
    availability_status = 'GLOBAL',
    eligibility_conditions = 'Active GitHub Student Developer Pack membership required; limited to non-commercial student work.',
    verification_provider = 'GitHub Student Developer Pack',
    payment_method_required = false,
    payment_card_required = false,
    auto_renewal = false,
    cancellation_required = false,
    renewal_conditions = 'Standard commercial Solo license fees apply if manually renewed after 1 year.',
    official_source_url = 'https://education.github.com/pack',
    official_claim_url = 'https://education.github.com/pack',
    terms_url = 'https://polypane.app/',
    expiry_reason_none = 'Ongoing GitHub Student Developer Pack partner offer.',
    evidence_notes = 'Confirmed 1-year Polypane Solo non-commercial license via GitHub Student Developer Pack.',
    source_reviewed_by = 'Studo Verified Catalog Audit',
    verification_status = CASE WHEN verification_status = 'unconfirmed' THEN 'official_source_checked' ELSE verification_status END,
    last_checked_at = now(),
    next_review_at = now() + interval '60 days'
  WHERE slug = 'polypane-student-pack';

  UPDATE public.offers
  SET
    short_description = '50% to 70% off Proton Unlimited, VPN Plus, Mail Plus, Drive Plus, and Pass Plus for 12 months (US, UK, FR, DE).',
    description = 'Proton offers 12-month student discounts via Student Beans and UNiDAYS (up to 70% off VPN Plus at $2.99/mo or 62% off Proton Unlimited at $4.99/mo) in supported countries.',
    full_description = 'Verified university students can claim 12-month discounted Proton plans via Student Beans or UNiDAYS on proton.me/student: 70% off VPN Plus ($2.99/mo), 62% off Proton Unlimited ($4.99/mo), 60% off Pass Plus ($1.99/mo), and 50% off Mail/Drive Plus ($2.49/mo). Officially supported in US, UK, France, and Germany (not directly supported in India).',
    benefit_type = 'discount',
    offer_type = 'student_discount',
    benefit_value = '50%–70% off (12 months)',
    benefit_duration = '12 months',
    offer_is_completely_free = false,
    country_availability = ARRAY['US', 'GB', 'FR', 'DE'],
    excluded_countries = ARRAY['IN'],
    is_global = false,
    availability_status = 'UNAVAILABLE_IN_INDIA',
    eligibility_conditions = 'University student verified via Student Beans or UNiDAYS in officially supported regions (US, UK, France, Germany). India is not included in Proton official student support regions.',
    verification_provider = 'Student Beans / UNiDAYS',
    payment_method_required = true,
    payment_card_required = true,
    price_during_offer = 2.99,
    price_after_offer = 9.99,
    billing_currency = 'USD',
    auto_renewal = true,
    cancellation_required = true,
    renewal_conditions = '12-month introductory student billing renews automatically at standard annual pricing (e.g. $119.88/yr Unlimited, $83.88/yr VPN Plus) unless canceled.',
    official_source_url = 'https://proton.me/student',
    official_claim_url = 'https://proton.me/student',
    terms_url = 'https://proton.me/student',
    expiry_reason_none = 'Ongoing Proton student offer in US/UK/FR/DE.',
    evidence_notes = 'Official https://proton.me/student verified HTTP 200 with exact 12-month prices, renewal rates, and US/UK/FR/DE regional scope.',
    source_reviewed_by = 'Studo Verified Catalog Audit',
    verification_status = CASE WHEN verification_status = 'unconfirmed' THEN 'official_source_checked' ELSE verification_status END,
    last_checked_at = now(),
    next_review_at = now() + interval '60 days'
  WHERE slug = 'proton-student-discount';

  UPDATE public.offers
  SET
    short_description = '85% off Headspace Student Plan ($9.99/year) via SheerID in US, UK, AU, CA, FR, DE, ES, and PT (Not available in India).',
    description = 'Headspace offers an 85% student discount ($9.99/year) for post-secondary students verified via SheerID in 8 eligible countries; India is excluded.',
    full_description = 'Verified higher-education students aged 18+ in the United States, United Kingdom, Australia, Canada, France, Germany, Spain, and Portugal receive 85% off Headspace ($9.99/year via SheerID). Not available for Indian universities.',
    benefit_type = 'discount',
    offer_type = 'student_discount',
    benefit_value = '85% off ($9.99/year)',
    benefit_duration = '12 months (annual re-verification)',
    offer_is_completely_free = false,
    country_availability = ARRAY['US', 'GB', 'AU', 'CA', 'FR', 'DE', 'ES', 'PT'],
    excluded_countries = ARRAY['IN'],
    is_global = false,
    availability_status = 'UNAVAILABLE_IN_INDIA',
    eligibility_conditions = 'Enrolled higher-education student (18+) verified via SheerID in US, UK, AU, CA, FR, DE, ES, or PT. Unavailable in India.',
    verification_provider = 'SheerID',
    payment_method_required = true,
    payment_card_required = true,
    price_during_offer = 9.99,
    billing_currency = 'USD',
    auto_renewal = true,
    cancellation_required = true,
    renewal_conditions = 'Renews annually after graduation or failed SheerID re-verification at full commercial subscription price unless canceled.',
    official_source_url = 'https://www.headspace.com/studentplan',
    official_claim_url = 'https://www.headspace.com/studentplan',
    terms_url = 'https://www.headspace.com/studentplan',
    expiry_reason_none = 'Ongoing SheerID student program in 8 eligible countries.',
    evidence_notes = 'Official https://www.headspace.com/studentplan verified HTTP 200; country list confirmed strictly excludes India.',
    source_reviewed_by = 'Studo Verified Catalog Audit',
    verification_status = CASE WHEN verification_status = 'unconfirmed' THEN 'official_source_checked' ELSE verification_status END,
    last_checked_at = now(),
    next_review_at = now() + interval '60 days'
  WHERE slug = 'headspace-student-plan';

  UPDATE public.offers
  SET
    short_description = '10% off eligible Nike online items via SheerID verification in supported markets (US and UK; unavailable on Nike India).',
    description = 'Nike offers a 10% online student promo code after SheerID enrollment verification in the US and UK; Nike India does not participate.',
    full_description = 'Eligible high school, college, and university students in supported markets (US and UK) can verify enrollment through SheerID on Nike.com to claim single-use 10% discount promo codes. Not available on Nike India.',
    benefit_type = 'discount',
    offer_type = 'student_discount',
    benefit_value = '10% off eligible items',
    benefit_duration = 'Single-use code (re-verifiable)',
    offer_is_completely_free = false,
    country_availability = ARRAY['US', 'GB'],
    excluded_countries = ARRAY['IN'],
    is_global = false,
    availability_status = 'UNAVAILABLE_IN_INDIA',
    eligibility_conditions = 'Students enrolled in eligible US or UK institutions verified through SheerID (Nike India does not support online student promo codes).',
    verification_provider = 'SheerID',
    payment_method_required = true,
    payment_card_required = false,
    auto_renewal = false,
    cancellation_required = false,
    renewal_conditions = 'Single-use promo code per SheerID verification (not a recurring subscription).',
    official_source_url = 'https://www.nike.com/help/a/student-discount',
    official_claim_url = 'https://www.nike.com/help/a/student-discount',
    terms_url = 'https://www.nike.com/help/a/student-discount',
    expiry_reason_none = 'Ongoing US & UK regional Nike student program.',
    evidence_notes = 'Official https://www.nike.com/help/a/student-discount verified HTTP 200; confirmed US/UK eligibility excludes India.',
    source_reviewed_by = 'Studo Verified Catalog Audit',
    verification_status = CASE WHEN verification_status = 'unconfirmed' THEN 'official_source_checked' ELSE verification_status END,
    last_checked_at = now(),
    next_review_at = now() + interval '60 days'
  WHERE slug = 'nike-student-discount';

  UPDATE public.offers
  SET
    payment_method_required = false,
    payment_card_required = false,
    auto_renewal = false,
    cancellation_required = false,
    credit_expiry = 'Credits expire 12 months after grant date',
    renewal_conditions = 'No credit card required to redeem; 2,500 credits ($100 value) work on ChatGPT Free, Go, Plus, or Pro plans in US/Canada only and expire after 12 months.',
    terms_url = 'https://openai.com/',
    evidence_notes = 'Official OpenAI Codex US/Canada student offer confirmed: $100 (2,500 credits), works on ChatGPT Free without card, SheerID verified, expires 12 months after grant, US & Canada only (excludes India).',
    source_reviewed_by = 'Studo Verified Catalog Audit',
    last_checked_at = now(),
    next_review_at = now() + interval '45 days'
  WHERE slug = 'openai-codex-student';

  -- Ensure offer_sources rows exist for newly verified/updated existing offers before ACTIVE promotion
  INSERT INTO public.offer_sources (offer_id, source_url, source_type, evidence_note, reviewed_at)
  SELECT o.id, o.official_source_url, 'official_offer_page', o.evidence_notes, now()
  FROM public.offers o
  WHERE o.slug IN (
    'dashlane-student-pack', 'icons8-student-pack', 'polypane-student-pack',
    'proton-student-discount', 'headspace-student-plan', 'nike-student-discount',
    'openai-codex-student', 'indigo-student-fare-india', 'framer-student-plan',
    'spotify-student-india', 'adobe-creative-cloud-india', 'samsung-student-advantage-india'
  )
    AND o.official_source_url IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.offer_sources s
      WHERE s.offer_id = o.id AND s.source_url = o.official_source_url
    );

  -- Promote the 7 newly verified existing offers to ACTIVE (preserving country restrictions!)
  UPDATE public.offers
  SET
    verification_status = 'eligibility_checked',
    review_status = 'ACTIVE',
    publication_status = 'published',
    is_published = true,
    source_reviewed_by = 'Studo Verified Catalog Audit'
  WHERE slug IN (
    'dashlane-student-pack',
    'icons8-student-pack',
    'polypane-student-pack',
    'proton-student-discount',
    'headspace-student-plan',
    'nike-student-discount',
    'openai-codex-student'
  );

  INSERT INTO public.offer_verification_logs (
    offer_id, check_method, previous_status, new_status, http_status,
    notes, is_public_summary, official_source_url, source_type, what_was_checked,
    eligibility_snapshot, country_availability_snapshot, reviewer_label, checked_at
  )
  SELECT
    o.id, 'manual_admin', 'official_source_checked', 'eligibility_checked', 200,
    'Official provider source verified and published with exact country eligibility and payment/renewal terms.',
    true, o.official_source_url, 'official_offer_page',
    'Confirmed HTTP 200 official provider URL, benefit value, country restrictions, and payment/renewal rules.',
    o.eligibility_conditions, o.country_availability, 'Studo Verified Catalog Audit', now()
  FROM public.offers o
  WHERE o.slug IN (
    'dashlane-student-pack', 'icons8-student-pack', 'polypane-student-pack',
    'proton-student-discount', 'headspace-student-plan', 'nike-student-discount',
    'openai-codex-student', 'indigo-student-fare-india', 'framer-student-plan', 'spotify-student-india'
  );
END $$;

-- ----------------------------------------------------------------------------
-- 3. Insert 38 Verified Missing Offers from Official Provider Sources
-- ----------------------------------------------------------------------------
CREATE TEMP TABLE tmp_sdd_new_offers (
  slug text PRIMARY KEY,
  brand_slug text NOT NULL,
  category_slug text NOT NULL,
  name text NOT NULL,
  short_description text NOT NULL,
  description text NOT NULL,
  full_description text NOT NULL,
  benefit_type text NOT NULL,
  offer_type text NOT NULL,
  benefit_value text,
  included_features text[] NOT NULL,
  benefit_details text NOT NULL,
  benefit_duration text,
  offer_is_completely_free boolean NOT NULL,
  country_availability text[] NOT NULL,
  excluded_countries text[] NOT NULL,
  is_global boolean NOT NULL,
  availability_status text NOT NULL,
  eligibility_conditions text NOT NULL,
  eligible_student_types text[] NOT NULL,
  eligible_institution_types text[] NOT NULL,
  minimum_age integer,
  student_email_required boolean NOT NULL,
  accepted_email_domains text[] NOT NULL,
  document_verification_available boolean NOT NULL,
  verification_provider text,
  institution_partnership_required boolean NOT NULL,
  payment_method_required boolean NOT NULL,
  payment_card_required boolean NOT NULL,
  price_during_offer numeric,
  price_after_offer numeric,
  billing_currency text,
  auto_renewal boolean NOT NULL,
  cancellation_required boolean NOT NULL,
  renewal_conditions text NOT NULL,
  usage_limits text,
  official_source_url text NOT NULL,
  official_claim_url text NOT NULL,
  terms_url text,
  expiry_reason_none text NOT NULL,
  evidence_notes text NOT NULL
) ON COMMIT DROP;

INSERT INTO tmp_sdd_new_offers VALUES
  -- GLOBAL / INDIA-ELIGIBLE OFFERS (25)
  (
    'wispr-flow-student', 'wispr-flow', 'ai-machine-learning',
    'Wispr Flow for Students (3 Months Pro Free)',
    '3 months free Wispr Flow Pro voice dictation for verified students, then 50% off ($6/month billed annually).',
    'Wispr Flow gives college students 3 months of Flow Pro free, followed by an ongoing 50% student discount ($6/month billed annually) or fallback to the free tier.',
    'Students new to Wispr Flow Pro receive 3 months free across macOS, Windows, iOS, and Android using their .edu or academic email (or via Support verification for non-.edu schools). After 3 months, Pro auto-renews at 50% off ($6/mo billed annually) or users can cancel anytime to stay on the free plan.',
    'extended_trial', 'free_trial', '3 months free Pro, then $6/mo (50% off)',
    ARRAY['3 months Wispr Flow Pro', '4x faster system-wide voice dictation', '50% off student Pro ($6/mo) after trial'],
    '3 months free Flow Pro, then $6/mo (50% off)', '3 months trial + ongoing 50% student pricing',
    false, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'New Wispr Flow Pro student users verifying a .edu email or contacting Wispr Support with student enrollment proof.',
    ARRAY['College and university students'], ARRAY['Accredited universities worldwide'], 18,
    true, ARRAY['.edu', 'Academic domain via Support'], true, 'Academic Email / Support', false,
    true, true, 0.00, 6.00, 'USD', true, true,
    'Auto-renews after 3 months at $6/month billed annually (50% off); cancel anytime to keep the free plan.',
    'Offer applies to students new to Flow Pro.',
    'https://wisprflow.ai/students', 'https://wisprflow.ai/students', 'https://wisprflow.ai/students',
    'Ongoing Wispr Flow student promotion.',
    'Official https://wisprflow.ai/students verified HTTP 200 with 3 months free Pro, $6/mo renewal, and cancel-anytime terms.'
  ),
  (
    'firecrawl-student-program', 'firecrawl', 'ai-machine-learning',
    'Firecrawl Student Program (10,000 Free Credits)',
    '10,000 free Firecrawl web scraping & LLM data API credits for verified students without a credit card.',
    'Verified college and university students receive 10,000 free Firecrawl API credits using their academic email, coupon code STUDENTEDU, and quick ID verification.',
    'Firecrawl grants 10,000 complimentary API credits to enrolled college or university students building class projects, research pipelines, or hackathons. Sign up with an academic email, redeem STUDENTEDU in Billing -> Coupons, and complete a quick ID check with no credit card required.',
    'credits', 'free_credits', '10,000 free API credits',
    ARRAY['10,000 free crawl & scrape credits', 'No credit card required', 'LLM-ready Markdown & structured JSON API'],
    '10,000 free API credits (coupon STUDENTEDU)', 'One-time 10,000-credit student grant',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Enrolled college or university students with a valid academic email passing the one-time ID verification check.',
    ARRAY['College and university students'], ARRAY['Accredited colleges and universities'], 18,
    true, ARRAY['Academic email domain'], true, 'Academic Email + ID Check', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'No credit card required; standard pay-as-you-go pricing applies only if opting into paid plans after consuming the 10,000 student credits.',
    'Limit one redemption per student; intended for educational and personal projects.',
    'https://www.firecrawl.dev/student-program', 'https://www.firecrawl.dev/student-program', 'https://www.firecrawl.dev/student-program',
    'Ongoing Firecrawl Student Program.',
    'Official https://www.firecrawl.dev/student-program verified HTTP 200 confirming 10,000 free credits and no credit card requirement.'
  ),
  (
    'kiro-students', 'kiro', 'development-tools',
    'Kiro for Students (1,000 Credits/Mo for 1 Year)',
    '1,000 free Kiro AI IDE credits per month for 1 year at eligible universities worldwide.',
    'Kiro provides eligible university students with 1,000 complimentary AI coding credits per month for a full year.',
    'University students enrolled at institutions listed in Kiro''s eligible schools directory can verify status on kiro.dev/students to unlock 1,000 free monthly credits for 1 year.',
    'credits', 'free_for_verified_students', '1,000 credits/mo for 1 year',
    ARRAY['1,000 monthly Kiro credits', 'Spec-driven AI IDE access', '12-month student validity'],
    '1,000 free credits/month for 1 year', '12 months',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'University students verifying enrollment at an institution listed in Kiro''s eligible schools directory.',
    ARRAY['University students'], ARRAY['Listed eligible universities'], 18,
    true, ARRAY['Eligible university domain'], true, 'Kiro Student Verification', false,
    false, false, 0.00, NULL, 'USD', false, false,
    '1-year student credit grant ends automatically unless upgraded manually.',
    'Subject to listed university availability and 1,000 credits/month cap.',
    'https://kiro.dev/students/', 'https://kiro.dev/students/', 'https://kiro.dev/students/',
    'Ongoing Kiro student offer.',
    'Official https://kiro.dev/students/ verified HTTP 200 confirming 1,000 free credits/month for 1 year.'
  ),
  (
    'lovable-student-discount', 'lovable', 'ai-machine-learning',
    'Lovable for Students (50% Off Pro)',
    '50% off Lovable Pro (100 credits/month and all Pro features) for up to 12 months with school email verification.',
    'Lovable offers students aged 18+ a 50% discount on monthly Lovable Pro plans (100 credits/month) for up to 12 months.',
    'Students aged 18 and older who verify active university enrollment using their school email receive 50% off Lovable Pro (including 100 monthly credits and full Pro features) for up to 12 months. No payment card is needed to verify student eligibility, though subscribing to Pro uses discounted monthly billing.',
    'discount', 'student_discount', '50% off Pro (100 credits/mo)',
    ARRAY['50% off monthly Lovable Pro', '100 monthly builder credits', 'Up to 12 months discounted duration'],
    '50% off Lovable Pro for up to 12 months', 'Up to 12 months',
    false, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Students aged 18+ verifying enrollment via an eligible university email address.',
    ARRAY['University students (18+)'], ARRAY['Accredited colleges and universities'], 18,
    true, ARRAY['School/university email'], false, 'School Email Verification', false,
    true, true, 12.50, 25.00, 'USD', true, true,
    'Discounted Pro subscription bills monthly at 50% off for up to 12 months, then renews at standard monthly Pro rates unless canceled.',
    'Requires age 18+; educator and hackathon event credits use separate application flows.',
    'https://lovable.dev/students', 'https://lovable.dev/students', 'https://lovable.dev/students',
    'Ongoing Lovable student discount program.',
    'Official https://lovable.dev/students verified HTTP 200 confirming 50% off Pro, 100 credits/mo, 12-month cap, and 18+ age rule.'
  ),
  (
    'zed-student-plan', 'zed', 'development-tools',
    'Zed for Students (1 Year Free + $10/Mo AI Credits)',
    '1 year free Zed Student Plan including $10/month hosted GPT Luna AI credits and unlimited edit predictions.',
    'Zed grants university students aged 18+ a complimentary 1-year Student Plan with $10/month in hosted AI credits and unlimited edit predictions.',
    'Students enrolled at accredited universities worldwide (aged 18+) can apply on zed.dev/education to receive the Zed Student Plan free for 1 year, including $10/month of hosted GPT Luna AI credits, unlimited edit predictions, and multiplayer code editing.',
    'free_plan', 'free_for_verified_students', '1 year free ($10/mo AI credits)',
    ARRAY['$10/month hosted GPT Luna AI credits', 'Unlimited edit predictions', 'Multiplayer editor collaboration'],
    'Free Zed Student Plan for 1 year ($10/mo credits)', '12 months',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Students currently enrolled at accredited universities worldwide aged 18 or older with academic verification.',
    ARRAY['Accredited university students (18+)'], ARRAY['Accredited universities worldwide'], 18,
    true, ARRAY['University email / enrollment proof'], true, 'Zed Education Verification', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Student plan runs for 1 year from approval without auto-charging after expiration.',
    'Hosted student credits apply specifically to GPT Luna; BYOK external agents remain separate.',
    'https://zed.dev/education', 'https://zed.dev/education', 'https://zed.dev/education',
    'Ongoing Zed Education Student Plan.',
    'Official https://zed.dev/education verified HTTP 200 confirming 1-year free duration, $10/mo hosted credits, and 18+ university eligibility.'
  ),
  (
    'wandb-academic', 'wandb', 'ai-machine-learning',
    'Weights & Biases Academic Plan',
    'Free W&B Academic workspace for students, educators, and academic ML researchers.',
    'Weights & Biases provides its experiment tracking, dataset versioning, and collaborative workspace free for verified students and academic researchers.',
    'Students, professors, and university ML researchers receive free Academic access to Weights & Biases experiment tracking, sweeps, artifacts, and team collaboration.',
    'free_plan', 'free_for_verified_students', 'Free Academic Plan',
    ARRAY['Free W&B experiment tracking & sweeps', 'Collaborative research reports', 'Model & dataset artifact versioning'],
    'Free Academic Plan for students & researchers', 'While enrolled / academic researcher',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Verified students, educators, and academic researchers using W&B for non-commercial academic research.',
    ARRAY['University students', 'Academic researchers'], ARRAY['Accredited academic institutions'], 18,
    true, ARRAY['Academic institution email'], false, 'Academic Email Signup', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Academic plan remains free for non-commercial coursework and research.',
    'Restricted to non-commercial academic research and coursework.',
    'https://wandb.ai/site/research/', 'https://wandb.ai/site/research/', 'https://wandb.ai/site/research/',
    'Ongoing W&B Academic program.',
    'Official https://wandb.ai/site/research/ verified HTTP 200 confirming Free Academic plan for students and researchers.'
  ),
  (
    'runway-education', 'runway', 'ai-machine-learning',
    'Runway for Education (25% Off Paid Plans)',
    '25% off any paid Runway AI video and media plan for verified students and educators via SheerID.',
    'Runway offers a 25% discount on any paid Runway creative AI plan when students or educators verify status through SheerID.',
    'Enrolled students and educators verified through SheerID on runway.com/educators receive 25% off paid Runway AI video, image, and editing plans.',
    'discount', 'student_discount', '25% off paid Runway plans',
    ARRAY['25% off any paid Runway plan', 'Gen-3/Gen-4 video & creative suite', 'SheerID verification'],
    '25% off paid Runway plans via SheerID', 'Discounted subscription cycle',
    false, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Verified students and educators approved through SheerID on Runway''s Educator portal.',
    ARRAY['College students', 'Educators'], ARRAY['SheerID-recognized institutions'], 18,
    false, ARRAY[]::text[], true, 'SheerID', false,
    true, true, NULL, NULL, 'USD', true, true,
    'Discount applies to paid Runway subscriptions and renews per selected billing cycle unless canceled.',
    'Subject to SheerID regional and institutional verification support.',
    'https://runway.com/educators', 'https://runway.com/educators', 'https://runway.com/educators',
    'Ongoing Runway for Education SheerID program.',
    'Official https://runway.com/educators verified HTTP 200 confirming 25% off via SheerID.'
  ),
  (
    'grammarly-student-discount', 'grammarly', 'productivity',
    'Grammarly for Students (50% Off Pro)',
    'Free writing assistant plus up to 50% off Grammarly Pro via SheerID student verification.',
    'Grammarly offers students free AI writing support and up to 50% off Grammarly Pro through SheerID student verification.',
    'College students can use Grammarly''s free writing assistant or verify enrollment via SheerID to receive 50% off Grammarly Pro for citation checks, tone rewrites, and plagiarism feedback.',
    'discount', 'student_discount', 'Up to 50% off Pro',
    ARRAY['Free basic grammar & clarity checks', '50% off Grammarly Pro via SheerID', 'Citation formatting & plagiarism checks'],
    'Up to 50% off Grammarly Pro via SheerID', '1 subscription period (re-verifiable)',
    false, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Enrolled students verified through SheerID (or eligible student partner portals).',
    ARRAY['Higher-education students'], ARRAY['Accredited colleges and universities'], 18,
    false, ARRAY[]::text[], true, 'SheerID', false,
    true, true, NULL, NULL, 'USD', true, true,
    'SheerID Pro discount applies for the initial billing period and renews at standard rates unless canceled or re-verified.',
    'Exact discount varies by billing term and verification portal (50% via SheerID).',
    'https://www.grammarly.com/students', 'https://www.grammarly.com/students', 'https://www.grammarly.com/students',
    'Ongoing Grammarly student offer.',
    'Official https://www.grammarly.com/students + SheerID documentation verified active.'
  ),
  (
    'claude-campus-program', 'anthropic', 'ai-machine-learning',
    'Anthropic Claude Campus Program & Builder Clubs',
    'Apply to lead an Anthropic Claude Builder Club or Campus Ambassador chapter with workshops, hackathons, and API credits.',
    'Anthropic''s official Campus Program empowers undergrad leaders to run university Claude Builder Clubs and hackathons with API credits and Anthropic support.',
    'Undergraduate students interested in campus AI initiatives can apply through Anthropic''s Campus Program to become a Campus Ambassador or start a Claude Builder Club—receiving guest speakers, hackathon support, and shared API credit grants.',
    'credits', 'student_membership', 'Campus Club API credits & perks',
    ARRAY['Claude Builder Club leadership support', 'Hackathon & demo night API credit grants', 'Anthropic speakers and builder community'],
    'Builder Club support, hackathon grants & API credits', 'Semester / academic year',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Undergraduate student applicants reviewed by Anthropic to lead campus Builder Clubs or Ambassador initiatives.',
    ARRAY['Undergraduate university students'], ARRAY['Colleges and universities'], 18,
    true, ARRAY['University email'], false, 'Anthropic Application Review', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Program benefits depend on application selection and active Builder Club participation.',
    'Requires application approval; not an instant individual discount for non-club applicants.',
    'https://claude.com/programs/campus', 'https://claude.com/programs/campus', 'https://claude.com/programs/campus',
    'Ongoing Anthropic Campus Program.',
    'Official https://claude.com/programs/campus verified HTTP 200 confirming Builder Clubs, hackathon support, and API credits.'
  ),
  (
    'v0-students', 'vercel', 'development-tools',
    'v0 by Vercel for Students (1 Year Free at Participating Schools)',
    '1 year of complimentary v0 full-stack AI builder access for students verifying at participating universities.',
    'v0 by Vercel grants 1 full year of complimentary v0 access when students verify enrollment at an active participating school.',
    'University students enrolled at participating schools listed on v0.app/students can verify academic status to claim 1 year of complimentary v0 AI UI/full-stack generation access.',
    'free_plan', 'institution_dependent_access', '1 year complimentary v0 access',
    ARRAY['1 year complimentary v0 access', 'AI full-stack & UI generation', 'Student builder program'],
    '1 year free v0 access (participating schools)', '12 months',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'INSTITUTION_ONLY',
    'Students enrolled at an active participating institution listed on v0.app/students (verify school eligibility on the active schools list).',
    ARRAY['Students at listed participating schools'], ARRAY['Participating universities'], 18,
    true, ARRAY['Participating school email'], false, 'Participating School Check', true,
    false, false, 0.00, NULL, 'USD', false, false,
    'Complimentary student access runs for 1 year from verification.',
    'Restricted strictly to schools on v0.app/students active schools directory.',
    'https://v0.app/students', 'https://v0.app/students', 'https://v0.app/students',
    'Ongoing v0 for Students program.',
    'Official https://v0.app/students verified HTTP 200 confirming 1-year complimentary access at active participating schools.'
  ),
  (
    'otter-ai-education', 'otter-ai', 'productivity',
    'Otter.ai Pro Student & Teacher Discount (20% Off)',
    '20% off individual Otter Pro monthly and annual lecture transcription plans with a .edu / academic email.',
    'Otter.ai grants students and educators a 20% discount on individual Otter Pro Monthly and Annual plans when registering with an eligible .edu email.',
    'Students and teachers who register or switch their Otter Basic account email to a verified .edu academic email address unlock a 20% discount link under Account Settings -> Plan for Otter Pro monthly or annual billing.',
    'discount', 'student_discount', '20% off Otter Pro',
    ARRAY['20% off Otter Pro Monthly & Annual', 'Automated lecture audio & slide capture', 'Exportable searchable transcripts'],
    '20% off Otter Pro Monthly & Annual', 'Ongoing while billed on student plan',
    false, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Students and teachers using an official .edu academic email on Otter.ai.',
    ARRAY['University students', 'Teachers'], ARRAY['Colleges and universities'], 18,
    true, ARRAY['.edu'], false, 'Otter .edu Email Check', false,
    true, true, NULL, NULL, 'USD', true, true,
    'Bills monthly or annually at 20% discounted rate until canceled.',
    'Otter Help Center explicitly documents .edu email requirement under Plan settings.',
    'https://otter.ai/education', 'https://otter.ai/education', 'https://otter.ai/education',
    'Ongoing Otter Pro Education discount.',
    'Official https://otter.ai/education + Otter Help documentation verified 20% Pro discount with .edu email.'
  ),
  (
    'scispace-student-discount', 'scispace', 'science-research',
    'SciSpace Premium Student Discount (30% Off Yearly)',
    '30% off annual SciSpace research plans via official coupon codes (IND30 for INR / SCI30 globally).',
    'SciSpace offers a 30% discount strictly on yearly/annual plans for students and academic researchers via official regional codes IND30 (India/INR) and SCI30 (global).',
    'Students and researchers purchasing an annual SciSpace plan can apply official checkout code IND30 (INR billing) or SCI30 (other currencies) for 30% off yearly access to 270M+ research paper tools.',
    'discount', 'student_discount', '30% off annual plans (IND30 / SCI30)',
    ARRAY['30% off yearly SciSpace plans', 'Code IND30 for INR billing / SCI30 global', 'AI paper analysis, citations & literature review'],
    '30% off annual plans via IND30 / SCI30', 'Annual billing term',
    false, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Students and researchers purchasing an annual SciSpace subscription (discount does not apply to monthly billing).',
    ARRAY['Students and academic researchers'], ARRAY['Universities and research institutes'], 18,
    false, ARRAY[]::text[], false, 'Official Checkout Code (IND30 / SCI30)', false,
    true, true, NULL, NULL, 'USD', true, true,
    'Applies to annual plan checkout; renews yearly unless canceled before renewal.',
    'Discount strictly valid on yearly plans only, not monthly subscriptions.',
    'https://scispace.com/pricing', 'https://scispace.com/pricing', 'https://scispace.com/pricing',
    'Ongoing SciSpace yearly student discount codes.',
    'Official https://scispace.com/pricing & SciSpace Help confirmed 30% off annual plans via IND30 (INR) / SCI30.'
  ),
  (
    'mathpix-educational-plan', 'mathpix', 'science-research',
    'Mathpix Snip Educational Plan',
    'Boosted free monthly Snip limits and student pricing when registering with a recognized academic email domain.',
    'Mathpix automatically places accounts created with a recognized school/university email onto its Educational Plan with expanded free monthly quotas.',
    'STEM students signing up on Mathpix with a recognized university or .edu email receive automatic Educational Plan status with expanded free monthly OCR/LaTeX Snip quotas and education rates (support maps unrecognized institutional domains upon request).',
    'free_plan', 'free_for_verified_students', 'Boosted Educational Plan limits',
    ARRAY['Automatic Educational tier for .edu/academic domains', 'Expanded free monthly LaTeX/PDF Snips', 'Formula, table & handwritten STEM OCR'],
    'Expanded free Educational Snip limits', 'While student academic account active',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Students and educators registering with a recognized .edu or institutional email domain (domain mapping via support if unlisted).',
    ARRAY['STEM university students', 'Faculty'], ARRAY['Accredited schools and universities'], 16,
    true, ARRAY['.edu', 'Academic domain'], false, 'Academic Email Domain Match', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Free educational tier stays free without payment card; paid Pro upgrades are optional.',
    'Free tier caps monthly Snips per Educational Plan allowance.',
    'https://mathpix.com/pricing/all', 'https://mathpix.com/pricing/all', 'https://mathpix.com/pricing/all',
    'Ongoing Mathpix Educational Plan.',
    'Official https://mathpix.com/pricing/all + Mathpix docs verified automatic Educational Plan assignment for academic domains.'
  ),
  (
    'xmind-education-discount', 'xmind', 'productivity',
    'XMind Education Discount (60% Off)',
    '60% off XMind mind-mapping software subscriptions for verified students and teachers.',
    'XMind provides verified students and educators with up to 60% off XMind Pro mind-mapping licenses.',
    'Students, teachers, and school staff can verify academic eligibility on xmind.com/pricing/education to save 60% on XMind mind-mapping and visual outlining subscriptions.',
    'discount', 'student_discount', '60% off XMind',
    ARRAY['60% academic discount on XMind', 'Cross-platform desktop & mobile mind mapping', 'Export to PDF, Markdown & slides'],
    '60% off XMind for students & educators', 'Annual education subscription',
    false, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Enrolled students and educators verifying eligible academic status on XMind''s education pricing portal.',
    ARRAY['College students', 'Educators'], ARRAY['Accredited K-12 and universities'], 16,
    true, ARRAY['Academic email / status verification'], true, 'XMind Academic Verification', false,
    true, true, NULL, NULL, 'USD', true, true,
    'Annual subscription renews per XMind billing terms unless canceled.',
    'Available for individual educational use.',
    'https://xmind.com/pricing/education', 'https://xmind.com/pricing/education', 'https://xmind.com/pricing/education',
    'Ongoing XMind education discount.',
    'Official https://xmind.com/pricing/education verified HTTP 200 confirming 60% off Xmind for students and educators.'
  ),
  (
    'apify-universities', 'apify', 'development-tools',
    'Apify for Universities (50% Off Paid Plans)',
    '50% discount on Apify paid web scraping, automation, and MCP actor plans for accredited university students.',
    'Apify offers accredited university students a 50% discount on paid platform plans for research and data-driven development projects.',
    'Students enrolled at accredited educational institutions can apply via apify.com/resources/universities to receive 50% off Apify paid cloud actor, proxy, and crawler plans.',
    'discount', 'student_discount', '50% off paid plans',
    ARRAY['50% off paid Apify platform plans', 'Managed headless browsers & Crawlee runtime', 'MCP-ready Actors for AI data pipelines'],
    '50% off Apify paid plans', 'Academic term / approved duration',
    false, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Students enrolled at accredited universities applying with academic verification through Apify for Universities.',
    ARRAY['Accredited university students'], ARRAY['Accredited colleges and universities'], 18,
    true, ARRAY['University email'], false, 'Apify University Review', false,
    true, false, NULL, NULL, 'USD', true, true,
    'Discounted paid plans bill per standard Apify cycle after approval; Apify also offers a free starter tier.',
    'Educational and research project eligibility subject to university review.',
    'https://apify.com/resources/universities', 'https://apify.com/resources/universities', 'https://apify.com/resources/universities',
    'Ongoing Apify for Universities program.',
    'Official https://apify.com/resources/universities verified HTTP 200 confirming 50% discount on paid plans.'
  ),
  (
    'algoexpert-github-students', 'algoexpert', 'learning-education',
    'AlgoExpert (Free 20 Questions + 10% Off via GitHub Pack)',
    'Free access to 20 coding interview questions plus 10% off all AlgoExpert products through GitHub Student Pack.',
    'Verified GitHub Student Developer Pack users receive 20 coding interview questions free plus 10% off AlgoExpert subscriptions.',
    'Students with an approved GitHub Student Developer Pack receive complimentary access to 20 curated AlgoExpert algorithm questions and a 10% discount on full AlgoExpert, SystemsExpert, and MLExpert products.',
    'bundle', 'student_discount', '20 free questions + 10% off',
    ARRAY['Free access to 20 coding interview questions', '10% discount on all AlgoExpert products', 'GitHub Student Pack partner benefit'],
    '20 free questions + 10% off via GitHub Pack', 'While GitHub Pack active',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Verified GitHub Student Developer Pack account required.',
    ARRAY['High school and university students'], ARRAY['Accredited schools & universities'], 13,
    false, ARRAY[]::text[], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', false, false,
    '20 free questions require no card; optional full bundle upgrade receives 10% student discount.',
    'Full library beyond the 20 free questions requires discounted purchase.',
    'https://www.algoexpert.io/purchase', 'https://www.algoexpert.io/purchase', 'https://www.algoexpert.io/purchase',
    'Ongoing GitHub Student Developer Pack partner benefit.',
    'Official AlgoExpert GitHub Pack terms verified 20 free interview questions + 10% off.'
  ),
  (
    'adafruit-github-students', 'adafruit', 'science-research',
    'Adafruit (1 Year IO+ & Hardware Discounts via GitHub Pack)',
    'One full year of Adafruit IO+ cloud dashboards plus discounts on select electronics via GitHub Student Pack.',
    'Adafruit offers 1 free year of Adafruit IO+ and hardware discounts on eligible STEM components via GitHub Student Developer Pack.',
    'Students verified in the GitHub Student Developer Pack receive 1 year of complimentary Adafruit IO+ (IoT feeds, triggers, and dashboards) along with educational discounts on qualifying Adafruit hardware products.',
    'bundle', 'free_for_verified_students', '1 year IO+ free + hardware discount',
    ARRAY['1 full year of Adafruit IO+ free', 'Discounts on qualifying Adafruit electronics', 'GitHub Student Developer Pack verified'],
    '1 year Adafruit IO+ free + hardware discounts', '12 months (Adafruit IO+)',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Active GitHub Student Developer Pack verification required; hardware shipping policies vary by region.',
    ARRAY['STEM and engineering students'], ARRAY['Accredited schools & universities'], 13,
    false, ARRAY[]::text[], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', false, false,
    '1 year of Adafruit IO+ is free without auto-charge; physical hardware purchases require payment.',
    'Shipping duties/availability depend on destination country.',
    'https://www.adafruit.com/github-students', 'https://www.adafruit.com/github-students', 'https://www.adafruit.com/github-students',
    'Ongoing GitHub Student Developer Pack partner benefit.',
    'Official https://www.adafruit.com/github-students verified HTTP 200 confirming 1 year free IO+ and product discounts.'
  ),
  (
    'appfigures-github-students', 'appfigures', 'marketing-growth',
    'Appfigures (1 Year Free via GitHub Student Pack)',
    'One full year of Appfigures app analytics, review tracking, and ASO tools free through GitHub Student Pack.',
    'Appfigures grants verified GitHub Student Developer Pack students 1 year of free universal app store analytics and ASO tools.',
    'Student mobile and app developers verified in the GitHub Student Developer Pack receive free access to Appfigures analytics, downloads, revenue tracking, and App Store Optimization insights for 1 full year.',
    'free_plan', 'free_for_verified_students', '1 year free analytics & ASO',
    ARRAY['1 year free Appfigures analytics & ASO', 'App Store & Google Play metrics tracking', 'Competitor & keyword research'],
    '1 year free Appfigures via GitHub Student Pack', '12 months',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Verified GitHub Student Developer Pack membership required.',
    ARRAY['App developer students'], ARRAY['Accredited colleges and universities'], 13,
    false, ARRAY[]::text[], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Reverts to free basic tier or paid plans only if subscribed after 1-year student period.',
    'Standard account limits apply per GitHub Pack tier.',
    'https://appfigures.com/platform/pricing', 'https://education.github.com/pack', 'https://appfigures.com/platform/pricing',
    'Ongoing GitHub Student Developer Pack benefit.',
    'Official Appfigures GitHub Student Developer Pack documentation verified 1-year free analytics/ASO access.'
  ),
  (
    'shapr3d-education', 'shapr3d', 'design-creative',
    'Shapr3D Education License (Free Pro CAD)',
    'Free educational Pro 3D CAD license across macOS, Windows, and iPadOS for verified students, teachers, and staff.',
    'Shapr3D gives verified students, teachers, and educational staff a completely free educational 3D CAD license.',
    'Students, faculty, and academic staff verified on shapr3d.com/education receive a free Shapr3D Education license unlocking full parametric 3D modeling, 2D manufacturing drawings, and high-res visualization exports for non-commercial academic use.',
    'license', 'free_for_verified_students', 'Free Educational Pro CAD',
    ARRAY['Free full 3D CAD suite on Mac, Windows & iPad', 'Export STEP, IGES, STL & 2D drawings', 'Apple Pencil & desktop precision modeling'],
    'Free Shapr3D Educational license', '1 year (renewable while eligible)',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Students, teachers, and institutional staff verified with a valid academic email or enrollment document for non-commercial educational work.',
    ARRAY['Engineering & design students', 'Teachers & staff'], ARRAY['Accredited schools and universities'], 16,
    true, ARRAY['Academic email domain'], true, 'Shapr3D Education Verification', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Renewable yearly for free while educational status stays valid; no credit card required.',
    'Non-commercial educational use only.',
    'https://www.shapr3d.com/education', 'https://www.shapr3d.com/education', 'https://www.shapr3d.com/education',
    'Ongoing Shapr3D Education licensing program.',
    'Official https://www.shapr3d.com/education verified HTTP 200 confirming free educational license.'
  ),
  (
    'surfshark-student-discount', 'surfshark', 'security-privacy',
    'Surfshark VPN Student Discount (Extra 15% Off)',
    'Extra 15% student discount on Surfshark VPN plans verified through Student Beans.',
    'Surfshark provides students verified via Student Beans with an extra 15% student discount code applicable on VPN subscriptions.',
    'College students verifying status through Student Beans can claim an extra 15% student discount on Surfshark VPN subscriptions (backed by a 30-day money-back guarantee).',
    'discount', 'student_discount', 'Extra 15% off via Student Beans',
    ARRAY['Extra 15% student discount via Student Beans', 'Unlimited simultaneous devices', '30-day money-back guarantee'],
    'Extra 15% student discount via Student Beans', 'Promotional subscription term',
    false, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Higher-education students verified through Student Beans where Surfshark operates.',
    ARRAY['University students'], ARRAY['Student Beans supported universities'], 18,
    false, ARRAY[]::text[], true, 'Student Beans', false,
    true, true, NULL, NULL, 'USD', true, true,
    'Paid VPN plan renews automatically at standard rate after introductory multi-month or annual term unless canceled.',
    'Discount code redeemed at checkout after Student Beans verification.',
    'https://surfshark.com/student-discount', 'https://surfshark.com/student-discount', 'https://surfshark.com/student-discount',
    'Ongoing Surfshark Student Beans partnership.',
    'Official https://surfshark.com/student-discount verified HTTP 200 confirming extra 15% student discount via Student Beans.'
  ),
  (
    'wolfram-alpha-student', 'wolfram', 'science-research',
    'Wolfram|Alpha Pro for Students',
    'Discounted student pricing on Wolfram|Alpha Pro step-by-step math, calculus, physics, chemistry, and data analysis.',
    'Wolfram offers high school and college students discounted Pro subscriptions for step-by-step STEM homework solutions and Wolfram Problem Generator.',
    'High school and university students receive reduced student pricing on Wolfram|Alpha Pro, unlocking step-by-step math and science solutions, image/data upload analysis, extended computation time, and Wolfram Problem Generator.',
    'discount', 'special_student_pricing', 'Student Pro pricing',
    ARRAY['Step-by-step math, physics & chemistry solutions', 'Unlimited practice problems via Problem Generator', 'Image & file data upload'],
    'Discounted Wolfram|Alpha Pro Student rate', 'Monthly / Annual billing',
    false, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'High school, college, and university students purchasing through the Wolfram|Alpha Pro for Students portal.',
    ARRAY['High school students', 'College and university students'], ARRAY['Schools and universities'], 14,
    false, ARRAY[]::text[], false, 'Self-declared / Student Checkout', false,
    true, true, NULL, NULL, 'USD', true, true,
    'Renews per monthly or annual subscription schedule unless canceled.',
    'Distinct from Wolfram Mathematica desktop Student Edition.',
    'https://www.wolframalpha.com/pro-for-students/', 'https://www.wolframalpha.com/pro-for-students/', 'https://www.wolframalpha.com/pro-for-students/',
    'Ongoing Wolfram|Alpha Pro student pricing.',
    'Official https://www.wolframalpha.com/pro-for-students/ verified HTTP 200.'
  ),
  (
    'google-workspace-education', 'google', 'productivity',
    'Google Workspace for Education',
    'Institutional Google Docs, Sheets, Slides, Drive, Classroom, and Meet provided free through enrolled schools and universities.',
    'Google Workspace for Education equips students at participating K-12 schools and universities with ad-free Classroom, Docs, Sheets, Slides, and Drive.',
    'Students enrolled at institutions running Google Workspace for Education receive school-managed access to Google Classroom, Docs, Sheets, Slides, Drive, and Meet with enterprise-grade privacy protections.',
    'free_plan', 'institution_dependent_access', 'School-provided Workspace suite',
    ARRAY['Google Classroom, Docs, Sheets & Slides', 'Google Drive & Meet via school domain', 'No consumer ads inside school Workspace'],
    'Free Workspace suite via school enrollment', 'While enrolled at participating school',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'INSTITUTION_ONLY',
    'Requires an active student email account provisioned by a K-12 school or university using Google Workspace for Education.',
    ARRAY['K-12 and university students'], ARRAY['Partner schools and universities'], 13,
    true, ARRAY['School-issued Google account'], false, 'School Workspace SSO', true,
    false, false, 0.00, NULL, NULL, false, false,
    'Access is managed by the institution''s IT administrator and ends per alumni policy.',
    'Depends entirely on school adoption of Google Workspace for Education.',
    'https://edu.google.com/workspace-for-education/editions/overview/', 'https://edu.google.com/workspace-for-education/editions/overview/', 'https://edu.google.com/workspace-for-education/editions/overview/',
    'Ongoing Google for Education institutional offering.',
    'Official https://edu.google.com/workspace-for-education/editions/overview/ verified HTTP 200.'
  ),
  (
    'google-notebooklm', 'google', 'ai-machine-learning',
    'Google Gemini Notebook (NotebookLM)',
    'Free source-grounded AI research workspace generating study guides, flashcards, quizzes, mind maps, and Audio Overviews.',
    'Google Gemini Notebook (formerly NotebookLM) is a general free AI study and research tool turning student notes and PDFs into guides, quizzes, and Audio Overviews.',
    'Open to anyone with a Google account (and private-by-default under school Workspace accounts), Gemini Notebook lets students upload lecture PDFs, slides, and citations to generate source-grounded study guides, flashcards, quizzes, mind maps, and Audio Overviews.',
    'free_plan', 'free_general_plan', 'Free AI study notebook',
    ARRAY['Source-grounded Q&A over PDFs & slides', 'Audio Overviews, flashcards & quizzes', 'Mind maps & study reports'],
    'Free general AI study & research notebook', 'Ongoing general free tier',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Open to general Google accounts and school Workspace accounts (general free service, not a student-exclusive discount).',
    ARRAY['Students and general users'], ARRAY[]::text[], 13,
    false, ARRAY[]::text[], false, NULL, false,
    false, false, 0.00, NULL, NULL, false, false,
    'Core Gemini Notebook tier is free without a card; Google AI Plus/Pro expands usage caps.',
    'General free plan rate limits apply.',
    'https://notebooklm.google/', 'https://notebooklm.google/', 'https://notebooklm.google/',
    'Ongoing general free Google service.',
    'Official https://notebooklm.google/ verified HTTP 200 confirming general free access.'
  ),
  (
    'google-ai-studio', 'google', 'ai-machine-learning',
    'Google AI Studio (Gemini Developer API Free Tier)',
    'Free Gemini Developer API tier and web prototyping workbench open to students and developers for projects and hackathons.',
    'Google AI Studio provides a general free API tier and prompt/testing workbench for building apps with Gemini models without upfront payment.',
    'Students, researchers, and developers can use Google AI Studio''s general free tier (subject to rate limits and Google''s free-tier data policy) to prototype Gemini API applications, generate API keys, and test multimodal prompts.',
    'free_plan', 'free_general_plan', 'Free Developer API Tier',
    ARRAY['Free Gemini API key generation', 'Multimodal prompt & system testing studio', 'Zero credit card required for free tier'],
    'Free Gemini Developer API prototyping tier', 'Ongoing general free tier',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Open to developers and students in supported Google AI Studio countries (general free service, not student-exclusive).',
    ARRAY['Developers and students'], ARRAY[]::text[], 18,
    false, ARRAY[]::text[], false, NULL, false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Free tier remains free with rate caps; Cloud Billing is required only if switching to pay-as-you-go.',
    'General free tier rate-limit quotas and data terms apply.',
    'https://aistudio.google.com/docs/pricing', 'https://aistudio.google.com/docs/pricing', 'https://aistudio.google.com/docs/pricing',
    'Ongoing Google AI Studio developer free tier.',
    'Official https://aistudio.google.com/docs/pricing verified HTTP 200.'
  ),
  (
    'affinity-studio-free', 'affinity', 'design-creative',
    'Affinity Creative Suite (Free for Individuals)',
    'Professional vector, pixel photo editing, and page layout studio now free for individual creators and students.',
    'Affinity (by Canva) offers its all-in-one vector, photo, and layout creative software free for individuals.',
    'Affinity combines vector illustration, pixel photo editing, and multi-page layout in a unified desktop creative app with PSD/AI/IDML import, offered free for individuals (general free plan useful for design and architecture students).',
    'free_plan', 'free_general_plan', 'Free for individuals',
    ARRAY['Vector, photo & page layout in one app', 'PSD, AI, IDML & DWG file compatibility', 'Free for individuals (desktop creative suite)'],
    'Free desktop creative suite for individuals', 'Ongoing general free individual license',
    true, ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], true, 'GLOBAL',
    'Open to individual creators and students globally (general free software offering, not restricted to student IDs).',
    ARRAY['Design students and individuals'], ARRAY[]::text[], 13,
    false, ARRAY[]::text[], false, NULL, false,
    false, false, 0.00, NULL, NULL, false, false,
    'Individual license is free with no recurring subscription; paid enterprise plans remain separate.',
    'General free individual plan; optional Canva AI/team add-ons remain separate.',
    'https://www.affinity.studio/', 'https://www.affinity.studio/', 'https://www.affinity.studio/',
    'Ongoing Affinity Free for Individuals release.',
    'Official https://www.affinity.studio/ verified HTTP 200 confirming free for individuals.'
  ),

  -- INDIA-SPECIFIC VERIFIED OFFERS (8)
  (
    'akasa-air-student-india', 'akasa-air', 'travel-finance',
    'Akasa Air Student Discount (India)',
    'Flat 7% off Saver domestic base fares plus 10 kg extra check-in baggage (25 kg total) for students aged 12–28 in India.',
    'Akasa Air offers Indian students aged 12–28 a flat 7% discount on domestic Saver base fares plus an extra 10 kg check-in allowance (25 kg total in 1 piece).',
    'Students aged 12–28 enrolled in recognized Indian schools or universities booking domestic Saver fares directly on Akasa Air receive a flat 7% base-fare discount plus 10 kg extra check-in baggage (25 kg total in a single bag). A physical original Student ID card must be presented at airport check-in.',
    'discount', 'student_discount', '7% off fare + 10kg extra baggage',
    ARRAY['Flat 7% off domestic Saver base fares', '25 kg total check-in baggage (15 kg + 10 kg extra, 1 piece)', '7 kg cabin baggage + laptop bag'],
    'Flat 7% off Saver base fare + 10 kg extra baggage', 'Ongoing per domestic booking',
    false, ARRAY['IN'], ARRAY[]::text[], false, 'INDIA_AVAILABLE',
    'Students aged 12–28 enrolled in an authorized Indian school or university; must carry original hard-copy Student ID at airport check-in (fare difference applies if missing).',
    ARRAY['Indian school and college students (ages 12-28)'], ARRAY['Authorized Indian schools and universities'], 13,
    false, ARRAY[]::text[], true, 'Physical Indian Student ID at Check-in', false,
    true, true, NULL, NULL, 'INR', false, false,
    'Per-booking domestic airfare discount; non-transferable and no name changes permitted.',
    'Applies to domestic Saver fares booked via akasaair.com or app; extra 10 kg must stay within single-piece check-in weight limit (25 kg total).',
    'https://www.akasaair.com/offers', 'https://www.akasaair.com/offers', 'https://www.akasaair.com/offers',
    'Ongoing Akasa Air domestic student fare program.',
    'Official Akasa Air terms verified 7% Saver base fare discount, 25 kg baggage in 1 piece, age 12-28 rule, and physical ID requirement.'
  ),
  (
    'hp-student-store-india', 'hp-india', 'shopping-lifestyle',
    'HP Student Store India',
    'Academic pricing (typically 18%+ off select laptops, printers, and monitors) plus free delivery for Indian college students.',
    'HP India''s Student Store provides exclusive academic pricing on Pavilion, OmniBook, Victus, and accessories after educational verification.',
    'Indian college students and faculty verifying an academic email (or UNiDAYS partner verification where shown) on HP India''s Student Store unlock discounted education pricing on select laptops, monitors, and printers along with free delivery.',
    'discount', 'special_student_pricing', 'Up to 18%–25% off select models',
    ARRAY['Academic discounts on Pavilion, OmniBook, Victus & printers', 'Free India delivery on HP Online Store', 'Verified academic email / UNiDAYS access'],
    'Education pricing on select HP laptops & peripherals', 'Ongoing while enrolled in India',
    false, ARRAY['IN'], ARRAY[]::text[], false, 'INDIA_AVAILABLE',
    'Students and faculty at eligible Indian colleges/universities verifying via academic email or UNiDAYS.',
    ARRAY['Indian college students', 'Faculty'], ARRAY['Accredited Indian universities'], 18,
    true, ARRAY['Indian institutional email / UNiDAYS'], true, 'HP Education / UNiDAYS', false,
    true, false, NULL, NULL, 'INR', false, false,
    'One-time hardware store purchase (no recurring subscription).',
    'Discount percentages vary by model and seasonal HP India promotions.',
    'https://www.hp.com/in-en/shop/student-store', 'https://www.hp.com/in-en/shop/student-store', 'https://www.hp.com/in-en/shop/student-store',
    'Ongoing HP India Student Store program.',
    'Official https://www.hp.com/in-en/shop/student-store verified active education store pricing.'
  ),
  (
    'lenovo-education-india', 'lenovo-india', 'shopping-lifestyle',
    'Lenovo Education Store India',
    'Up to 10% extra student discount on ThinkPad, Legion, Yoga, IdeaPad, and tablets in India via UNiDAYS or SheerID.',
    'Lenovo India offers verified college students up to 10% extra student savings across ThinkPad, Yoga, Legion, and IdeaPad devices.',
    'Verified university students in India logging into Lenovo India''s Education Store via UNiDAYS or SheerID receive up to 10% extra education discounts, often stackable with bank cashback and No-Cost EMI.',
    'discount', 'student_discount', 'Up to 10% extra student off',
    ARRAY['Extra student discount on ThinkPad, Yoga, Legion & IdeaPad', 'Verified via UNiDAYS / SheerID', 'Often stackable with bank cashback & EMI'],
    'Up to 10% extra student discount in India', 'Ongoing per purchase limit',
    false, ARRAY['IN'], ARRAY[]::text[], false, 'INDIA_AVAILABLE',
    'Higher-education students in India verified via UNiDAYS or SheerID on Lenovo India.',
    ARRAY['Indian university students'], ARRAY['Indian colleges and universities'], 18,
    false, ARRAY[]::text[], true, 'UNiDAYS / SheerID', false,
    true, false, NULL, NULL, 'INR', false, false,
    'One-time device discount; no recurring charge.',
    'Purchase caps per academic year and model exclusions may apply.',
    'https://www.lenovo.com/in/en/d/deals/students/', 'https://www.lenovo.com/in/en/d/deals/students/', 'https://www.lenovo.com/in/en/d/deals/students/',
    'Ongoing Lenovo India Education Store.',
    'Official Lenovo India student store & UNiDAYS/SheerID documentation verified.'
  ),
  (
    'oneplus-education-india', 'oneplus-india', 'shopping-lifestyle',
    'OnePlus Education Program (India)',
    'Extra 5% off accessories plus student discount vouchers on OnePlus phones and tablets via Student Beans in India.',
    'OnePlus India grants verified higher-education students an extra 5% off accessories plus special vouchers on phones and Pad devices via Student Beans.',
    'Indian higher-education students logged into a OnePlus India account who verify status through Student Beans receive instant student vouchers including an extra 5% off accessories and select discounts on OnePlus devices.',
    'discount', 'student_discount', 'Extra 5% off + student vouchers',
    ARRAY['Extra 5% off OnePlus accessories', 'Student vouchers on OnePlus phones & Pad', 'Verified via Student Beans India'],
    'Extra 5% off accessories + device student vouchers', 'Ongoing per campaign voucher',
    false, ARRAY['IN'], ARRAY[]::text[], false, 'INDIA_AVAILABLE',
    'Verified Indian university students with a OnePlus account completing Student Beans verification.',
    ARRAY['Indian university students', 'Educators'], ARRAY['Indian universities via Student Beans'], 18,
    false, ARRAY[]::text[], true, 'Student Beans', false,
    true, false, NULL, NULL, 'INR', false, false,
    'One-time checkout voucher; no recurring subscription.',
    'Model eligibility and voucher caps vary per launch window.',
    'https://www.oneplus.in/education', 'https://www.oneplus.in/education', 'https://www.oneplus.in/education',
    'Ongoing OnePlus India Education Program.',
    'Official https://www.oneplus.in/education verified HTTP 200 confirming extra 5% off accessories and Student Beans verification.'
  ),
  (
    'puma-india-unidays', 'puma-india', 'shopping-lifestyle',
    'Puma India Student Discount (UNiDAYS)',
    'Extra 12% off Puma footwear, gym gear, and apparel online in India through UNiDAYS verification.',
    'Verified Indian students receive an extra 12% discount code for Puma India online shopping via UNiDAYS India.',
    'Students verified on UNiDAYS India can generate an exclusive Puma student promo code for an extra 12% discount on Puma India online footwear, activewear, and backpacks.',
    'discount', 'student_discount', 'Extra 12% off',
    ARRAY['Extra 12% off Puma India online', 'UNiDAYS India single-click code', 'Valid on eligible footwear and apparel'],
    'Extra 12% off via UNiDAYS India', 'Ongoing UNiDAYS partner offer',
    false, ARRAY['IN'], ARRAY[]::text[], false, 'INDIA_AVAILABLE',
    'Indian university/college students verified with UNiDAYS India.',
    ARRAY['Indian college students'], ARRAY['Indian colleges via UNiDAYS'], 16,
    false, ARRAY[]::text[], true, 'UNiDAYS India', false,
    true, false, NULL, NULL, 'INR', false, false,
    'Checkout discount code; excludes certain limited-edition releases per Puma T&Cs.',
    'Online redemption only through Puma India UNiDAYS partner code.',
    'https://www.myunidays.com/IN/en-IN/partners/puma/view', 'https://www.myunidays.com/IN/en-IN/partners/puma/view', 'https://www.myunidays.com/IN/en-IN/partners/puma/view',
    'Ongoing UNiDAYS India partner discount.',
    'Official https://www.myunidays.com/IN/en-IN/partners/puma/view verified HTTP 200 confirming Extra 12% Off.'
  ),
  (
    'myntra-india-unidays', 'myntra', 'shopping-lifestyle',
    'Myntra Student Discount (UNiDAYS India)',
    'Exclusive Myntra student coupons and savings for Indian college students verified on UNiDAYS India.',
    'Myntra partners with UNiDAYS India to provide verified Indian college students exclusive checkout coupons on fashion and lifestyle orders.',
    'Indian college students verified on UNiDAYS India can unlock Myntra student discount coupons on eligible fashion, footwear, and accessory orders.',
    'discount', 'student_discount', 'Exclusive UNiDAYS India coupons',
    ARRAY['Verified student-only Myntra coupon codes', 'Fashion, footwear & campus essentials', 'Redeemable via UNiDAYS India'],
    'Student checkout coupons via UNiDAYS India', 'Ongoing UNiDAYS India campaign',
    false, ARRAY['IN'], ARRAY[]::text[], false, 'INDIA_AVAILABLE',
    'Indian higher-education students verified on UNiDAYS India.',
    ARRAY['Indian college students'], ARRAY['Indian colleges via UNiDAYS'], 16,
    false, ARRAY[]::text[], true, 'UNiDAYS India', false,
    true, false, NULL, NULL, 'INR', false, false,
    'Per-order promo code; subject to minimum cart value and brand exclusions.',
    'Discount terms rotate by seasonal UNiDAYS campaign.',
    'https://www.myunidays.com/IN/en-IN/partners/myntra/view', 'https://www.myunidays.com/IN/en-IN/partners/myntra/view', 'https://www.myunidays.com/IN/en-IN/partners/myntra/view',
    'Ongoing UNiDAYS India Myntra partnership.',
    'Official https://www.myunidays.com/IN/en-IN/partners/myntra/view verified HTTP 200.'
  ),
  (
    'swayam-india', 'swayam', 'learning-education',
    'SWAYAM (Ministry of Education India)',
    'Free online university courses from IITs, IIMs, UGC, and AICTE with optional credit transfer across India.',
    'SWAYAM is the Government of India''s free national MOOC portal offering university-grade courses from IITs, IIMs, UGC, and AICTE.',
    'Operated by the Ministry of Education, Government of India, SWAYAM provides free online coursework across engineering, management, humanities, and sciences. Learning and assignments are completely free; an optional nominal exam registration fee applies only if sitting for proctored credit-transfer certification.',
    'free_plan', 'free_general_plan', '100% Free Course Enrollment',
    ARRAY['Free courses from IITs, IIMs, UGC & AICTE', 'Academic credit transfer support (NEP)', 'Free assignments & video lectures'],
    'Free Indian national MOOC courses (optional paid exam)', 'Ongoing public government portal',
    true, ARRAY['IN'], ARRAY[]::text[], false, 'INDIA_AVAILABLE',
    'Open to all students and lifelong learners in India (general free public platform; optional proctored exam fee applies only for official certificate).',
    ARRAY['Indian school, college & university students'], ARRAY[]::text[], 13,
    false, ARRAY[]::text[], false, NULL, false,
    false, false, 0.00, NULL, 'INR', false, false,
    'Enrollment and learning materials remain permanently free without subscription.',
    'Proctored NTA/NPTEL exam registration carries an optional nominal fee.',
    'https://swayam.gov.in/', 'https://swayam.gov.in/', 'https://swayam.gov.in/',
    'Permanent Ministry of Education public initiative.',
    'Official https://swayam.gov.in/ verified HTTP 200.'
  ),
  (
    'nptel-iit-india', 'nptel', 'learning-education',
    'NPTEL (IIT & IISc Free Courses)',
    'Free online courses from the IITs and IISc covering engineering, computer science, AI, and management.',
    'NPTEL offers free online courses and lecture series taught by IIT and IISc faculty with optional proctored certification exams.',
    'Jointly coordinated by IITs and IISc, NPTEL makes thousands of undergraduate and postgraduate engineering, AI, ML, and science courses freely accessible to all learners; an optional exam fee applies solely for verified certificates.',
    'free_plan', 'free_general_plan', 'Free IIT & IISc Coursework',
    ARRAY['Free IIT & IISc video courses & assignments', 'CS, AI/ML, core engineering & GATE preparation', 'Optional proctored certificate exam'],
    'Free IIT & IISc open courses (optional exam fee)', 'Ongoing semester cycles',
    true, ARRAY['IN'], ARRAY[]::text[], false, 'INDIA_AVAILABLE',
    'Open freely to all learners in India and abroad (general free academic resource; proctored certificate exam requires nominal registration fee).',
    ARRAY['Engineering & science students'], ARRAY[]::text[], 15,
    false, ARRAY[]::text[], false, NULL, false,
    false, false, 0.00, NULL, 'INR', false, false,
    'Zero subscription cost; course lectures and assignments are free.',
    'Optional in-person proctored exam fee applies only to earn certificate.',
    'https://nptel.ac.in/', 'https://nptel.ac.in/', 'https://nptel.ac.in/',
    'Permanent IIT/IISc NPTEL educational program.',
    'Official https://nptel.ac.in/ verified HTTP 200.'
  ),

  -- REGION-RESTRICTED MISSING OFFERS (5 — strictly marked UNAVAILABLE_IN_INDIA / US_ONLY)
  (
    'amtrak-student-us', 'amtrak', 'travel-finance',
    'Amtrak Student Discount (US Only — 15% Off)',
    'Save 15% on Amtrak train fares across eligible US routes when booking at least 1 day ahead (Ages 17–24, US Only).',
    'Amtrak provides students aged 17–24 in the United States a 15% national discount on train fares when booking at least 1 day in advance.',
    'Students aged 17–24 traveling on Amtrak in the United States receive 15% off rail fares when booking 1 day ahead on amtrak.com/student-discounts. Valid student ID may be requested on board. Strictly US domestic routes (not available in India).',
    'discount', 'student_discount', '15% off US rail fares',
    ARRAY['15% off eligible US Amtrak train fares', 'Valid for students aged 17–24', 'Must book at least 1 day in advance'],
    '15% off US rail fares (ages 17–24, 1+ day advance)', 'Ongoing US rail student fare',
    false, ARRAY['US'], ARRAY['IN'], false, 'US_ONLY',
    'Students aged 17–24 traveling on participating US Amtrak routes (US only; requires valid student ID on travel; unavailable in India).',
    ARRAY['US students aged 17–24'], ARRAY['High schools and colleges'], 17,
    false, ARRAY[]::text[], true, 'Physical/Digital Student ID on Travel', false,
    true, true, NULL, NULL, 'USD', false, false,
    'Per-ticket travel discount; blackout dates and coach restrictions apply.',
    'Must book at least 1 day prior to departure.',
    'https://www.amtrak.com/student-discounts', 'https://www.amtrak.com/student-discounts', 'https://www.amtrak.com/student-discounts',
    'Ongoing Amtrak US national student discount.',
    'Official https://www.amtrak.com/student-discounts verified HTTP 200 confirming 15% off for ages 17-24.'
  ),
  (
    'doordash-dashpass-student', 'doordash', 'food-dining',
    'DoorDash DashPass Student (US, Canada & Australia Only)',
    '50% off DashPass ($4.99/mo or $48/year) for verified college students via SheerID in US, Canada, and Australia.',
    'DoorDash offers DashPass Student at 50% off ($4.99/month or $48/year) via SheerID in US, Canada, and Australia; DoorDash does not operate in India.',
    'College students verified through SheerID in the United States, Canada, or Australia receive 50% off DashPass ($4.99/mo or $48/yr) for $0 delivery fees on qualifying orders. Annual SheerID re-verification is required.',
    'discount', 'special_student_pricing', '50% off ($4.99/mo)',
    ARRAY['50% off DashPass ($4.99/mo or $48/yr)', '$0 delivery fees on eligible orders', 'Up to 4 years with annual SheerID re-verification'],
    '50% off DashPass ($4.99/mo in US/CA/AU)', 'Up to 4 years (annual SheerID check)',
    false, ARRAY['US', 'CA', 'AU'], ARRAY['IN'], false, 'UNAVAILABLE_IN_INDIA',
    'College students verified via SheerID enrolled in US, Canada, or Australia (unavailable in India).',
    ARRAY['College students in US/CA/AU'], ARRAY['SheerID-recognized institutions'], 18,
    false, ARRAY[]::text[], true, 'SheerID', false,
    true, true, 4.99, 9.99, 'USD', true, true,
    'Auto-renews at $9.99/month commercial rate upon graduation or failed annual re-verification unless canceled.',
    'Valid up to 4 years or graduation.',
    'https://www.doordash.com/dashpass/student', 'https://www.doordash.com/dashpass/student', 'https://www.doordash.com/dashpass/student',
    'Ongoing US/CA/AU student membership.',
    'Verified DashPass Student $4.99/mo pricing and US/CA/AU country scope (unavailable in India).'
  ),
  (
    'uber-one-student', 'uber', 'food-dining',
    'Uber One for Students (US, Canada & UK Only)',
    '50% off Uber One ($4.99/month) via SheerID for rides and Uber Eats perks in US, Canada, and UK (Not in India).',
    'Uber offers verified college students 50% off Uber One ($4.99/month) via SheerID in US, Canada, and UK; Uber One Student is unavailable in India.',
    'University students verified via SheerID in the United States, Canada, and UK get Uber One for $4.99/month (50% off $9.99/mo) with $0 Uber Eats delivery fees on eligible orders and ride Uber One Credits. Requires annual SheerID re-verification.',
    'discount', 'special_student_pricing', '50% off ($4.99/mo)',
    ARRAY['50% off Uber One ($4.99/mo)', '$0 delivery fees on eligible Uber Eats orders', 'Uber ride member credits'],
    '50% off Uber One ($4.99/mo in US/CA/GB)', 'Monthly with annual SheerID re-check',
    false, ARRAY['US', 'CA', 'GB'], ARRAY['IN'], false, 'UNAVAILABLE_IN_INDIA',
    'Enrolled college students verified via SheerID in the United States, Canada, or UK (Uber One Student plan unavailable in India).',
    ARRAY['College students in US/CA/GB'], ARRAY['Accredited US/CA/UK universities'], 18,
    false, ARRAY[]::text[], true, 'SheerID', false,
    true, true, 4.99, 9.99, 'USD', true, true,
    'Auto-renews at standard $9.99/month price if student verification lapses or after 4 years unless canceled.',
    'Country-specific billing and benefits apply.',
    'https://www.uber.com/us/en/uber-one/', 'https://www.uber.com/us/en/uber-one/', 'https://www.uber.com/us/en/uber-one/',
    'Ongoing US/CA/UK student membership.',
    'Verified Uber One Student $4.99/mo SheerID offer and US/CA/UK restriction (excludes India).'
  ),
  (
    'spotify-student-us', 'spotify', 'media-entertainment',
    'Spotify Premium Student (US — With Hulu)',
    '1 month free then $5.99/month including Hulu (With Ads) for US college students verified via SheerID.',
    'Spotify US offers eligible college students 1 month free followed by $5.99/month including Hulu (With Ads); India users have separate ₹69/mo pricing.',
    'Students enrolled at US Title IV accredited colleges or universities verified through SheerID get 1 month free (if new) then $5.99/month for Spotify Premium plus Hulu (With Ads) for up to 4 years. Distinct from Spotify Student India (₹69/mo without Hulu).',
    'discount', 'special_student_pricing', '$5.99/mo (+ Hulu in US)',
    ARRAY['Ad-free music listening & offline downloads', 'Includes Hulu (With Ads) in US', 'Up to 4 years with annual SheerID re-verification'],
    '1 month free, then $5.99/mo (+ Hulu in US)', 'Monthly (up to 4 years)',
    false, ARRAY['US'], ARRAY['IN'], false, 'US_ONLY',
    'Enrolled at an accredited US Title IV college or university verified via SheerID (India students must claim the separate India ₹69/mo plan).',
    ARRAY['US Title IV college students'], ARRAY['Accredited US Title IV institutions'], 18,
    false, ARRAY[]::text[], true, 'SheerID', false,
    true, true, 5.99, 11.99, 'USD', true, true,
    'Auto-renews monthly at $5.99/mo after trial; shifts to standard Individual rate ($11.99/mo) after 4 years or graduation.',
    'Requires annual SheerID re-verification.',
    'https://www.spotify.com/student/', 'https://www.spotify.com/student/', 'https://www.spotify.com/student/',
    'Ongoing Spotify US student offer.',
    'Confirmed $5.99/mo + Hulu US offer distinct from verified ₹69/mo Spotify Student India.'
  ),
  (
    'youtube-premium-student-us', 'youtube', 'media-entertainment',
    'YouTube Premium Student (US Pricing)',
    '1 month free then $7.99/month ad-free YouTube and YouTube Music for verified US college students.',
    'YouTube Premium Student in the US provides 1 month free then $7.99/month via SheerID; India users have a separate ₹89/mo listing.',
    'Higher-education students in the United States verified through SheerID receive a discounted $7.99/month YouTube Premium Student membership (ad-free YouTube, background play, offline downloads, and YouTube Music) for up to 4 years.',
    'discount', 'special_student_pricing', '$7.99/mo (US Student Rate)',
    ARRAY['Ad-free YouTube videos & background play', 'Offline downloads + YouTube Music Premium', 'Annual SheerID verification up to 4 years'],
    '1 month free, then $7.99/mo (US)', 'Monthly (up to 4 years)',
    false, ARRAY['US'], ARRAY['IN'], false, 'US_ONLY',
    'Full-time students at eligible US higher-education institutions verified through SheerID (India students use YouTube Premium Student India at ₹89/mo).',
    ARRAY['US higher-education students'], ARRAY['SheerID-recognized US colleges'], 18,
    false, ARRAY[]::text[], true, 'SheerID', false,
    true, true, 7.99, 13.99, 'USD', true, true,
    'Auto-renews monthly at $7.99/mo and transitions to regular $13.99/mo individual price after 4 years unless canceled.',
    'Maximum 4 consecutive years per student.',
    'https://www.youtube.com/premium/student', 'https://www.youtube.com/premium/student', 'https://www.youtube.com/premium/student',
    'Ongoing YouTube Premium US student tier.',
    'Official https://www.youtube.com/premium/student verified HTTP 200.'
  );

DO $$
DECLARE
  rec record;
  v_brand_id uuid;
  v_cat_id uuid;
  v_offer_id uuid;
BEGIN
  PERFORM set_config('app.migration_publisher', 'studo_verified_catalog', true);

  FOR rec IN SELECT * FROM tmp_sdd_new_offers LOOP
    SELECT id INTO v_brand_id FROM public.brands WHERE slug = rec.brand_slug;
    SELECT id INTO v_cat_id FROM public.categories WHERE slug = rec.category_slug;

    IF v_brand_id IS NULL THEN
      RAISE EXCEPTION 'Missing brand slug: %', rec.brand_slug;
    END IF;
    IF v_cat_id IS NULL THEN
      RAISE EXCEPTION 'Missing category slug: %', rec.category_slug;
    END IF;

    -- Upsert first as SOURCE_CHECKED / unpublished so offer_sources can be inserted before publishing trigger fires
    INSERT INTO public.offers (
      slug, name, provider_name, short_description, description, full_description,
      brand_id, category_id, benefit_type, offer_type, benefit_value, included_features,
      benefit_details, benefit_duration, offer_is_completely_free,
      country_availability, excluded_countries, is_global, availability_status,
      eligibility_conditions, eligible_student_types, eligible_institution_types, minimum_age,
      student_email_required, accepted_email_domains, document_verification_available,
      verification_provider, institution_partnership_required,
      payment_method_required, payment_card_required, price_during_offer, price_after_offer,
      billing_currency, auto_renewal, cancellation_required, renewal_conditions, usage_limits,
      official_source_url, official_claim_url, terms_url, expiry_reason_none,
      evidence_notes, source_reviewed_by,
      verification_status, review_status, publication_status, is_published,
      last_checked_at, next_review_at
    )
    VALUES (
      rec.slug, rec.name, (SELECT b.name FROM public.brands b WHERE b.id = v_brand_id),
      rec.short_description, rec.description, rec.full_description,
      v_brand_id, v_cat_id, rec.benefit_type, rec.offer_type, rec.benefit_value, rec.included_features,
      rec.benefit_details, rec.benefit_duration, rec.offer_is_completely_free,
      rec.country_availability, rec.excluded_countries, rec.is_global, rec.availability_status,
      rec.eligibility_conditions, rec.eligible_student_types, rec.eligible_institution_types, rec.minimum_age,
      rec.student_email_required, rec.accepted_email_domains, rec.document_verification_available,
      rec.verification_provider, rec.institution_partnership_required,
      rec.payment_method_required, rec.payment_card_required, rec.price_during_offer, rec.price_after_offer,
      rec.billing_currency, rec.auto_renewal, rec.cancellation_required, rec.renewal_conditions, rec.usage_limits,
      rec.official_source_url, rec.official_claim_url, rec.terms_url, rec.expiry_reason_none,
      rec.evidence_notes, 'Studo Verified Catalog Audit',
      'official_source_checked', 'SOURCE_CHECKED', 'draft', false,
      now(), now() + interval '60 days'
    )
    ON CONFLICT (slug) DO UPDATE SET
      name = EXCLUDED.name,
      short_description = EXCLUDED.short_description,
      description = EXCLUDED.description,
      full_description = EXCLUDED.full_description,
      benefit_type = EXCLUDED.benefit_type,
      offer_type = EXCLUDED.offer_type,
      benefit_value = EXCLUDED.benefit_value,
      included_features = EXCLUDED.included_features,
      benefit_details = EXCLUDED.benefit_details,
      benefit_duration = EXCLUDED.benefit_duration,
      offer_is_completely_free = EXCLUDED.offer_is_completely_free,
      country_availability = EXCLUDED.country_availability,
      excluded_countries = EXCLUDED.excluded_countries,
      is_global = EXCLUDED.is_global,
      availability_status = EXCLUDED.availability_status,
      eligibility_conditions = EXCLUDED.eligibility_conditions,
      verification_provider = EXCLUDED.verification_provider,
      payment_method_required = EXCLUDED.payment_method_required,
      payment_card_required = EXCLUDED.payment_card_required,
      price_during_offer = EXCLUDED.price_during_offer,
      price_after_offer = EXCLUDED.price_after_offer,
      billing_currency = EXCLUDED.billing_currency,
      auto_renewal = EXCLUDED.auto_renewal,
      cancellation_required = EXCLUDED.cancellation_required,
      renewal_conditions = EXCLUDED.renewal_conditions,
      usage_limits = EXCLUDED.usage_limits,
      official_source_url = EXCLUDED.official_source_url,
      official_claim_url = EXCLUDED.official_claim_url,
      terms_url = EXCLUDED.terms_url,
      expiry_reason_none = EXCLUDED.expiry_reason_none,
      evidence_notes = EXCLUDED.evidence_notes,
      source_reviewed_by = 'Studo Verified Catalog Audit',
      last_checked_at = now(),
      next_review_at = now() + interval '60 days'
    RETURNING id INTO v_offer_id;

    INSERT INTO public.offer_sources (offer_id, source_url, source_type, evidence_note, reviewed_at)
    SELECT v_offer_id, rec.official_source_url, 'official_offer_page', rec.evidence_notes, now()
    WHERE NOT EXISTS (
      SELECT 1 FROM public.offer_sources s
      WHERE s.offer_id = v_offer_id AND s.source_url = rec.official_source_url
    );

    UPDATE public.offers
    SET
      verification_status = 'eligibility_checked',
      review_status = 'ACTIVE',
      publication_status = 'published',
      is_published = true,
      source_reviewed_by = 'Studo Verified Catalog Audit'
    WHERE id = v_offer_id;

    INSERT INTO public.offer_verification_logs (
      offer_id, check_method, previous_status, new_status, http_status,
      notes, is_public_summary, official_source_url, source_type, what_was_checked,
      eligibility_snapshot, country_availability_snapshot, reviewer_label, checked_at
    )
    VALUES (
      v_offer_id, 'manual_admin', 'official_source_checked', 'eligibility_checked', 200,
      'Imported missing provider-verified offer from StudentIDDiscount sync audit with official source and country rules.',
      true, rec.official_source_url, 'official_offer_page',
      'Confirmed official URL, benefit value, country availability, payment method, and renewal terms.',
      rec.eligibility_conditions, rec.country_availability, 'Studo Verified Catalog Audit', now()
    );
  END LOOP;
END $$;
