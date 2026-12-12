-- ============================================================================
-- LabhSetu (DevSaathi Labs) — Inventory Remediation & Verified Missing Offers
-- Migration: 0008_labhsetu_remediation_and_missing_offers.sql
--
-- IMPORTANT TRUST INVARIANTS:
--   - All newly imported and remediated offers remain UNPUBLISHED
--     (`is_published = false`, `publication_status = 'draft'`) until an
--     authorized administrator explicitly reviews and publishes them.
--   - Confirmed official provider programmes enter as `SOURCE_CHECKED`.
--   - Discontinued programmes enter strictly as `EXPIRED`.
--   - Open general-public tiers enter strictly as `free_general_plan`.
--   - Region-restricted offers record exact `country_availability` and
--     `excluded_countries` explicitly.
--   - Unverified India/provider terms remain strictly in `NEEDS_VERIFICATION`.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Register Additional Official Provider Brands (ON CONFLICT safe)
-- ----------------------------------------------------------------------------
INSERT INTO public.brands (slug, name, website_url, description)
VALUES
  ('deepnote', 'Deepnote', 'https://deepnote.com', 'Collaborative data science and AI notebook platform offering Deepnote Team free for verified GitHub Education students.'),
  ('beautiful-ai', 'Beautiful.ai', 'https://www.beautiful.ai', 'Presentation design platform offering 1 year free Pro for eligible new subscribers with a verified .edu email.'),
  ('clerk', 'Clerk', 'https://clerk.com', 'Authentication and user management platform offering Clerk Pro free for enrolled GitHub Student Pack members.'),
  ('appwrite', 'Appwrite', 'https://appwrite.io', 'Open-source backend cloud platform running the Appwrite Education Program via GitHub Education.'),
  ('localstack', 'LocalStack', 'https://www.localstack.cloud', 'Local AWS cloud emulator offering free student licenses through GitHub Student Developer Pack.'),
  ('stripe', 'Stripe', 'https://stripe.com', 'Payment infrastructure provider offering $25 Stripe credit via GitHub Student Developer Pack.'),
  ('aws', 'Amazon Web Services', 'https://aws.amazon.com', 'Cloud platform operating AWS Educate general no-cost cloud education and hands-on labs.'),
  ('arduino', 'Arduino', 'https://www.arduino.cc', 'Hardware and IoT ecosystem offering 6 months free Arduino Cloud Maker plan via GitHub Student Pack.'),
  ('gitkraken', 'GitKraken', 'https://www.gitkraken.com', 'Developer productivity suite offering 6 months free Student Plan followed by a student discount.'),
  ('zyte', 'Zyte', 'https://www.zyte.com', 'Web data extraction platform offering 1 free Scrapy Cloud unit via GitHub Student Developer Pack.'),
  ('sqlgate', 'SQLGate', 'https://www.sqlgate.com', 'Multi-database IDE offering 1 year of access to most SQLGate Standard features via GitHub Pack.'),
  ('poeditor', 'POEditor', 'https://poeditor.com', 'Localization platform offering 1 year of POEditor Plan Plus via GitHub Student Developer Pack.'),
  ('travis-ci', 'Travis CI', 'https://www.travis-ci.com', 'Continuous integration service providing free private builds while eligible as a verified student.'),
  ('lambdatest', 'LambdaTest (TestMu AI)', 'https://www.lambdatest.com', 'Cross-browser cloud testing platform offering 1-year Live Plan via GitHub Student Pack.'),
  ('browserstack', 'BrowserStack', 'https://www.browserstack.com', 'Real-device mobile testing cloud offering 1-year Automate Mobile Plan (1 parallel, 1 user) via GitHub Pack.'),
  ('unity', 'Unity', 'https://unity.com', 'Real-time 3D platform offering the renewable Unity Student Plan with Pro Editor, Odin license, and Synty bundle.'),
  ('solidworks', 'SOLIDWORKS', 'https://www.solidworks.com', 'Dassault Systèmes 3D CAD suite offering free 1-year Windows-installed SOLIDWORKS Design Standard student licenses.'),
  ('onshape', 'Onshape', 'https://www.onshape.com', 'Cloud-native browser CAD and PDM platform free for verified education use.'),
  ('vectorworks', 'Vectorworks', 'https://www.vectorworks.net', 'Architectural and 3D CAD design software offering free educational licenses in eligible markets.'),
  ('visme', 'Visme', 'https://www.visme.co', 'Visual presentation tool offering 3 months free Starter plan (not Pro) through GitHub Student Developer Pack.'),
  ('tinkercad', 'Tinkercad', 'https://www.tinkercad.com', 'Browser-based 3D design, circuits, and coding web app free for everyone.'),
  ('craft', 'Craft', 'https://www.craft.do', 'Document and note workspace offering a free Education plan (up to 250 GB storage) on a 1-year verification cycle.'),
  ('airtable', 'Airtable', 'https://www.airtable.com', 'Cloud workspace offering an automatic 120-day Team trial for .edu emails and separately approved 6-24 month student plans.'),
  ('pomodone', 'PomoDone', 'https://pomodoneapp.com', 'Time-tracking productivity app offering PomoDone Lite free for 2 years via GitHub Student Pack.'),
  ('altair', 'Altair', 'https://www.altair.com', 'Engineering simulation and AI software vendor offering the free Altair Student Edition Bundle.'),
  ('nvidia', 'NVIDIA', 'https://www.nvidia.com', 'Accelerated computing company running faculty-mediated NVIDIA DLI Teaching Kits and open-source developer courses.'),
  ('boot-dev', 'Boot.dev', 'https://boot.dev', 'Backend development platform offering 3 months free membership through GitHub Student Developer Pack.'),
  ('codedex', 'Codédex', 'https://www.codedex.io', 'Interactive coding learning platform offering 1 month free Codédex Club via current GitHub Pack terms.'),
  ('ibm', 'IBM', 'https://www.ibm.com', 'Technology company operating the general no-cost IBM SkillsBuild learning and credential platform.'),
  ('cisco', 'Cisco', 'https://www.cisco.com', 'Networking technology vendor operating Cisco Networking Academy general free courses globally.'),
  ('hackthebox', 'Hack The Box', 'https://www.hackthebox.com', 'Cybersecurity training platform offering a discounted paid HTB Academy Student Subscription.'),
  ('financial-times', 'Financial Times', 'https://www.ft.com', 'Business publication offering FT Schools for registered 16-19 schools and partner campus access.'),
  ('handshake', 'Handshake', 'https://joinhandshake.com', 'University career network connecting partnered US, UK, and European colleges with employers.'),
  ('spotify', 'Spotify', 'https://www.spotify.com', 'Audio streaming service offering ₹69/month Spotify Premium Student pricing in India via SheerID.'),
  ('youtube', 'YouTube', 'https://www.youtube.com', 'Video platform offering ₹89/month YouTube Premium Student pricing in India via SheerID.'),
  ('adobe', 'Adobe', 'https://www.adobe.com', 'Creative software suite offering India student pricing on Creative Cloud Pro and campus initiatives.'),
  ('cloudflare', 'Cloudflare', 'https://www.cloudflare.com', 'Edge infrastructure and developer platform offering waived student developer plan benefits.'),
  ('zoho-catalyst', 'Zoho Catalyst', 'https://www.zoho.com', 'Serverless cloud platform offering up to $250 in 6-month student credits without requiring a credit card.'),
  ('elevenlabs', 'ElevenLabs', 'https://elevenlabs.io', 'Voice AI platform offering 1 year free ElevenReader Ultra and academic program support.'),
  ('linear', 'Linear', 'https://linear.app', 'Software project tracker offering 1 year free access for verified student-led initiatives.'),
  ('raycast', 'Raycast', 'https://www.raycast.com', 'Productivity launcher offering 50% off Raycast Pro for verified college students.'),
  ('langfuse', 'Langfuse', 'https://langfuse.com', 'Open-source LLM observability platform offering academic cloud grants and research licenses.'),
  ('excalidraw', 'Excalidraw', 'https://excalidraw.com', 'Collaborative virtual whiteboard (general free web app plus discounted Excalidraw+ education tier).'),
  ('amd-fireworks', 'AMD & Fireworks AI', 'https://www.amd.com', 'Directory-cited inference/cloud credit grants held in verification until official student terms are confirmed.'),
  ('thunder-compute', 'Thunder Compute', 'https://www.thundercompute.com', 'GPU cloud provider listing held in verification pending official student eligibility confirmation.'),
  ('northflank', 'Northflank', 'https://northflank.com', 'Workload cloud platform held in verification pending direct vendor student policy confirmation.'),
  ('alibaba-cloud', 'Alibaba Cloud', 'https://www.alibabacloud.com', 'Cloud vendor held in verification pending direct India student and card KYC confirmation.'),
  ('tencent-cloud', 'Tencent Cloud', 'https://www.tencentcloud.com', 'Cloud vendor held in verification pending direct India regional student confirmation.'),
  ('gitpod', 'Gitpod', 'https://www.gitpod.io', 'Cloud IDE platform held in verification pending confirmation of current GitHub Pack terms.')
ON CONFLICT (slug) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. Wave 1 — Remediate Existing Seed Records (Preserve Identity, Zero Dupes)
-- ----------------------------------------------------------------------------

-- 2a. Amazon Prime Youth Offer (India) -> Mark EXPIRED
UPDATE public.offers
SET
  short_description = 'Discontinued: Amazon India officially ended the 50% Youth Cashback offer on Prime memberships for ages 18-24.',
  description = 'Discontinued: Amazon India officially ended the 50% Youth Cashback offer on Prime memberships for ages 18-24.',
  full_description = 'The Amazon Prime Youth Offer (previously 50% cashback on Prime for users aged 18-24 in India) has been officially discontinued by Amazon India. Standard Prime Lite or regular membership pricing applies.',
  benefit_details = 'Program discontinued by Amazon India (unavailable to new student or youth claimants)',
  eligibility_conditions = 'Discontinued program; no active student or youth discount is currently offered by Amazon India.',
  renewal_conditions = 'Youth cashback retired; only standard commercial Amazon Prime and Prime Lite plans are available.',
  usage_limits = 'Program closed to new claims.',
  evidence_notes = 'Remediation audit confirmed Amazon India retired the Prime Youth Offer; marked EXPIRED.',
  verification_status = 'expired',
  review_status = 'EXPIRED',
  is_published = false,
  publication_status = 'draft',
  last_checked_at = '2026-12-12T16:30:00Z',
  next_review_at = NULL
WHERE slug = 'amazon-prime-youth-india';

-- 2b. Google AI Plus (India) -> 12-month plan, Dec 31 2026 claim deadline, card required, ₹399/mo post-offer
UPDATE public.offers
SET
  name = 'Google AI Plus (12-Month Student Plan — India)',
  short_description = '12-month free trial of Google AI Plus (Gemini features + 400 GB storage) in India; claim by 31 Dec 2026 (₹399/mo renewal).',
  description = '12-month free trial of Google AI Plus (Gemini features + 400 GB storage) in India; claim by 31 Dec 2026 (₹399/mo renewal).',
  full_description = 'Eligible higher-education students in India aged 18+ can claim a 12-month free trial of Google AI Plus (higher Gemini usage limits, Gemini Omni, and 400 GB Google One storage) when redeemed by 31 December 2026 via SheerID.',
  offer_type = 'free_trial',
  plan_name = 'Google AI Plus',
  included_features = ARRAY['2x Gemini usage limits', '400 GB Google One cloud storage', 'Unlimited Study Notebooks & Live uploads'],
  benefit_details = '12-month free trial of Google AI Plus + 400 GB storage (₹399/month renewal unless cancelled)',
  benefit_value = '12 months free trial (₹399/mo value)',
  benefit_currency = 'INR',
  benefit_duration = '12 months',
  free_trial_duration = '12 months',
  offer_is_completely_free = false,
  country_availability = ARRAY['IN'],
  is_global = false,
  availability_status = 'INDIA_AVAILABLE',
  minimum_age = 18,
  eligible_student_types = ARRAY['Higher-education university students aged 18+'],
  eligible_institution_types = ARRAY['SheerID-recognized Indian higher-education institutions'],
  accepted_email_domains = ARRAY['Verified institutional enrollment via SheerID + personal Google Account'],
  eligibility_conditions = 'Indian college/university students aged 18+ verified via SheerID using a personal Google Account (Google Workspace education accounts do not qualify).',
  verification_provider = 'SheerID',
  payment_method_required = true,
  payment_card_required = true,
  price_during_offer = 0.00,
  price_after_offer = 399.00,
  billing_currency = 'INR',
  auto_renewal = true,
  cancellation_required = true,
  renewal_conditions = 'Valid payment method required at signup; automatically renews at ₹399/month after the 12-month promotional period unless cancelled beforehand.',
  usage_limits = 'One redemption per eligible student on a personal Google account; must claim before 31 December 2026.',
  claim_deadline = '2026-12-31T23:59:59Z',
  official_source_url = 'https://gemini.google/students/',
  official_claim_url = 'https://one.google.com/ai-student',
  terms_url = 'https://one.google.com/about/articles/google-ai-for-students/',
  evidence_notes = 'Updated India offer record with 12-month duration, 31 December 2026 deadline, payment method requirement, and ₹399/month post-offer auto-renewal.',
  last_checked_at = '2026-12-12T16:30:00Z',
  next_review_at = '2026-12-28T16:30:00Z'
WHERE slug = 'google-ai-student-offer';

UPDATE public.offer_sources
SET
  source_url = 'https://gemini.google/students/',
  evidence_note = 'Updated source URL to official Google Gemini Students India page confirming 12-month trial, 31 Dec 2026 deadline, payment requirement, and ₹399/mo renewal.',
  reviewed_at = '2026-12-12T16:30:00Z'
WHERE offer_id = (SELECT id FROM public.offers WHERE slug = 'google-ai-student-offer');

-- 2c. Google Colab Free (keep explicitly general free) & Google Colab Pro Education tracked as EXPIRED below
UPDATE public.offers
SET
  verification_status = 'official_source_checked',
  review_status = 'SOURCE_CHECKED',
  evidence_notes = 'Confirmed standard Google Colab remains a free_general_plan open to everyone; discontinued Colab Pro for Education promo recorded separately as EXPIRED.',
  last_checked_at = '2026-12-12T16:30:00Z',
  next_review_at = '2027-01-11T16:30:00Z'
WHERE slug = 'google-colab-free';

-- 2d. MongoDB for Students -> Update with $150 certification voucher + required learning path completion
UPDATE public.offers
SET
  short_description = '$50 MongoDB Atlas credit plus a complimentary MongoDB University certification voucher ($150 value) after completing an eligible learning path.',
  description = '$50 MongoDB Atlas credit plus a complimentary MongoDB University certification voucher ($150 value) after completing an eligible learning path.',
  full_description = 'Verified GitHub Student Developer Pack members receive $50 in MongoDB Atlas credits plus a free professional certification exam voucher (~$150 value) upon completing the required MongoDB University certification learning path.',
  plan_name = 'MongoDB Atlas Student Credits + Certification Voucher',
  included_features = ARRAY['$50 MongoDB Atlas credits', 'MongoDB Compass & University courses', 'Free Certification Exam Voucher ($150 value)'],
  benefit_details = '$50 Atlas credit + free certification exam voucher upon learning-path completion',
  benefit_value = '$50 Atlas credit + $150 exam voucher',
  usage_limits = 'Atlas credits usable for 12 months; certification exam voucher unlocks only after finishing an eligible MongoDB University learning path.',
  credit_expiry = '12 months credit validity',
  terms_url = 'https://www.mongodb.com/students',
  evidence_notes = 'Updated existing MongoDB record with certification voucher ($150 value) and required MongoDB University learning-path completion rule.',
  last_checked_at = '2026-12-12T16:30:00Z'
WHERE slug = 'mongodb-atlas-students';

-- 2e. GitHub Pro + Codespaces -> Update existing record with 180 core hours/month (no duplicate Codespaces record)
UPDATE public.offers
SET
  name = 'GitHub Pro & Codespaces (Student Benefit)',
  short_description = 'Free GitHub Pro plan plus up to 180 GitHub Codespaces core hours/month and 20 GB storage while verified in GitHub Education.',
  description = 'Free GitHub Pro plan plus up to 180 GitHub Codespaces core hours/month and 20 GB storage while verified in GitHub Education.',
  full_description = 'Verified GitHub Education students receive GitHub Pro alongside up to 180 core hours per month of GitHub Codespaces compute and 20 GB of storage without adding a payment method.',
  plan_name = 'GitHub Pro + Codespaces Student Allowance',
  included_features = ARRAY['GitHub Pro private repository features', 'Up to 180 GitHub Codespaces core hours/month', '20 GB Codespaces storage quota'],
  benefit_details = 'Free GitHub Pro + up to 180 Codespaces core hours/month and 20 GB storage',
  benefit_value = 'GitHub Pro + 180 core hours/mo',
  usage_limits = 'Up to 180 core-hours/month and 20 GB storage (a 2-core Codespace consumes 2 core-hours per wall-clock hour). Idle instances pause rather than charging unless a spending limit is set.',
  renewal_conditions = 'Includes monthly core-hour quota while verified in GitHub Education; reverts to GitHub Free tier limits after student tenure ends.',
  evidence_notes = 'Updated existing GitHub Pro student record with verified 180 Codespaces core-hours/month limit instead of duplicating provider record.',
  last_checked_at = '2026-12-12T16:30:00Z'
WHERE slug = 'github-pro-student';

-- 2f. OpenAI Codex -> Restrict explicitly to US & Canada residents ($100 credits, India excluded)
UPDATE public.offers
SET
  name = 'OpenAI Codex / ChatGPT Student Credits (US & Canada Only)',
  short_description = '$100 ChatGPT/Codex student credits via SheerID available strictly to qualifying students residing in the US or Canada (unavailable in India).',
  description = '$100 ChatGPT/Codex student credits via SheerID available strictly to qualifying students residing in the US or Canada (unavailable in India).',
  full_description = 'OpenAI provides promotional $100 ChatGPT credits covering Codex usage exclusively to qualifying university students residing in the United States or Canada via SheerID. Not available to students enrolled in India.',
  offer_type = 'free_credits',
  benefit_type = 'credits',
  plan_name = 'OpenAI Codex Student Credits Promotion',
  included_features = ARRAY['$100 ChatGPT/Codex promotional credits (US/CA only)'],
  benefit_details = '$100 ChatGPT/Codex credits strictly for qualifying US & Canada residents',
  benefit_value = '100',
  benefit_currency = 'USD',
  benefit_duration = 'Promotional credit term',
  offer_is_completely_free = false,
  country_availability = ARRAY['US', 'CA'],
  excluded_countries = ARRAY['IN', 'GB', 'EU'],
  is_global = false,
  availability_status = 'UNAVAILABLE_IN_INDIA',
  minimum_age = 18,
  eligible_student_types = ARRAY['Degree-granting university students in US and Canada'],
  eligible_institution_types = ARRAY['US & Canadian degree-granting colleges/universities'],
  eligibility_conditions = 'Restricted strictly to eligible university students enrolled in and residing in the United States or Canada verified via SheerID. Students in India are ineligible.',
  verification_provider = 'SheerID',
  usage_limits = 'One-time promotional credit allocation; limited to eligible US and Canadian residents.',
  credit_expiry = 'Check redemption expiration on OpenAI promotion page',
  official_source_url = 'https://openai.com/',
  official_claim_url = 'https://openai.com/',
  review_status = 'SOURCE_CHECKED',
  verification_status = 'official_source_checked',
  evidence_notes = 'Updated existing OpenAI Codex record with exact $100 credit amount and strict US/Canada residency restriction (India explicitly excluded).',
  last_checked_at = '2026-12-12T16:30:00Z',
  next_review_at = '2027-01-11T16:30:00Z'
WHERE slug = 'openai-codex-student';

-- 2g. Differentiate IEEE Xplore Campus Library Access vs Paid Annual IEEE Student Membership cleanly
UPDATE public.offers
SET
  name = 'IEEE Xplore Digital Library (Campus Access)',
  short_description = 'Full-text IEEE journals and conference papers accessed via subscribing Indian college library or campus IP proxies.',
  description = 'Full-text IEEE journals and conference papers accessed via subscribing Indian college library or campus IP proxies.',
  full_description = 'Full PDF downloads from IEEE Xplore depend on your Indian university library holding an active IEEE institutional subscription or campus proxy; individual IEEE Student Membership dues do not unlock unlimited Xplore PDFs.',
  benefit_type = 'free_plan',
  offer_type = 'institution_dependent_access',
  benefit_details = 'Campus library / institutional proxy access to IEEE Xplore full texts',
  benefit_value = 'Institutional Subscription',
  benefit_currency = NULL,
  benefit_duration = 'While institution subscribes',
  offer_is_completely_free = true,
  availability_status = 'INSTITUTION_ONLY',
  eligibility_conditions = 'Enrolled students authenticating via a subscribing university library portal or campus IP proxy.',
  student_email_required = false,
  document_verification_available = false,
  verification_provider = 'University Library Proxy',
  institution_partnership_required = true,
  payment_method_required = false,
  payment_card_required = false,
  official_source_url = 'https://ieeexplore.ieee.org/',
  official_claim_url = 'https://ieeexplore.ieee.org/',
  evidence_notes = 'Consolidated/scoped strictly to campus IEEE Xplore proxy access so it never duplicates paid annual ieee-student-membership.',
  last_checked_at = '2026-12-12T16:30:00Z'
WHERE slug = 'ieee-xplore-membership';

-- 2h. Reference Autodesk Flow Studio inside existing Autodesk Education suite note
UPDATE public.offers
SET
  short_description = 'Free 1-year renewable student licenses for AutoCAD, Fusion, Revit, Maya, 3ds Max, and Autodesk Flow Studio.',
  description = 'Free 1-year renewable student licenses for AutoCAD, Fusion, Revit, Maya, 3ds Max, and Autodesk Flow Studio.',
  last_checked_at = '2026-12-12T16:30:00Z'
WHERE slug = 'autodesk-education';

-- 2i. Fix verified 0007 data & link defects (hidden auto-renewal/card flags, missing claim URL, and 404 official URLs)
UPDATE public.offers
SET
  offer_is_completely_free = false,
  cancellation_required = true,
  last_checked_at = '2026-12-12T18:05:00Z'
WHERE slug IN (
  'digitalocean-student-pack',
  'namecheap-github-me-domain',
  'name-com-student',
  'dot-tech-student-domain',
  'framer-student-plan',
  'datadog-student-pack',
  'dashlane-student-pack',
  'ynab-college-free-year'
);

UPDATE public.offers
SET
  offer_is_completely_free = false,
  cancellation_required = true,
  official_source_url = 'https://1password.com/',
  official_claim_url = 'https://education.github.com/pack',
  evidence_notes = 'Updated 404 /github-students/ link to live official 1password.com and GitHub Pack claim page; Year 2 renewal requires paid plan.',
  last_checked_at = '2026-12-12T18:05:00Z'
WHERE slug = '1password-student-pack';

UPDATE public.offers
SET
  official_claim_url = 'https://buffer.com/pricing',
  last_checked_at = '2026-12-12T18:05:00Z'
WHERE slug = 'buffer-free-tier';

UPDATE public.offers
SET
  official_source_url = 'https://www.perplexity.ai/pro',
  official_claim_url = 'https://www.perplexity.ai/pro',
  last_checked_at = '2026-12-12T18:05:00Z'
WHERE slug = 'perplexity-education-pro';

UPDATE public.offers
SET
  official_source_url = 'https://proton.me/student',
  last_checked_at = '2026-12-12T18:05:00Z'
WHERE slug = 'proton-student-discount';

UPDATE public.offers
SET
  official_claim_url = 'https://www.mathworks.com/academia/students.html',
  last_checked_at = '2026-12-12T18:05:00Z'
WHERE slug = 'matlab-campus-student';

UPDATE public.offers
SET
  official_source_url = 'https://www.airindia.com/in/en/deal/student-offer.html',
  official_claim_url = 'https://www.airindia.com/in/en/deal/student-offer.html',
  last_checked_at = '2026-12-12T18:05:00Z'
WHERE slug = 'air-india-student-concession';

UPDATE public.offer_sources
SET source_url = 'https://1password.com/', reviewed_at = '2026-12-12T18:05:00Z'
WHERE offer_id = (SELECT id FROM public.offers WHERE slug = '1password-student-pack');

UPDATE public.offer_sources
SET source_url = 'https://www.perplexity.ai/pro', reviewed_at = '2026-12-12T18:05:00Z'
WHERE offer_id = (SELECT id FROM public.offers WHERE slug = 'perplexity-education-pro');

UPDATE public.offer_sources
SET source_url = 'https://proton.me/student', reviewed_at = '2026-12-12T18:05:00Z'
WHERE offer_id = (SELECT id FROM public.offers WHERE slug = 'proton-student-discount');

UPDATE public.offer_sources
SET source_url = 'https://www.airindia.com/in/en/deal/student-offer.html', reviewed_at = '2026-12-12T18:05:00Z'
WHERE offer_id = (SELECT id FROM public.offers WHERE slug = 'air-india-student-concession');

-- ----------------------------------------------------------------------------
-- 3. Wave 2, 3, & 4 — Import Verified Missing Offers & Candidates (Clean)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_checked_ts timestamptz := '2026-12-12T16:30:00Z';
  v_review_due timestamptz := '2027-01-11T16:30:00Z';

  PROCEDURE import_candidate_v2(
    p_slug text,
    p_brand_slug text,
    p_cat_slug text,
    p_title text,
    p_short_desc text,
    p_benefit_type text,
    p_offer_type text,
    p_plan_name text,
    p_features text[],
    p_benefit_details text,
    p_benefit_value text,
    p_benefit_currency text,
    p_benefit_duration text,
    p_free_trial_duration text,
    p_is_free boolean,
    p_countries text[],
    p_excluded text[],
    p_avail_status text,
    p_eligibility text,
    p_student_types text[],
    p_inst_types text[],
    p_min_age integer,
    p_email_req boolean,
    p_accepted_domains text[],
    p_doc_verif boolean,
    p_verif_provider text,
    p_inst_req boolean,
    p_pay_method_req boolean,
    p_card_req boolean,
    p_price_during numeric,
    p_price_after numeric,
    p_billing_curr text,
    p_auto_renewal boolean,
    p_cancel_req boolean,
    p_renewal_cond text,
    p_usage_limits text,
    p_credit_expiry text,
    p_source_url text,
    p_claim_url text,
    p_terms_url text,
    p_review_status text,
    p_evidence_note text,
    p_is_featured boolean DEFAULT false
  )
  LANGUAGE plpgsql
  AS $inner$
  DECLARE
    v_brand_id uuid;
    v_cat_id uuid;
    v_offer_id uuid;
    v_verif_status text;
  BEGIN
    SELECT id INTO v_brand_id FROM public.brands WHERE slug = p_brand_slug;
    SELECT id INTO v_cat_id FROM public.categories WHERE slug = p_cat_slug;
    IF v_brand_id IS NULL OR v_cat_id IS NULL THEN
      RETURN;
    END IF;

    v_verif_status := CASE
      WHEN p_review_status = 'SOURCE_CHECKED' THEN 'official_source_checked'
      WHEN p_review_status = 'EXPIRED' THEN 'expired'
      WHEN p_review_status = 'PAUSED' THEN 'needs_review'
      ELSE 'unconfirmed'
    END;

    INSERT INTO public.offers (
      slug, name, provider_name, short_description, description, full_description,
      brand_id, category_id, benefit_type, offer_type, plan_name, included_features,
      benefit_details, benefit_value, benefit_currency, benefit_duration, free_trial_duration,
      offer_is_completely_free, country_availability, excluded_countries, is_global, availability_status,
      eligibility_conditions, eligible_student_types, eligible_institution_types, minimum_age,
      student_email_required, accepted_email_domains, document_verification_available,
      verification_provider, institution_partnership_required,
      payment_method_required, payment_card_required, price_during_offer, price_after_offer, billing_currency,
      auto_renewal, cancellation_required, renewal_conditions, usage_limits, credit_expiry,
      official_source_url, official_claim_url, terms_url,
      expiry_reason_none, evidence_notes, source_reviewed_by,
      verification_status, review_status, publication_status, is_published, is_featured,
      last_checked_at, next_review_at
    )
    VALUES (
      p_slug,
      p_title,
      (SELECT name FROM public.brands WHERE id = v_brand_id),
      p_short_desc,
      p_short_desc,
      p_short_desc || ' ' || p_evidence_note,
      v_brand_id,
      v_cat_id,
      p_benefit_type,
      p_offer_type,
      p_plan_name,
      p_features,
      p_benefit_details,
      p_benefit_value,
      p_benefit_currency,
      p_benefit_duration,
      p_free_trial_duration,
      p_is_free,
      p_countries,
      p_excluded,
      ('GLOBAL' = ANY(p_countries)),
      p_avail_status,
      p_eligibility,
      p_student_types,
      p_inst_types,
      p_min_age,
      p_email_req,
      p_accepted_domains,
      p_doc_verif,
      p_verif_provider,
      p_inst_req,
      p_pay_method_req,
      p_card_req,
      p_price_during,
      p_price_after,
      p_billing_curr,
      p_auto_renewal,
      p_cancel_req,
      p_renewal_cond,
      p_usage_limits,
      p_credit_expiry,
      p_source_url,
      p_claim_url,
      p_terms_url,
      'Ongoing academic program; provider has not published a fixed end date.',
      p_evidence_note,
      'LabhSetu Provider-Verified Audit',
      v_verif_status,
      p_review_status,
      'draft',
      false,
      p_is_featured,
      CASE WHEN p_review_status IN ('SOURCE_CHECKED', 'EXPIRED', 'PAUSED') THEN v_checked_ts ELSE NULL END,
      CASE WHEN p_review_status = 'SOURCE_CHECKED' THEN v_review_due ELSE NULL END
    )
    ON CONFLICT (slug) DO NOTHING
    RETURNING id INTO v_offer_id;

    IF v_offer_id IS NOT NULL AND p_source_url IS NOT NULL THEN
      INSERT INTO public.offer_sources (offer_id, source_url, source_type, evidence_note, is_public, captured_at, reviewed_at)
      VALUES (
        v_offer_id,
        p_source_url,
        CASE WHEN p_verif_provider LIKE 'GitHub Student%' THEN 'authorized_partner' ELSE 'official_offer_page' END,
        p_evidence_note,
        true,
        v_checked_ts,
        v_checked_ts
      );
    END IF;
  END;
  $inner$;

BEGIN
  -- 1. AI & MACHINE LEARNING
  CALL import_candidate_v2(
    'deepnote-education', 'deepnote', 'ai-machine-learning',
    'Deepnote Team (GitHub Education Students)',
    'Deepnote Team plan free for verified GitHub Education students with collaborative notebooks, SQL integrations, and 5 GB RAM basic machines.',
    'free_plan', 'free_for_verified_students', 'Deepnote Team Plan',
    ARRAY['Collaborative data notebooks', 'Basic compute machines (5 GB RAM / 2 vCPU)', 'SQL & Snowflake/BigQuery integrations'],
    'Free Deepnote Team plan while eligible as a GitHub Education student', 'Free Team Plan', NULL, 'While GitHub Education eligible', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Enrolled students aged 13+ with an active GitHub Student Developer Pack or verified institutional domain.',
    ARRAY['College students', 'High school students (13+)'], ARRAY['Accredited degree/diploma institutions'], 13,
    true, ARRAY['Institutional domain or GitHub Education proof'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Reverts to Deepnote Free tier once student eligibility expires.',
    'Includes basic compute machines (5 GB RAM / 2 vCPU); higher GPU or enterprise tiers cost extra.', NULL,
    'https://deepnote.com/', 'https://education.github.com/pack', 'https://deepnote.com/pricing',
    'SOURCE_CHECKED', 'Confirmed Deepnote Team plan included free while eligible via GitHub Education.', false
  );

  CALL import_candidate_v2(
    'beautiful-ai-student', 'beautiful-ai', 'ai-machine-learning',
    'Beautiful.ai Pro (1-Year Education Offer)',
    'One-year Beautiful.ai Pro education offer for eligible new subscribers with a verified .edu email address.',
    'extended_trial', 'free_trial', 'Beautiful.ai Pro (1-Year Education Offer)',
    ARRAY['Smart presentation templates', 'Unlimited slides for 1 year', 'Export & team sharing'],
    '1-year Beautiful.ai Pro access for new subscribers with a verified .edu email', '1 year Pro', NULL, '12 months', '12 months', false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'REGIONAL',
    'Restricted to eligible NEW Beautiful.ai subscribers verifying a valid .edu institutional email address (Indian .ac.in/.edu.in domains may not auto-verify).',
    ARRAY['New student subscribers with .edu email'], ARRAY['Institutions issuing verified .edu domains'], 18,
    true, ARRAY['.edu'], false, 'Official Academic Email Verification', false,
    true, false, 0.00, NULL, 'USD', true, true,
    'Subscription converts to paid commercial Pro pricing after 12 months unless cancelled before renewal.',
    'Valid for new subscribers only with verified .edu email; non-.edu domains cannot be assumed eligible.', NULL,
    'https://www.beautiful.ai/education', 'https://www.beautiful.ai/education', 'https://www.beautiful.ai/education',
    'SOURCE_CHECKED', 'Confirmed new-subscriber-only requirement and explicit .edu domain restriction on beautiful.ai/education.', false
  );

  CALL import_candidate_v2(
    'autodesk-flow-studio', 'autodesk', 'ai-machine-learning',
    'Autodesk Flow Studio (Education Lite Access)',
    'Free Autodesk Flow Studio Lite education access for qualifying post-secondary students aged 18+, renewable yearly.',
    'license', 'free_for_verified_students', 'Autodesk Flow Studio Education (Lite access)',
    ARRAY['AI motion capture & camera tracking', 'Browser-based 3D VFX character replacement'],
    'Free renewable annual Lite education access to Autodesk Flow Studio (students 18+)', 'Free Lite Education Access', NULL, '1 year (renewable)', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Post-secondary students aged 18+ and educators at accredited institutions verified via Autodesk SheerID.',
    ARRAY['Post-secondary students aged 18+', 'Faculty'], ARRAY['Accredited colleges and universities'], 18,
    true, ARRAY['SheerID-supported institutional email or enrollment proof'], true, 'Autodesk SheerID', false,
    false, false, 0.00, NULL, NULL, false, false,
    'Must re-verify eligibility annually; license expires if no longer enrolled.',
    'Lite educational access; commercial studio output and commercial credits excluded.', NULL,
    'https://www.autodesk.com/education/edu-software/overview#FLSTEDU', 'https://www.autodesk.com/education/edu-software/overview#FLSTEDU', 'https://www.autodesk.com/education/edu-software/overview',
    'SOURCE_CHECKED', 'Confirmed free annual renewable Flow Studio Education Lite access for post-secondary students 18+.', false
  );

  CALL import_candidate_v2(
    'google-colab-pro-education', 'google', 'ai-machine-learning',
    'Google Colab Pro for Education (Closed)',
    'Unavailable for new sign-ups: promotional free Google Colab Pro student edition has concluded.',
    'free_plan', 'limited_time_promotion', 'Google Colab Pro for Education',
    ARRAY['Previously promoted paid Colab Pro compute units'],
    'Program closed to new student applications', NULL, NULL, NULL, NULL, false,
    ARRAY['US'], ARRAY['IN'], 'UNAVAILABLE_IN_INDIA',
    'Closed to new claimants; general Google Colab free tier remains open to everyone without student status.',
    ARRAY['Closed legacy promotion'], ARRAY[]::text[], 18,
    false, ARRAY[]::text[], false, NULL, false,
    true, true, NULL, 9.99, 'USD', true, true,
    'Colab Pro now requires standard paid subscription ($9.99/mo or compute units).',
    'Unavailable for new sign-ups.', NULL,
    'https://colab.research.google.com/', NULL, 'https://colab.research.google.com/',
    'EXPIRED', 'Marked EXPIRED / unavailable for new sign-ups so students do not pursue closed promo.', false
  );

  CALL import_candidate_v2(
    'elevenlabs-student', 'elevenlabs', 'ai-machine-learning',
    'ElevenLabs ElevenReader Ultra (1 Year Student Access)',
    '1 free year of ElevenReader Ultra for verified academic email holders to convert textbooks and PDFs into speech.',
    'extended_trial', 'free_trial', 'ElevenReader Ultra Student Offer',
    ARRAY['ElevenReader Ultra audio reading for PDFs & notes'],
    '1 year free ElevenReader Ultra via verified academic email', '1 year ElevenReader Ultra', NULL, '12 months', '12 months', false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Enrolled students and educators verifying a supported institutional email address.',
    ARRAY['College students', 'Educators'], ARRAY['Accredited colleges/universities'], 18,
    true, ARRAY['Verified institutional academic domains'], false, 'Academic Email Verification', false,
    false, false, 0.00, NULL, 'USD', true, true,
    'Voice generation commercial API plans charge separate usage fees after free credits.',
    'Separate ElevenLabs voice API plans are usage-capped on the free tier.', NULL,
    'https://elevenlabs.io/', 'https://elevenlabs.io/', 'https://elevenlabs.io/',
    'SOURCE_CHECKED', 'Confirmed official ElevenReader Ultra student access via academic email.', false
  );

  CALL import_candidate_v2(
    'langfuse-student-grant', 'langfuse', 'ai-machine-learning',
    'Langfuse Student & Academic Research Grant',
    'Up to $199/month off Langfuse Cloud Core/Pro or free self-hosted enterprise key for academic research teams.',
    'discount', 'student_discount', 'Langfuse Cloud Core/Pro Discount & Self-Host Research License',
    ARRAY['LLM tracing & evaluation cloud grant', 'Optional self-hosted research license key'],
    'Up to $199/month off Cloud plans or free academic self-hosting license', 'Up to $199/mo off', 'USD', 'Project term', NULL, false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Students registering with a university email and completing the Langfuse grant form.',
    ARRAY['College students', 'Academic researchers'], ARRAY['Universities and research labs'], 18,
    true, ARRAY['University email required for grant approval'], false, 'Langfuse Academic Review', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Usage exceeding grant coverage or transitioning out of school reverts to standard Langfuse pricing.',
    'Subject to Langfuse academic project review and monthly usage caps.', NULL,
    'https://langfuse.com/', 'https://langfuse.com/', 'https://langfuse.com/',
    'SOURCE_CHECKED', 'Confirmed Langfuse student cloud discount & research license policy.', false
  );

  -- 2. CLOUD & INFRASTRUCTURE
  CALL import_candidate_v2(
    'clerk-student-pack', 'clerk', 'cloud-hosting',
    'Clerk Pro Plan (GitHub Student Pack)',
    'Free Clerk Pro plan for eligible GitHub Student Developer Pack members while student status remains active.',
    'free_plan', 'free_for_verified_students', 'Clerk Pro Plan',
    ARRAY['Up to 50,000 monthly retained users', 'Multi-factor auth & organizations (1 workspace)'],
    'Clerk Pro plan free while enrolled in GitHub Student Developer Pack', 'Free Pro Plan', 'USD', 'While enrolled as student', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack members aged 13+ applying pack benefit to one workspace.',
    ARRAY['Enrolled students (13+)'], ARRAY['Accredited degree/diploma schools'], 13,
    true, ARRAY['GitHub Student Pack verified accounts'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Reverts to standard Clerk Hobby or Pro billing when student pack enrollment concludes.',
    'Single workspace Pro allowance (~50,000 monthly retained users).', NULL,
    'https://clerk.com/', 'https://education.github.com/pack', 'https://clerk.com/pricing',
    'SOURCE_CHECKED', 'Confirmed free Clerk Pro tier for enrolled GitHub Student Pack users.', false
  );

  CALL import_candidate_v2(
    'appwrite-education', 'appwrite', 'cloud-hosting',
    'Appwrite Education Program (GitHub Student Pack)',
    'Free Appwrite Cloud Pro resources while verified student status remains valid via GitHub Student Developer Pack.',
    'free_plan', 'free_for_verified_students', 'Appwrite Education (Cloud Pro Tier)',
    ARRAY['Appwrite Cloud Pro databases, auth, storage & functions'],
    'Free Appwrite Cloud Pro resource access while verified student status stays valid', 'Free Cloud Pro Access', 'USD', 'While student status valid', NULL, false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack members activating Appwrite Education.',
    ARRAY['College and high school students'], ARRAY['Accredited institutions'], 13,
    true, ARRAY['GitHub Student Pack accounts'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', true, true,
    'Downgrade to Appwrite Free tier or check renewal before commercial billing begins once student status lapses.',
    'Subject to Appwrite Education project/organization quota limits.', NULL,
    'https://appwrite.io/education', 'https://education.github.com/pack', 'https://appwrite.io/education',
    'SOURCE_CHECKED', 'Confirmed Appwrite Education Cloud Pro access while student status remains valid.', false
  );

  CALL import_candidate_v2(
    'localstack-student', 'localstack', 'cloud-hosting',
    'LocalStack Student License (GitHub Pack)',
    'Free LocalStack student license for local AWS cloud emulation and CI testing through GitHub Student Developer Pack.',
    'license', 'free_for_verified_students', 'LocalStack for Students License',
    ARRAY['Local AWS service emulation (ECS, EKS, Bedrock, Lambda, S3)', 'CI/CD testing without AWS credit card'],
    'Free LocalStack student license through GitHub Student Pack', 'Free Student License', NULL, 'While student pack active', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack member activating LocalStack for Students.',
    ARRAY['Students (13+)'], ARRAY['Accredited academic institutions'], 13,
    true, ARRAY['GitHub Student Pack accounts'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, NULL, false, false,
    'Commercial work requires paid LocalStack licenses; educational/personal learning only.',
    'Non-commercial educational use; single student developer license.', NULL,
    'https://www.localstack.cloud/', 'https://education.github.com/pack', 'https://www.localstack.cloud/',
    'SOURCE_CHECKED', 'Confirmed LocalStack student license through GitHub Student Developer Pack.', false
  );

  CALL import_candidate_v2(
    'stripe-github-student', 'stripe', 'cloud-hosting',
    'Stripe $25 Processing Credit (GitHub Student Pack)',
    '$25 in Stripe fee credit through the GitHub Student Developer Pack to offset initial payment processing fees.',
    'credits', 'free_credits', 'Stripe GitHub Student Pack Credits',
    ARRAY['$25 Stripe fee credit for Payments and Billing'],
    '$25 Stripe credit (offsets fees, not cash)', '25', 'USD', 'Single Pack redemption', NULL, false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack member; live merchant activation in India requires completing standard Stripe KYC and business compliance.',
    ARRAY['Student founders & builders'], ARRAY['Accredited schools'], 18,
    true, ARRAY['GitHub Student Pack accounts'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Once $25 fee credit is used, standard Stripe transaction percentages apply per processed payment.',
    '$25 credit applies solely to eligible Stripe fees (non-cash); India merchant accounts must satisfy regulatory KYC.', 'Per GitHub Pack coupon terms',
    'https://stripe.com/', 'https://education.github.com/pack', 'https://stripe.com/',
    'SOURCE_CHECKED', 'Confirmed $25 Stripe fee credit through GitHub Student Developer Pack with India KYC disclosure.', false
  );

  CALL import_candidate_v2(
    'google-skills-student', 'google', 'learning-education',
    'Google Skills (200 Lab Credits — 1 Year Expiry)',
    '200 Google Skills (Cloud Skills Boost) learning/lab credits for eligible students, valid with one-year expiry.',
    'credits', 'free_credits', 'Google Skills Student Credits',
    ARRAY['Hands-on Google Cloud training labs & skill badges'],
    '200 learning/lab credits with 1-year expiry (training labs only, not GCP hosting)', '200 lab credits', NULL, '1 year credit expiry', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Enrolled university/college students verified through Google Cloud student training application.',
    ARRAY['Higher-education college students'], ARRAY['Accredited universities/colleges'], 18,
    true, ARRAY['Recognized academic email'], false, 'Google Cloud Student Verification', false,
    false, false, 0.00, NULL, NULL, false, false,
    'Expired credits pause paid lab access; free Google Skills Arcade challenges remain open.',
    '200 credits are strictly restricted to training labs on Skills Boost (cannot fund external GCP production resources).', '1 year from credit issuance',
    'https://www.skills.google/', 'https://www.skills.google/', 'https://www.skills.google/',
    'SOURCE_CHECKED', 'Confirmed 200 Google Skills learning/lab credits with 1-year expiry (lab-only, non-GCP-billing).', false
  );

  CALL import_candidate_v2(
    'aws-educate', 'aws', 'cloud-hosting',
    'AWS Educate (Free Cloud Learning & Labs)',
    'Free general cloud education and hands-on AWS training labs open to learners aged 13+ (not an exclusive student-only offer).',
    'free_plan', 'free_general_plan', 'AWS Educate Free Learner Account',
    ARRAY['Self-paced AWS courses & labs without a credit card'],
    'Free general cloud education and hands-on labs (not student-exclusive)', 'Free Learning & Labs', NULL, 'Ongoing free program', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Open to all beginners and pre-professional learners aged 13+ (no college student ID or institutional domain required).',
    ARRAY['General learners & students 13+'], ARRAY[]::text[], 13,
    false, ARRAY[]::text[], false, 'Open Self-Registration', false,
    false, false, 0.00, NULL, NULL, false, false,
    'Separate from paid commercial AWS accounts and paid AWS Certification exams.',
    'Lab-sandboxed learning environment; commercial AWS infrastructure requires a separate billed AWS account.', NULL,
    'https://aws.amazon.com/education/', 'https://aws.amazon.com/training/', 'https://aws.amazon.com/education/',
    'SOURCE_CHECKED', 'Accurately classified AWS Educate as free_general_plan (not student-exclusive) per provider terms.', false
  );

  CALL import_candidate_v2(
    'arduino-cloud-student', 'arduino', 'cloud-hosting',
    'Arduino Cloud Maker Plan (6 Months Free via GitHub Pack)',
    '6 months free Arduino Cloud Maker-plan access plus hardware and certification discounts via GitHub Student Developer Pack.',
    'extended_trial', 'free_trial', 'Arduino Cloud Maker Plan',
    ARRAY['6 months Maker Plan dashboards & OTA uploads', 'Discounts on select Arduino boards & certification'],
    '6 months free Arduino Cloud Maker Plan via GitHub Student Pack', '6 months Maker Plan', NULL, '6 months', '6 months', false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack members redeeming the promo code on Arduino Store.',
    ARRAY['Students (13+)'], ARRAY['Accredited schools and universities'], 13,
    true, ARRAY['GitHub Student Pack accounts'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', true, true,
    'Downgrade to free Arduino Cloud tier or pay regular Maker Plan pricing after 6-month code ends.',
    'Board discounts exclude shipping/import duties in India.', NULL,
    'https://docs.arduino.cc/arduino-cloud/', 'https://education.github.com/pack', 'https://cloud.arduino.cc/',
    'SOURCE_CHECKED', 'Confirmed 6 months free Maker Plan + hardware discounts via GitHub Student Pack.', false
  );

  CALL import_candidate_v2(
    'cloudflare-students', 'cloudflare', 'cloud-hosting',
    'Cloudflare for Students',
    '12 months of waived developer plan features on Cloudflare Workers Paid, Pages, KV, and R2 storage for students 18+.',
    'free_plan', 'free_for_verified_students', 'Cloudflare Student Developer Allowance',
    ARRAY['Workers Paid features, R2, Pages & KV developer quotas'],
    '12 months waived developer plan access for verified students', '12 months waived', 'USD', '12 months', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Higher-education students aged 18+ verified via UNiDAYS or accredited academic email.',
    ARRAY['College students aged 18+'], ARRAY['Accredited higher-education institutions'], 18,
    true, ARRAY['UNiDAYS or institutional email'], true, 'UNiDAYS / Academic Email', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Reverts to standard Cloudflare Free or paid Workers usage billing after 12 months.',
    'Applies up to included Cloudflare Workers Paid quota limits.', NULL,
    'https://www.cloudflare.com/', 'https://www.cloudflare.com/', 'https://www.cloudflare.com/',
    'SOURCE_CHECKED', 'Confirmed Cloudflare student developer offering.', false
  );

  CALL import_candidate_v2(
    'zoho-catalyst-student', 'zoho-catalyst', 'cloud-hosting',
    'Zoho Catalyst Student Pack ($250 Credits)',
    'Up to $250 in Zoho Catalyst serverless hosting, database, and AI credits for 6 months with no credit card required.',
    'credits', 'free_credits', 'Zoho Catalyst Student Plan',
    ARRAY['Up to $250 serverless functions, DB & AI credits', 'Zero overage risk — apps pause on credit cap'],
    'Up to $250 Zoho Catalyst usage credit for 6 months (credit only, not cash)', '250', 'USD', '6 months', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Enrolled students building non-commercial academic or prototype apps.',
    ARRAY['College students'], ARRAY['Accredited colleges/universities'], 18,
    true, ARRAY['Institutional college email or student verification'], true, 'Zoho Catalyst Verification', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Projects automatically pause when the 6-month $250 credit cap ends unless upgraded.',
    'Non-commercial student projects only; capped at $250 across 6 months.', '6 months from activation',
    'https://catalyst.zoho.com/', 'https://catalyst.zoho.com/', 'https://www.zoho.com/catalyst/',
    'SOURCE_CHECKED', 'Confirmed $250/6-month no-card student pack on official catalyst.zoho.com.', true
  );

  CALL import_candidate_v2(
    'spotify-student-india', 'spotify', 'media-entertainment',
    'Spotify Premium Student (India — ₹69/month)',
    'Discounted ₹69/month Spotify Premium Individual plan in India (up to 4 years with annual SheerID re-verification).',
    'discount', 'special_student_pricing', 'Spotify Premium Student (India)',
    ARRAY['Ad-free music listening & offline downloads', '₹69/mo special India student rate'],
    'Spotify Premium Individual at ₹69/month in India', '69', 'INR', 'Monthly (up to 4 years)', NULL, false,
    ARRAY['IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'College/university students aged 18+ enrolled in SheerID-accredited institutions in India (annual re-verification required, max 4 years).',
    ARRAY['Indian college students aged 18+'], ARRAY['Accredited Title/UGC-recognized Indian colleges'], 18,
    true, ARRAY['SheerID-verified institutional credentials'], true, 'SheerID', false,
    true, true, 69.00, 119.00, 'INR', true, true,
    'Auto-renews at ₹69/month while verified; transitions to full individual price (~₹119/mo) after 4 years or if verification lapses.',
    'Single account only; maximum 4 consecutive 12-month student terms.', NULL,
    'https://www.spotify.com/in-en/student/', 'https://www.spotify.com/in-en/student/', 'https://www.spotify.com/in-en/legal/student-discount-terms/',
    'SOURCE_CHECKED', 'Confirmed official India ₹69/month Spotify Student pricing via SheerID.', true
  );

  CALL import_candidate_v2(
    'youtube-premium-student-india', 'youtube', 'media-entertainment',
    'YouTube Premium Student (India — ₹89/month)',
    'Discounted ₹89/month YouTube Premium (or ₹59/month Music Student) for eligible college students in India via SheerID.',
    'discount', 'special_student_pricing', 'YouTube Premium Student (India)',
    ARRAY['Ad-free YouTube, background play & downloads', 'Includes YouTube Music Premium'],
    'YouTube Premium at ₹89/month in India (up to 4 years)', '89', 'INR', 'Monthly (up to 4 years)', NULL, false,
    ARRAY['IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Full-time students at SheerID-verified higher-education colleges in India (requires annual re-verification).',
    ARRAY['Indian college students'], ARRAY['SheerID-approved colleges in India'], 18,
    true, ARRAY['SheerID verification'], true, 'SheerID', false,
    true, true, 89.00, 149.00, 'INR', true, true,
    'Auto-renews at ₹89/month while eligible; converts to standard individual price (~₹149/mo) after 4 years or upon graduation.',
    'Valid only for personal Google Accounts in India; maximum 4 years.', NULL,
    'https://www.youtube.com/premium/student', 'https://www.youtube.com/premium/student', 'https://support.google.com/youtube/answer/9158808',
    'SOURCE_CHECKED', 'Confirmed official India ₹89/mo YouTube Premium Student pricing via SheerID.', true
  );

  CALL import_candidate_v2(
    'adobe-creative-cloud-india', 'adobe', 'design-creative',
    'Adobe Creative Cloud Pro for Students (India)',
    'Student rate in India (₹398.99/month incl. GST first year, renewing at ₹699.01/month in Year 2+) across 20+ Creative Cloud apps.',
    'discount', 'special_student_pricing', 'Adobe Creative Cloud All Apps Student Plan (India)',
    ARRAY['Photoshop, Illustrator, Premiere Pro, After Effects, Acrobat Pro', '100 GB cloud storage & Adobe Firefly credits'],
    'Creative Cloud All Apps at ₹398.99/month Year 1 (₹699.01/month Year 2+)', '398.99', 'INR', '12-month annual commitment (monthly billing)', NULL, false,
    ARRAY['IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Eligible students and teachers aged 18+ at accredited colleges or schools in India verified via UNiDAYS or academic email.',
    ARRAY['Indian college/school students 18+', 'Teachers'], ARRAY['Accredited schools, colleges & universities'], 18,
    true, ARRAY['UNiDAYS or institutional email'], true, 'UNiDAYS / Adobe Edu', false,
    true, true, 398.99, 699.01, 'INR', true, true,
    'Annual paid contract billed monthly; intro rate ₹398.99/mo moves to ₹699.01/mo from Month 13 unless cancelled (early termination fee may apply on annual contract).',
    'Applies to individual Creative Cloud license; qualifying Indian campuses with enterprise grants provide separate institutional access.', NULL,
    'https://www.adobe.com/in/creativecloud/buy/students.html', 'https://www.adobe.com/in/creativecloud/buy/students.html', 'https://www.adobe.com/in/creativecloud/buy/students.html',
    'SOURCE_CHECKED', 'Confirmed exact Year 1 (₹398.99/mo) and Year 2 (₹699.01/mo) GST-inclusive student rates on Adobe India.', true
  );

  -- 3. DEVELOPMENT AND DEVOPS
  CALL import_candidate_v2(
    'gitkraken-student', 'gitkraken', 'development-tools',
    'GitKraken Student Plan (6 Months Free + Discount)',
    'Six months free GitKraken Desktop, GitLens Pro, CLI, and AI tokens, followed by 75%-80% student discount while enrolled.',
    'discount', 'free_trial', 'GitKraken Student Plan',
    ARRAY['6 months free GitKraken Desktop & GitLens Pro', '75%-80% student discount after free months'],
    '6 months free Student Plan, then 75%-80% student discount while verified', '6 months free + 75-80% off', 'USD', '6 months free + renewable student term', '6 months', false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack members activating via GitKraken student sign-up.',
    ARRAY['Students (13+)'], ARRAY['Accredited schools'], 13,
    true, ARRAY['GitHub Student Pack verification'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'After initial 6 free months, discounted student Pro pricing applies if student chooses to continue.',
    'Initial 6 free months apply once per verified student account.', NULL,
    'https://www.gitkraken.com/', 'https://education.github.com/pack', 'https://www.gitkraken.com/',
    'SOURCE_CHECKED', 'Confirmed 6-month free trial followed by 75%-80% student discount policy.', false
  );

  CALL import_candidate_v2(
    'zyte-scrapy-cloud-student', 'zyte', 'development-tools',
    'Zyte Scrapy Cloud (1 Free Forever Unit)',
    'One free forever Scrapy Cloud unit via GitHub Student Developer Pack with unlimited projects, team members, and requests.',
    'free_plan', 'free_for_verified_students', 'Zyte Scrapy Cloud Free Unit',
    ARRAY['1 Free Forever Scrapy Cloud Unit', 'Unlimited projects & requests on unit'],
    '1 Free Scrapy Cloud unit via GitHub Student Pack', '1 Free Cloud Unit', NULL, 'Ongoing single unit', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack member.',
    ARRAY['Students (13+)'], ARRAY['Accredited colleges/schools'], 13,
    true, ARRAY['GitHub Student Pack verification'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Additional concurrent Scrapy Cloud units beyond the 1 included unit incur commercial charges.',
    '120-day data retention and single-unit concurrency cap apply.', NULL,
    'https://www.zyte.com/', 'https://education.github.com/pack', 'https://www.zyte.com/',
    'SOURCE_CHECKED', 'Confirmed 1 free Scrapy Cloud unit in GitHub Student Pack.', false
  );

  CALL import_candidate_v2(
    'sqlgate-student', 'sqlgate', 'development-tools',
    'SQLGate Standard (1-Year Student License)',
    'One year of access to most SQLGate Standard multi-database IDE features (Oracle, MySQL, PostgreSQL, SQL Server) via GitHub Pack.',
    'license', 'free_for_verified_students', 'SQLGate Standard Subscription (Education)',
    ARRAY['Multi-DB IDE for Oracle, MySQL, Postgres & MSSQL', 'Renewable annually up to 4 years'],
    '1-year access to most SQLGate Standard IDE features', '1 year Standard access', NULL, '1 year (up to 4 years)', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack member or academic verification.',
    ARRAY['College students'], ARRAY['Accredited schools & colleges'], 13,
    true, ARRAY['GitHub Student Pack verification'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Commercial enterprise features excluded; non-commercial academic use only.',
    'Provides access to most (not all enterprise) Standard Subscription features; max 4 annual renewals.', NULL,
    'https://www.sqlgate.com/', 'https://education.github.com/pack', 'https://www.sqlgate.com/',
    'SOURCE_CHECKED', 'Confirmed 1-year access to most SQLGate Standard features via GitHub Pack.', false
  );

  CALL import_candidate_v2(
    'poeditor-student', 'poeditor', 'development-tools',
    'POEditor Plus (1-Year Student Access)',
    'One year of POEditor Plan Plus (up to 10,000 localization strings, unlimited collaborators) through GitHub Student Developer Pack.',
    'free_plan', 'free_for_verified_students', 'POEditor Plan Plus',
    ARRAY['Up to 10,000 localization strings', 'Unlimited projects, languages & collaborators'],
    '1 year of POEditor Plan Plus via GitHub Student Developer Pack', '1 year Plus', NULL, '12 months', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack member.',
    ARRAY['Students (13+)'], ARRAY['Accredited institutions'], 13,
    true, ARRAY['GitHub Student Pack verification'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'After 1 free year, 50% academic discount applies if upgraded or reverts to Free 1,000-string plan.',
    'Capped at 10,000 localization strings on Plan Plus.', NULL,
    'https://poeditor.com/', 'https://education.github.com/pack', 'https://poeditor.com/',
    'SOURCE_CHECKED', 'Confirmed 1 year of POEditor Plus in GitHub Student Pack.', false
  );

  CALL import_candidate_v2(
    'travis-ci-student', 'travis-ci', 'development-tools',
    'Travis CI Student Private Builds',
    'Free private builds and continuous integration (1 concurrent job) while eligible as a verified student in GitHub Education.',
    'free_plan', 'free_for_verified_students', 'Travis CI Education Plan',
    ARRAY['Free private CI/CD builds', '1 concurrent build job & unlimited collaborators'],
    'Free private CI builds while eligible as a GitHub Education student', 'Free Private Builds', NULL, 'While student status active', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack account linked to Travis CI.',
    ARRAY['Students (13+)'], ARRAY['Accredited schools'], 13,
    true, ARRAY['GitHub Student Pack verification'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Paid usage credits required once student eligibility concludes.',
    'Capped at 1 concurrent CI build job.', NULL,
    'https://www.travis-ci.com/', 'https://education.github.com/pack', 'https://www.travis-ci.com/',
    'SOURCE_CHECKED', 'Confirmed active Travis CI student private build access.', false
  );

  CALL import_candidate_v2(
    'lambdatest-student', 'lambdatest', 'development-tools',
    'LambdaTest 1-Year Live Plan (GitHub Pack)',
    'One-year free LambdaTest (TestMu AI) Live Plan for interactive browser testing (Automate Mobile is NOT included).',
    'free_plan', 'free_for_verified_students', 'LambdaTest Live Plan',
    ARRAY['Live interactive cross-browser testing across desktop & mobile browsers'],
    '1-year Live Plan via GitHub Student Pack (does not include Automate Mobile)', '1 year Live Plan', NULL, '12 months', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack holder.',
    ARRAY['Students (13+)'], ARRAY['Accredited institutions'], 13,
    true, ARRAY['GitHub Student Pack accounts'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Paid upgrades apply if moving beyond Live Plan or after 12-month benefit ends.',
    'Limited strictly to LambdaTest Live Plan (1 parallel session); Automate Mobile is excluded (see BrowserStack for Automate Mobile).', NULL,
    'https://www.lambdatest.com/', 'https://education.github.com/pack', 'https://www.lambdatest.com/',
    'SOURCE_CHECKED', 'Confirmed 1-year Live Plan scope (explicitly excludes Automate Mobile).', false
  );

  CALL import_candidate_v2(
    'browserstack-student', 'browserstack', 'development-tools',
    'BrowserStack Automate Mobile (1 Parallel / 1 User — 1 Year)',
    'Separate 1-year BrowserStack Automate Mobile plan (1 parallel session, 1 user) for testing on real iOS and Android devices.',
    'free_plan', 'free_for_verified_students', 'BrowserStack Automate Mobile',
    ARRAY['Real Android & iOS device cloud testing (1 parallel, 1 user)'],
    '1-year Automate Mobile benefit (1 parallel session, 1 user)', '1 year Automate Mobile', NULL, '12 months', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack member.',
    ARRAY['Students (13+)'], ARRAY['Accredited schools'], 13,
    true, ARRAY['GitHub Student Pack accounts'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Expires after 12 months; paid BrowserStack pricing required thereafter.',
    'Strictly limited to 1 parallel automated session and 1 user seat.', NULL,
    'https://www.browserstack.com/', 'https://education.github.com/pack', 'https://www.browserstack.com/',
    'SOURCE_CHECKED', 'Confirmed separate 1-year Automate Mobile (1 parallel, 1 user) scope in GitHub Pack.', false
  );

  -- 4. DESIGN AND CAD
  CALL import_candidate_v2(
    'unity-student-plan', 'unity', 'design-creative',
    'Unity Student Plan (Pro Editor + Odin + Synty)',
    'Free Unity Pro Editor features, renewable annually, including Odin Inspector/Validator education license and Synty asset bundle.',
    'license', 'free_for_verified_students', 'Unity Student Plan',
    ARRAY['Unity Pro Editor', 'Odin Inspector & Validator education license', 'Synty 3D asset bundle', 'Unity Cloud perks'],
    'Free Pro Editor, Odin education license, and Synty bundle (renewable annually)', 'Free Unity Student Plan', NULL, '1 year (renewable annually)', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Students aged 16+ enrolled at accredited colleges or secondary schools verified via SheerID or GitHub Student Pack.',
    ARRAY['Students aged 16+'], ARRAY['Accredited schools & colleges'], 16,
    true, ARRAY['SheerID or GitHub Education verification'], true, 'SheerID / GitHub Pack', false,
    false, false, 0.00, NULL, NULL, false, false,
    'Must re-verify enrollment annually; non-commercial academic/learning use only.',
    'Strictly restricted to non-commercial student game/3D learning.', NULL,
    'https://store.unity.com/academic/unity-student', 'https://store.unity.com/academic/unity-student', 'https://store.unity.com/academic/unity-student',
    'SOURCE_CHECKED', 'Confirmed free renewable Pro Editor + Odin license + Synty bundle on store.unity.com.', true
  );

  CALL import_candidate_v2(
    'solidworks-design-standard-student', 'solidworks', 'design-creative',
    'SOLIDWORKS Design Standard (Free 1-Year Windows Student License)',
    'Free 1-year Windows desktop-installed SOLIDWORKS Design Standard student license, renewable annually while eligible.',
    'license', 'free_for_verified_students', 'SOLIDWORKS Design Standard for Students',
    ARRAY['Core 3D CAD part, assembly & drawing tools', 'Sheet metal, weldments & surfacing', 'MySolidWorks training access'],
    'Free 1-year Windows-installed SOLIDWORKS Design Standard student license', '1 year Windows License', NULL, '1 year (renewable while eligible)', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Individual full-time students verifying current academic status via Dassault Systèmes SOLIDWORKS for Students.',
    ARRAY['Engineering & design students'], ARRAY['Accredited colleges, polytechnics & schools'], 16,
    true, ARRAY['Institutional proof / enrollment verification'], true, 'SOLIDWORKS Academic Verification', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Expires after 1 year unless re-verified; paid Design Premium upgrades available separately for Simulation/CAM.',
    'Windows PC installation required (macOS/Linux native excluded); Simulation and CAM modules require paid Design Premium.', NULL,
    'https://www.solidworks.com/free-for-students', 'https://www.solidworks.com/free-for-students', 'https://www.solidworks.com/free-for-students',
    'SOURCE_CHECKED', 'Confirmed free 1-year Windows-installed SOLIDWORKS Design Standard student license including India.', true
  );

  CALL import_candidate_v2(
    'onshape-education', 'onshape', 'design-creative',
    'Onshape Education Plan',
    'Free cloud-native browser CAD and PDM plan for verified students and educators strictly for education use.',
    'free_plan', 'free_for_verified_students', 'Onshape Education Plan',
    ARRAY['Browser-native 3D CAD & PDM', 'Real-time collaborative assemblies', 'Onshape Learning Center courses'],
    'Free cloud CAD and PDM plan for non-commercial student coursework', 'Free Education Plan', NULL, 'While enrolled in education', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Enrolled students and educators registering with school/institution verification for educational use.',
    ARRAY['College & high school students', 'Educators'], ARRAY['Accredited schools & colleges'], 13,
    true, ARRAY['School verification details'], false, 'Onshape Education Review', false,
    false, false, 0.00, NULL, NULL, false, false,
    'Commercial usage requires paid Onshape Professional/Enterprise subscriptions.',
    'Non-commercial educational coursework only.', NULL,
    'https://www.onshape.com/en/education/', 'https://www.onshape.com/en/education/', 'https://www.onshape.com/en/education/',
    'SOURCE_CHECKED', 'Confirmed official free Onshape Education browser CAD plan.', false
  );

  CALL import_candidate_v2(
    'vectorworks-student', 'vectorworks', 'design-creative',
    'Vectorworks Student License (Eligible Markets Only)',
    'Free educational Vectorworks license in eligible markets only; India eligibility must be verified directly before publishing to India.',
    'license', 'free_for_verified_students', 'Vectorworks Student Design Suite',
    ARRAY['Architect, Landmark, Spotlight & Fundamentals modules'],
    'Free educational license in eligible markets (India eligibility pending direct check)', 'Free Educational License', NULL, '1 year (renewable)', NULL, true,
    ARRAY['US', 'GB', 'EU', 'CA', 'AU'], ARRAY[]::text[], 'REGIONAL',
    'Currently confirmed only in select supported markets via Vectorworks regional portals; check India distributor/ISIC acceptance before promoting locally.',
    ARRAY['Architecture & design students'], ARRAY['Recognized design schools'], 18,
    true, ARRAY['Regional distributor / SheerID supported institutions'], true, 'SheerID / Vectorworks Portal', false,
    false, false, 0.00, NULL, NULL, false, false,
    'Educational watermark applied on exports.',
    'Restricted to eligible regional markets; verify direct India enrollment approval on student.myvectorworks.net before adding IN.', NULL,
    'https://student.myvectorworks.net/', NULL, 'https://student.myvectorworks.net/',
    'NEEDS_VERIFICATION', 'Kept in NEEDS_VERIFICATION without IN until direct India portal verification succeeds per policy.', false
  );

  CALL import_candidate_v2(
    'visme-student-discount', 'visme', 'design-creative',
    'Visme Starter Plan (3 Months Free via GitHub Pack)',
    'Three months free of Visme Starter plan (not Pro) via GitHub Student Developer Pack with 1 GB storage and watermark-free PDF/image exports.',
    'extended_trial', 'free_trial', 'Visme Starter Plan (GitHub Student Pack)',
    ARRAY['Premium presentation/infographic templates', '1 GB storage & high-res PDF/PNG/JPG exports'],
    '3 months free Visme Starter plan via GitHub Student Pack (not full Pro)', '3 months free Starter', 'USD', '3 months', '3 months', false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack member (separate ~$48/yr student pricing option also offered via academic email support).',
    ARRAY['Students (13+)'], ARRAY['Accredited colleges/schools'], 13,
    true, ARRAY['GitHub Student Pack accounts'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', true, true,
    'Downgrades to free Basic or charges standard renewal rate after 3 free Starter months unless cancelled.',
    'Grants Visme Starter plan (1 GB storage, not full Pro brand-kit/team features).', NULL,
    'https://www.visme.co/', 'https://education.github.com/pack', 'https://www.visme.co/',
    'SOURCE_CHECKED', 'Clarified exact 3 months free Starter tier (not Pro) in GitHub Student Pack.', false
  );

  CALL import_candidate_v2(
    'excalidraw-plus-education', 'excalidraw', 'design-creative',
    'Excalidraw+ Education Discount',
    'Core Excalidraw whiteboard is free for everyone; verified academic emails receive discounted Excalidraw+ workspace subscriptions.',
    'discount', 'student_discount', 'Excalidraw+ Education Pricing',
    ARRAY['Collaborative saved workspaces, scenes & PDF export on Plus'],
    'Core whiteboard free for all; educational discount on Excalidraw+ workspaces', 'Education Plus Pricing', 'USD', 'Monthly / Annual', NULL, false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Students and teachers using recognized academic emails for optional Excalidraw+ workspaces.',
    ARRAY['Students & educators'], ARRAY['Accredited educational institutions'], 13,
    true, ARRAY['Recognized institutional email'], false, 'Academic Email Verification', false,
    true, true, NULL, NULL, 'USD', true, true,
    'Paid Plus subscription auto-renews unless cancelled; free web whiteboard at excalidraw.com requires no account.',
    'Core Excalidraw web whiteboard is open free for everyone without payment.', NULL,
    'https://excalidraw.com/', 'https://excalidraw.com/', 'https://excalidraw.com/',
    'SOURCE_CHECKED', 'Confirmed separation between general free Excalidraw whiteboard and paid Excalidraw+ student discount.', false
  );

  CALL import_candidate_v2(
    'tinkercad-free', 'tinkercad', 'design-creative',
    'Tinkercad (Free Web App for Everyone)',
    'Browser-based 3D CAD, Arduino/circuit simulator, Codeblocks, and Sim Lab free for everyone (not student-exclusive).',
    'free_plan', 'free_general_plan', 'Tinkercad Free Web App',
    ARRAY['3D CAD modeling, Arduino Circuits & Codeblocks'],
    'Free 3D CAD & circuit simulator for everyone (not student-exclusive)', 'Free for everyone', NULL, 'Ongoing free general tool', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Open to everyone — hobbyists, students, teachers — with no college email or student verification needed.',
    ARRAY['Everyone (general free tool)'], ARRAY[]::text[], 13,
    false, ARRAY[]::text[], false, NULL, false,
    false, false, 0.00, NULL, NULL, false, false,
    'Zero subscription charges apply.',
    'Hosted free by Autodesk without academic exclusivity.', NULL,
    'https://www.tinkercad.com/', 'https://www.tinkercad.com/', 'https://www.tinkercad.com/',
    'SOURCE_CHECKED', 'Classified strictly as free_general_plan (not student-exclusive).', false
  );

  -- 5. PRODUCTIVITY
  CALL import_candidate_v2(
    'craft-education', 'craft', 'productivity',
    'Craft Education Plan (Up to 250 GB Storage)',
    'Free Craft Education workspace with up to 250 GB storage and Plus features on an annual school email verification cycle.',
    'free_plan', 'free_for_verified_students', 'Craft Education Plan',
    ARRAY['Plus-equivalent formatting & unlimited documents', 'Up to 250 GB storage across spaces'],
    'Free Craft Education plan (up to 250 GB storage; 1-year verification cycle)', 'Free Education (up to 250 GB)', NULL, '1-year verification cycle', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Currently enrolled students, faculty, and staff verifying a recognized school-issued institutional email address.',
    ARRAY['College students', 'Faculty & staff'], ARRAY['Accredited colleges/universities'], 16,
    true, ARRAY['Recognized institutional academic emails'], false, 'Craft Academic Email Verification', false,
    false, false, 0.00, NULL, NULL, false, false,
    'Annual academic verification required; reverts to Craft Free tier limits if verification is not renewed.',
    'Up to 250 GB storage cap across Craft spaces.', NULL,
    'https://www.craft.do/education', 'https://www.craft.do/education', 'https://www.craft.do/education',
    'SOURCE_CHECKED', 'Confirmed up to 250 GB storage and 1-year verification cycle on craft.do/education.', true
  );

  CALL import_candidate_v2(
    'airtable-student-plan', 'airtable', 'productivity',
    'Airtable Education (120-Day .edu Trial + Approved 6–24 Month Plan)',
    'Valid .edu accounts receive an automatic 120-day Team trial; qualifying students separately approved get 6–24 months free Team access.',
    'free_plan', 'free_for_verified_students', 'Airtable Student Team Plan',
    ARRAY['Automatic 120-day Team workspace trial (.edu)', '6-24 months free Team access after separate approval'],
    'Automatic 120-day Team trial (.edu) + separately approved 6-24 month student plan', '120-day trial / 6-24 mo plan', 'USD', '6 to 24 months upon approval', '120 days automatic (.edu)', false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'REGIONAL',
    'Automatic 120-day Team trial applies strictly to .edu emails; separately reviewed 6-24 month student plan requires application approval (non-.edu domains such as .ac.in/.edu.in may not qualify automatically).',
    ARRAY['University students with .edu email'], ARRAY['Accredited colleges/universities'], 18,
    true, ARRAY['.edu'], true, 'Airtable Education Application', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Reverts to Airtable Free plan once the 120-day trial or approved 6-24 month student Team grant expires unless upgraded.',
    'Single workspace Team limit; do not assume Indian .ac.in/.edu.in emails receive automatic 120-day .edu activation.', NULL,
    'https://www.airtable.com/solutions/education', 'https://www.airtable.com/solutions/education', 'https://www.airtable.com/solutions/education',
    'SOURCE_CHECKED', 'Clearly distinguishes automatic 120-day .edu trial from separately approved 6-24 month student plan.', false
  );

  CALL import_candidate_v2(
    'pomodone-github-pack', 'pomodone', 'productivity',
    'PomoDone Lite (2 Years Free via GitHub Pack)',
    'Free PomoDone Lite plan for two years for focus and Pomodoro task tracking via GitHub Student Developer Pack.',
    'extended_trial', 'free_for_verified_students', 'PomoDone Lite Plan',
    ARRAY['2 years free PomoDone Lite plan', 'Task tool integrations & Pomodoro timer'],
    'Free PomoDone Lite plan for 2 years via GitHub Student Pack', '2 years Lite Plan', NULL, '24 months', '24 months', true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack member activating via Pack benefits dashboard (RoundPie integration).',
    ARRAY['Students (13+)'], ARRAY['Accredited schools'], 13,
    true, ARRAY['GitHub Student Pack verification'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Standard paid plan applies after 2-year allotment if continued.',
    'Limited to Lite plan integrations.', NULL,
    'https://education.github.com/pack', 'https://education.github.com/pack', 'https://theroundpie.com/',
    'SOURCE_CHECKED', 'Confirmed 2 years free Lite plan via GitHub Student Developer Pack.', false
  );

  CALL import_candidate_v2(
    'linear-education', 'linear', 'productivity',
    'Linear Education Program (1 Year Free)',
    'One year free Basic/Business access for verified student-led initiatives and clubs (+ 75% edu staff discount).',
    'free_plan', 'free_for_verified_students', 'Linear Education Workspace',
    ARRAY['1 year free workspace for student-led initiatives & clubs'],
    '1 year free workspace access for qualifying student-led teams', '1 year free', 'USD', '12 months', NULL, false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Student-led programs/clubs emailing support@linear.app from an accredited school email with official enrollment proof (student ID cards excluded).',
    ARRAY['Student clubs & academic teams'], ARRAY['Accredited colleges/universities'], 18,
    true, ARRAY['Official accredited institutional email'], true, 'Linear Manual Support Review', false,
    false, false, 0.00, NULL, 'USD', true, true,
    'Converts to Free workspace limits or paid seats after 1 year unless cancelled.',
    'Student ID cards are not accepted as accreditation proof.', NULL,
    'https://linear.app/', 'https://linear.app/', 'https://linear.app/',
    'SOURCE_CHECKED', 'Confirmed 1-year student program policy and enrollment-proof condition.', false
  );

  CALL import_candidate_v2(
    'raycast-pro-student', 'raycast', 'productivity',
    'Raycast Pro Student Discount (50% Off)',
    '50% discount on Raycast Pro (core sync & Pro tools; Advanced AI add-on excluded) via student verification form.',
    'discount', 'student_discount', 'Raycast Pro Student Plan',
    ARRAY['50% off Raycast Pro subscription', 'Cloud sync, clipboard history & window management'],
    '50% off Raycast Pro monthly/annual plan (Advanced AI add-on excluded)', '50% off Pro', 'USD', 'While enrolled as student', NULL, false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'College students submitting institutional email, college name, degree, and graduation year via official Raycast student request form.',
    ARRAY['College/university students'], ARRAY['Accredited universities'], 18,
    true, ARRAY['Accredited institutional email'], false, 'Raycast Manual Review', false,
    true, true, NULL, NULL, 'USD', true, true,
    'Paid discounted subscription auto-renews unless cancelled; Advanced AI add-on billed separately.',
    'Advanced AI add-on excluded from 50% student promo.', NULL,
    'https://www.raycast.com/#pricing', 'https://www.raycast.com/#pricing', 'https://www.raycast.com/#pricing',
    'SOURCE_CHECKED', 'Confirmed 50% Raycast Pro student discount policy.', false
  );

  -- 6. SCIENCE AND ENGINEERING
  CALL import_candidate_v2(
    'altair-student-edition', 'altair', 'science-research',
    'Altair Student Edition Bundle',
    'Free Altair Student Edition suite with educational verification unlocking 50+ simulation, CAE, and AI Studio (RapidMiner) tools.',
    'license', 'free_for_verified_students', 'Altair Student Edition Bundle',
    ARRAY['50+ Altair CAE, simulation & AI Studio tools via Altair One'],
    'Free Altair Student Edition software bundle with educational verification', 'Free Student Edition', NULL, 'Annual academic license', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'College/university students creating an Altair One account with academic verification.',
    ARRAY['Engineering & data students'], ARRAY['Accredited colleges/universities'], 18,
    true, ARRAY['Institutional college verification on Altair One'], true, 'Altair One Verification', false,
    false, false, 0.00, NULL, NULL, false, false,
    'Must re-generate license annually while enrolled; non-commercial learning only.',
    'Node/element limits apply inside Student Edition simulation solvers.', NULL,
    'https://www.altair.com/', 'https://www.altair.com/', 'https://www.altair.com/',
    'SOURCE_CHECKED', 'Confirmed free Altair Student Edition Bundle via Altair One educational verification.', false
  );

  CALL import_candidate_v2(
    'nvidia-dli-university', 'nvidia', 'science-research',
    'NVIDIA DLI — Institution Teaching Kits & Faculty Workshops',
    'Institution and faculty-mediated student access to complimentary DLI training codes and labs through approved University Teaching Kits.',
    'free_plan', 'institution_dependent_access', 'NVIDIA DLI Teaching Kits & Campus Workshops',
    ARRAY['Faculty-mediated DLI online lab & certificate codes via Teaching Kits'],
    'Faculty/institution-mediated student DLI access through approved Teaching Kits', 'Faculty-Mediated Access', NULL, 'Course/semester term', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INSTITUTION_ONLY',
    'Individual students cannot self-claim free paid DLI course vouchers directly; requires an enrolled university educator/Ambassador integrating an approved DLI Teaching Kit.',
    ARRAY['University students in DLI-participating classes'], ARRAY['Universities with NVIDIA DLI Teaching Kit faculty'], 18,
    true, ARRAY['University class enrollment'], false, 'Faculty Teaching Kit / DLI Ambassador', true,
    false, false, 0.00, NULL, 'USD', false, false,
    'Individual paid self-paced DLI certificate courses outside Teaching Kits cost standard retail fees.',
    'Dependent entirely on university faculty obtaining Teaching Kit / Ambassador approval.', NULL,
    'https://www.nvidia.com/en-us/training/educator-programs/', 'https://www.nvidia.com/en-us/training/educator-programs/', 'https://www.nvidia.com/en-us/training/educator-programs/',
    'SOURCE_CHECKED', 'Accurately modeled as institution_dependent_access requiring faculty DLI Teaching Kits.', false
  );

  CALL import_candidate_v2(
    'nvidia-open-course-materials', 'nvidia', 'science-research',
    'NVIDIA Open-Source Course Materials (General Free Learning)',
    'Openly licensed (Apache 2.0 / CC BY 4.0) accelerated computing and AI self-study course materials free for everyone.',
    'free_plan', 'free_general_plan', 'NVIDIA Open-Source Self-Study Courses',
    ARRAY['Openly licensed CUDA, AI & GPU notebooks (Apache 2.0 / CC BY 4.0)'],
    'General free open-source AI & GPU course materials (open to everyone)', 'Free for everyone', NULL, 'Ongoing open-source access', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Open to all developers, students, and researchers globally without university Teaching Kit approval.',
    ARRAY['Everyone (general free resource)'], ARRAY[]::text[], 13,
    false, ARRAY[]::text[], false, NULL, false,
    false, false, 0.00, NULL, NULL, false, false,
    'Zero subscription fees; separate from paid instructor-led DLI certificates.',
    'Open-source materials do not include paid DLI certification vouchers.', NULL,
    'https://www.nvidia.com/en-us/training/', 'https://www.nvidia.com/en-us/training/', 'https://www.nvidia.com/en-us/training/',
    'SOURCE_CHECKED', 'Added separate free_general_plan entry for NVIDIA open-source course materials distinct from institutional DLI Teaching Kits.', false
  );

  -- 7. LEARNING
  CALL import_candidate_v2(
    'boot-dev-student', 'boot-dev', 'learning-education',
    'Boot.dev (3 Months Free via GitHub Pack)',
    'Three months free full backend engineering membership (Python, Go, TypeScript, DevOps) through GitHub Student Developer Pack.',
    'extended_trial', 'free_trial', 'Boot.dev Membership (GitHub Pack)',
    ARRAY['3 months free full interactive backend track', 'Python, Go, TypeScript & DevOps projects'],
    '3 months free full membership through GitHub Student Developer Pack', '3 months free', 'USD', '3 months', '3 months', false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack member signing into Boot.dev via GitHub.',
    ARRAY['Students (13+)'], ARRAY['Accredited schools & colleges'], 13,
    true, ARRAY['GitHub Student Pack verification'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', true, true,
    'Reverts to free read-only content or requires paid subscription after the 3-month Pack period ends.',
    'Single 3-month promotional activation per verified GitHub Student Pack account.', NULL,
    'https://boot.dev/', 'https://education.github.com/pack', 'https://boot.dev/',
    'SOURCE_CHECKED', 'Confirmed 3 months free via GitHub Student Developer Pack.', false
  );

  CALL import_candidate_v2(
    'codedex-club-student', 'codedex', 'learning-education',
    'Codédex Club (1 Month Free via GitHub Pack)',
    'One month free Codédex Club full catalog membership according to current GitHub Student Developer Pack listing.',
    'extended_trial', 'free_trial', 'Codédex Club (GitHub Pack)',
    ARRAY['1 month Codédex Club full course catalog (Python, Web, SQL, GenAI)'],
    '1 month free Codédex Club per current GitHub Student Pack listing', '1 month free Club', 'USD', '1 month', '1 month', false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack member (new activations from Nov 1, 2026 receive 1 month free rather than 6 months).',
    ARRAY['Students (13+)'], ARRAY['Accredited schools'], 13,
    true, ARRAY['GitHub Student Pack verification'], true, 'GitHub Student Developer Pack', false,
    false, false, 0.00, NULL, 'USD', true, true,
    'Reverts to free basic lessons or paid Club subscription after 1 month unless subscribed.',
    'Updated duration is strictly 1 free month for current activations (do not expect legacy 6-month term).', NULL,
    'https://www.codedex.io/', 'https://education.github.com/pack', 'https://www.codedex.io/',
    'SOURCE_CHECKED', 'Confirmed updated 1-month Codédex Club duration on GitHub Student Pack.', false
  );

  CALL import_candidate_v2(
    'github-foundations-certification', 'github', 'learning-education',
    'GitHub Foundations Certification Voucher (Limited Availability)',
    'Complimentary GH-900 / GH-300 exam fee waiver available only while limited voucher batches last (availability not assured).',
    'other', 'limited_time_promotion', 'GitHub Foundations Certification Voucher',
    ARRAY['Complimentary exam waiver (subject to limited batch stock)'],
    'Limited-supply exam voucher via GitHub Pack / DataCamp track (subject to availability)', 'Limited Exam Voucher', 'USD', 'Limited batch availability', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Verified GitHub Student Developer Pack members completing the required DataCamp GitHub Foundations track or redeeming eligible Pack voucher tiles while supplies last.',
    ARRAY['GitHub Student Pack students'], ARRAY['Accredited institutions'], 13,
    true, ARRAY['GitHub Student Pack accounts'], true, 'GitHub Pack / DataCamp', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Standard Microsoft/Pearson VUE exam fees apply if voucher inventory is exhausted or expired.',
    'Voucher availability is strictly limited by batch inventory (up to 15 business days processing) and issuance is not assured for every applicant.', 'Voucher batch expiration applies',
    'https://education.github.com/pack', 'https://education.github.com/pack', 'https://education.github.com/pack',
    'SOURCE_CHECKED', 'Explicitly documented limited voucher supply and non-entitlement per provider policy.', false
  );

  CALL import_candidate_v2(
    'ibm-skillsbuild', 'ibm', 'learning-education',
    'IBM SkillsBuild (Free Learning & Digital Credentials)',
    'Free online AI, cybersecurity, data, and cloud courses with digital badges open broadly globally (not student-exclusive).',
    'free_plan', 'free_general_plan', 'IBM SkillsBuild Free Learner Portal',
    ARRAY['1,000+ self-paced courses & IBM digital credentials'],
    'Free general learning and digital credentials (not student-exclusive)', 'Free for everyone', NULL, 'Ongoing free program', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Open globally to high school students, college students, jobseekers, and adult learners without student-ID exclusivity.',
    ARRAY['Students & general public'], ARRAY[]::text[], 13,
    false, ARRAY[]::text[], false, 'Open Self-Registration', false,
    false, false, 0.00, NULL, NULL, false, false,
    'No subscription fees.',
    'Classified strictly as free_general_plan since adult non-students also qualify freely.', NULL,
    'https://skillsbuild.org/college-students', 'https://skillsbuild.org/college-students', 'https://skillsbuild.org/',
    'SOURCE_CHECKED', 'Classified IBM SkillsBuild strictly as free_general_plan (not student-exclusive).', false
  );

  CALL import_candidate_v2(
    'microsoft-applied-skills', 'microsoft', 'learning-education',
    'Microsoft Applied Skills (Free Lab Assessments — Terms Apply)',
    'Scenario-based Microsoft Learn interactive lab assessments currently free for all learners (72-hour retake wait; not student-exclusive).',
    'free_plan', 'free_general_plan', 'Microsoft Applied Skills Interactive Lab Credentials',
    ARRAY['Scenario-based interactive Azure/AI lab assessments', 'Microsoft Learn shareable verifiable credential'],
    'General free lab assessments currently no-cost (exam terms governed by Microsoft Learn)', 'Free Lab Assessment (Current Terms)', NULL, 'Ongoing subject to Microsoft Learn terms', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Open to all Microsoft Learn users globally; not restricted to students and does NOT make paid role-based Microsoft Certifications free.',
    ARRAY['Students & professionals broadly'], ARRAY[]::text[], 13,
    false, ARRAY[]::text[], false, 'Microsoft Learn Account', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Commercial role-based/expert certification exams still charge standard exam fees.',
    '72-hour cooldown between failed assessment retakes; free status applies only to Applied Skills labs per current Microsoft Learn policy (not every Microsoft assessment).', NULL,
    'https://learn.microsoft.com/en-us/credentials/browse/?credential_types=applied%20skills', 'https://learn.microsoft.com/en-us/credentials/browse/?credential_types=applied%20skills', 'https://learn.microsoft.com/en-us/credentials/',
    'SOURCE_CHECKED', 'Validated on Microsoft Learn: Applied Skills lab assessments are currently free with 72h retake cooldown (free_general_plan; does not cover paid cert exams).', false
  );

  CALL import_candidate_v2(
    'cisco-netacad', 'cisco', 'learning-education',
    'Cisco Networking Academy (General Free Courses)',
    'Free self-paced networking, CCNA prep, Python, and cybersecurity courses open globally (not a student-only offer).',
    'free_plan', 'free_general_plan', 'Cisco Networking Academy Self-Paced',
    ARRAY['Self-paced Networking, Python, IoT & Cybersecurity courses'],
    'General free online tech courses open globally (not student-only)', 'Free Self-Paced Courses', NULL, 'Ongoing free courses', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Self-paced NetAcad courses are free for everyone globally; instructor-led cohorts depend on participating academies.',
    ARRAY['General learners & students'], ARRAY[]::text[], 13,
    false, ARRAY[]::text[], false, 'Open Self-Registration', false,
    false, false, 0.00, NULL, 'USD', false, false,
    'Official Cisco commercial proctored exams (such as CCNA) carry standard exam fees.',
    'Self-paced digital courses are open broadly without student verification; classified free_general_plan.', NULL,
    'https://www.netacad.com/', 'https://www.netacad.com/', 'https://www.netacad.com/',
    'SOURCE_CHECKED', 'Classified Cisco Networking Academy strictly as free_general_plan (not student-only).', false
  );

  CALL import_candidate_v2(
    'hackthebox-academy-student', 'hackthebox', 'learning-education',
    'Hack The Box Academy Student Discount (~$8/month)',
    'Paid student-discounted HTB Academy Student Subscription (~$8/month + tax) unlocking Tier II/Silver security modules (not free premium).',
    'discount', 'special_student_pricing', 'HTB Academy Student Subscription',
    ARRAY['Access up to Tier II / Silver security modules', 'Unlimited Pwnbox lab spawning'],
    'Discounted paid student subscription (~$8/month + tax; not free)', '8/mo', 'USD', 'Monthly paid student plan', NULL, false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INDIA_AVAILABLE',
    'Enrolled students linking and verifying an institutional university email inside an existing HTB profile.',
    ARRAY['University/college students'], ARRAY['Accredited colleges/universities'], 18,
    true, ARRAY['Verified university email linked in HTB settings'], false, 'HTB Academic Email Check', false,
    true, true, 8.00, 18.00, 'USD', true, true,
    'Paid ~$8/month + tax billing auto-renews monthly; commercial Tier III/Gold paths and full Silver retail pricing apply otherwise.',
    'Covers modules up to Tier II/Silver level; requires active paid monthly billing (~$8/mo).', NULL,
    'https://academy.hackthebox.com/', 'https://academy.hackthebox.com/', 'https://academy.hackthebox.com/',
    'SOURCE_CHECKED', 'Labeled strictly as discounted paid special_student_pricing (~$8/mo), never as free premium.', false
  );

  -- 8. MEDIA AND CAREER
  CALL import_candidate_v2(
    'ft-schools', 'financial-times', 'media-entertainment',
    'Financial Times Schools (Ages 16–19 Participating Schools)',
    'Free digital access to ft.com strictly for secondary school students aged 16–19 and teachers at registered participating schools.',
    'free_plan', 'institution_dependent_access', 'FT Schools Program',
    ARRAY['Digital ft.com access for registered secondary schools (ages 16-19)'],
    'Free ft.com access for 16-19 students via registered participating schools', 'School License (Ages 16-19)', NULL, 'While school enrolled', NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'INSTITUTION_ONLY',
    'Restricted strictly to secondary/high school students aged 16–19 whose school registers and participates in FT Schools (undergrad colleges require campus library SSO; Infosys Springboard curates select FT items in India).',
    ARRAY['Secondary school students aged 16-19', 'Secondary teachers'], ARRAY['Registered participating secondary schools'], 16,
    true, ARRAY['School-issued verification / participating school registration'], false, 'Participating School Registration', true,
    false, false, 0.00, NULL, NULL, false, false,
    'Direct individual university/college claims without participating library SSO require paid FT subscription.',
    'High school 16-19 age bracket + school participation required.', NULL,
    'https://www.ft.com/', 'https://www.ft.com/', 'https://www.ft.com/',
    'SOURCE_CHECKED', 'Accurately scoped to 16-19 secondary students at participating registered schools (institution_dependent_access).', false
  );

  CALL import_candidate_v2(
    'handshake-student-careers', 'handshake', 'student-memberships',
    'Handshake Career Network (Partner Universities — US/UK/EU Focus)',
    'University-partnered career network requiring institutional school connection; primary university footprint is US, UK, and Europe (restricted in India).',
    'free_plan', 'institution_dependent_access', 'Handshake University Career Network',
    ARRAY['Campus career center jobs, fairs & employer messaging'],
    'Requires university career-center connection (primarily US, UK, EU)', 'Partner University Access', NULL, 'While connected to partner school', NULL, true,
    ARRAY['US', 'GB', 'EU'], ARRAY['IN'], 'UNAVAILABLE_IN_INDIA',
    'Requires institutional enrollment and career-center partnership with Handshake (predominantly US, UK, and European universities; Indian colleges lack standard campus Handshake integration).',
    ARRAY['Students at partner US/UK/EU universities'], ARRAY['Handshake partner higher-ed institutions'], 18,
    true, ARRAY['Partner university SSO / academic email'], false, 'University Career Center SSO', true,
    false, false, 0.00, NULL, NULL, false, false,
    'Indian university students without foreign partner enrollment are restricted to general open postings where listed.',
    'Indian colleges largely lack institutional Handshake career-center integration.', NULL,
    'https://joinhandshake.com/', NULL, 'https://joinhandshake.com/',
    'NEEDS_VERIFICATION', 'Held unpublished/private with explicit school-connection requirement and India restriction documented.', false
  );

  -- UNVERIFIED THIRD-PARTY DIRECTORY CANDIDATES (KEPT IN NEEDS_VERIFICATION)
  CALL import_candidate_v2(
    'amd-ai-fireworks-student', 'amd-fireworks', 'ai-machine-learning',
    'AMD AI Developer / Fireworks AI Credits',
    'Third-party directory citation for AMD Cloud / $50 Fireworks credits; official direct student terms remain unverified.',
    'credits', 'free_credits', 'AMD / Fireworks Promotional Credits',
    ARRAY['Pending direct official terms verification'],
    'Pending direct provider verification for current eligibility and India support', NULL, 'USD', NULL, NULL, false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'UNKNOWN',
    'Requires direct verification on AMD and Fireworks AI official pages before activation.',
    ARRAY['Unconfirmed'], ARRAY[]::text[], 18,
    false, ARRAY[]::text[], false, NULL, false,
    false, false, NULL, NULL, 'USD', false, false,
    'Confirm credit expiry and billing terms directly on official pages.',
    'Held in private review queue; aggregator listing alone is not sufficient proof.', NULL,
    'https://www.amd.com/', NULL, 'https://www.amd.com/',
    'NEEDS_VERIFICATION', 'Kept strictly in NEEDS_VERIFICATION pending official provider-owned source.', false
  );

  CALL import_candidate_v2(
    'thunder-compute-student', 'thunder-compute', 'cloud-hosting',
    'Thunder Compute GPU Credits',
    'Directory citation for promotional GPU credits; direct vendor terms and billing checks remain unverified.',
    'credits', 'free_credits', 'Thunder Compute Credits',
    ARRAY['Pending direct official verification'],
    'Pending direct provider verification of student GPU credit terms', NULL, 'USD', NULL, NULL, false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'UNKNOWN',
    'Confirm official student eligibility directly on Thunder Compute pricing/terms page.',
    ARRAY['Unconfirmed'], ARRAY[]::text[], 18,
    false, ARRAY[]::text[], false, NULL, false,
    true, false, NULL, NULL, 'USD', false, false,
    'Verify billing and expiration terms directly.',
    'Held in private verification queue.', NULL,
    'https://www.thundercompute.com/', NULL, 'https://www.thundercompute.com/',
    'NEEDS_VERIFICATION', 'Kept strictly in NEEDS_VERIFICATION pending direct vendor confirmation.', false
  );

  CALL import_candidate_v2(
    'northflank-student', 'northflank', 'cloud-hosting',
    'Northflank Student Allowance',
    'Directory citation referencing doubled free-tier allocations on academic request; direct official policy unverified.',
    'free_plan', 'free_for_verified_students', 'Northflank Free Tier Upgrade',
    ARRAY['Pending direct vendor policy verification'],
    'Pending confirmation of academic email free-tier doubling process', NULL, NULL, NULL, NULL, true,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'UNKNOWN',
    'Verify published student policy directly on northflank.com.',
    ARRAY['Unconfirmed'], ARRAY[]::text[], 18,
    true, ARRAY[]::text[], false, NULL, false,
    false, false, 0.00, NULL, NULL, false, false,
    'Verify current quota limits directly.',
    'Held in private review queue.', NULL,
    'https://northflank.com/', NULL, 'https://northflank.com/',
    'NEEDS_VERIFICATION', 'Kept strictly in NEEDS_VERIFICATION pending official vendor confirmation.', false
  );

  CALL import_candidate_v2(
    'alibaba-cloud-student', 'alibaba-cloud', 'cloud-hosting',
    'Alibaba Cloud Student & Trial Credits',
    'Directory citation for trial credits; regional India eligibility and payment KYC requirements remain unverified.',
    'credits', 'free_credits', 'Alibaba Cloud Trial',
    ARRAY['Pending India regional and card KYC verification'],
    'Pending direct India eligibility and payment verification check', NULL, 'USD', NULL, NULL, false,
    ARRAY['GLOBAL'], ARRAY[]::text[], 'UNKNOWN',
    'Confirm regional availability, international KYC, and India payment card support directly.',
    ARRAY['Unconfirmed'], ARRAY[]::text[], 18,
    false, ARRAY[]::text[], false, NULL, false,
    true, true, NULL, NULL, 'USD', true, true,
    'Trial auto-converts or expires per standard cloud billing.',
    'Held in private verification queue.', NULL,
    'https://www.alibabacloud.com/', NULL, 'https://www.alibabacloud.com/',
    'NEEDS_VERIFICATION', 'Kept strictly in NEEDS_VERIFICATION pending official India verification.', false
  );

  CALL import_candidate_v2(
    'tencent-cloud-student', 'tencent-cloud', 'cloud-hosting',
    'Tencent Cloud Student / VPS Trial',
    'Directory citation for VPS trial promotions; regional student verification and India access remain unverified.',
    'extended_trial', 'limited_time_promotion', 'Tencent Cloud VPS Trial',
    ARRAY['Pending India access & student verification confirmation'],
    'Pending direct verification of India student eligibility', NULL, 'USD', NULL, NULL, false,
    ARRAY['GLOBAL'], ARRAY[]::text[], 'UNKNOWN',
    'Confirm regional student eligibility and card rules directly on tencentcloud.com.',
    ARRAY['Unconfirmed'], ARRAY[]::text[], 18,
    false, ARRAY[]::text[], false, NULL, false,
    true, true, NULL, NULL, 'USD', true, true,
    'Commercial VPS rates apply after trial period.',
    'Held in private verification queue.', NULL,
    'https://www.tencentcloud.com/', NULL, 'https://www.tencentcloud.com/',
    'NEEDS_VERIFICATION', 'Kept strictly in NEEDS_VERIFICATION pending official Tencent Cloud confirmation.', false
  );

  CALL import_candidate_v2(
    'gitpod-student', 'gitpod', 'development-tools',
    'Gitpod Cloud IDE Student Credit',
    'Directory citation for $10 credit / GitHub Pack allowance; current student offer status remains unverified.',
    'credits', 'free_credits', 'Gitpod Student Credits',
    ARRAY['Pending confirmation of active student offer on gitpod.io / GitHub Pack'],
    'Pending confirmation of live student credit terms', NULL, 'USD', NULL, NULL, false,
    ARRAY['GLOBAL', 'IN'], ARRAY[]::text[], 'UNKNOWN',
    'Verify active inclusion directly in GitHub Education Pack dashboard and gitpod.io.',
    ARRAY['Unconfirmed'], ARRAY[]::text[], 13,
    true, ARRAY[]::text[], true, 'GitHub Student Developer Pack', false,
    false, false, NULL, NULL, 'USD', false, false,
    'Verify current monthly hour limits.',
    'Held in private verification queue.', NULL,
    'https://www.gitpod.io/', NULL, 'https://www.gitpod.io/',
    'NEEDS_VERIFICATION', 'Kept strictly in NEEDS_VERIFICATION pending confirmation of live student terms.', false
  );
END $$;

-- ----------------------------------------------------------------------------
-- 4. Synchronize Normalized public.offer_countries Rows (Eligible + Excluded)
-- ----------------------------------------------------------------------------
INSERT INTO public.offer_countries (offer_id, country_code, availability_type)
SELECT
  o.id,
  c.code,
  'eligible'
FROM public.offers o
CROSS JOIN LATERAL unnest(o.country_availability) AS c(code)
WHERE c.code ~ '^(GLOBAL|[A-Z]{2})$'
ON CONFLICT (offer_id, country_code, availability_type) DO NOTHING;

INSERT INTO public.offer_countries (offer_id, country_code, availability_type)
SELECT
  o.id,
  c.code,
  'excluded'
FROM public.offers o
CROSS JOIN LATERAL unnest(o.excluded_countries) AS c(code)
WHERE c.code ~ '^(GLOBAL|[A-Z]{2})$'
ON CONFLICT (offer_id, country_code, availability_type) DO NOTHING;
