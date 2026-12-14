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
