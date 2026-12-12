-- ============================================================================
-- LabhSetu (DevSaathi Labs) — Phase 5 Candidate Offer Inventory Seed
-- Migration: 0007_labhsetu_seed_candidates.sql
--
-- IMPORTANT TRUST INVARIANTS:
--   - All imported records remain UNPUBLISHED (`is_published = false`,
--     `publication_status = 'draft'`) until an authorized administrator approves
--     each record for `ACTIVE` publication.
--   - Confirmed official provider programs verified during Phase 5 research
--     enter as `SOURCE_CHECKED` (or `EXPIRED` / `PAUSED` where discontinued).
--   - Unconfirmed, general-free-only, institution-gated, or region-restricted
--     candidates enter strictly as `DRAFT` or `NEEDS_VERIFICATION` without
--     invented benefit amounts, invented durations, or invented claim URLs.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Official Brands (Providers)
-- ----------------------------------------------------------------------------
INSERT INTO public.brands (slug, name, website_url, description)
VALUES
  ('github', 'GitHub', 'https://github.com', 'Developer platform hosting the GitHub Student Developer Pack and GitHub Copilot Student.'),
  ('google', 'Google', 'https://one.google.com', 'Provider of Google AI student plans, Colab, Kaggle, and developer campus chapters.'),
  ('perplexity', 'Perplexity AI', 'https://www.perplexity.ai', 'AI answer engine offering Education Pro student pricing via SheerID.'),
  ('cursor', 'Cursor', 'https://www.cursor.com', 'AI code editor (legacy student discount program discontinued).'),
  ('openai', 'OpenAI', 'https://openai.com', 'AI research company running regional US/Canada promos and campus student initiatives.'),
  ('anthropic', 'Anthropic', 'https://www.anthropic.com', 'AI safety and research company offering institutional Claude for Education partnerships.'),
  ('microsoft', 'Microsoft', 'https://azure.microsoft.com', 'Provider of Azure for Students, Microsoft 365 Education, and Microsoft Learn Student Ambassadors.'),
  ('digitalocean', 'DigitalOcean', 'https://www.digitalocean.com', 'Cloud infrastructure provider offering student credits via GitHub Student Developer Pack.'),
  ('heroku', 'Heroku', 'https://www.heroku.com', 'Cloud platform partnering with GitHub Education for student platform credits.'),
  ('namecheap', 'Namecheap', 'https://www.namecheap.com', 'Domain registrar offering student domain/SSL via GitHub Student Developer Pack.'),
  ('name-com', 'Name.com', 'https://www.name.com', 'Domain registrar partnering with GitHub Education.'),
  ('dot-tech', '.TECH Domains', 'https://get.tech', 'Domain registry partnering with GitHub Student Developer Pack.'),
  ('mongodb', 'MongoDB', 'https://www.mongodb.com', 'Database platform offering MongoDB Atlas student credits and certifications.'),
  ('vercel', 'Vercel', 'https://vercel.com', 'Frontend cloud platform offering a general Hobby free tier without a student-specific plan.'),
  ('netlify', 'Netlify', 'https://www.netlify.com', 'Web hosting platform offering a general free tier without a dedicated student tier.'),
  ('figma', 'Figma', 'https://www.figma.com', 'Collaborative interface design tool offering free Education Professional plans.'),
  ('canva', 'Canva', 'https://www.canva.com', 'Design suite offering Canva for Education for K-12 teachers and their students.'),
  ('autodesk', 'Autodesk', 'https://www.autodesk.com', '3D CAD and engineering software offering renewable 1-year student access.'),
  ('framer', 'Framer', 'https://www.framer.com', 'Web design and publishing platform with student plan access.'),
  ('sketch', 'Sketch', 'https://www.sketch.com', 'macOS UI design software offering 1-year academic workspaces.'),
  ('iconscout', 'IconScout', 'https://iconscout.com', 'Design asset library partnering with GitHub Education.'),
  ('icons8', 'Icons8', 'https://icons8.com', 'Design icons and assets partnering with GitHub Student Developer Pack.'),
  ('jetbrains', 'JetBrains', 'https://www.jetbrains.com', 'IDE vendor offering free academic licenses across professional IDEs.'),
  ('termius', 'Termius', 'https://termius.com', 'SSH client offering Termius Pro via GitHub Student Developer Pack.'),
  ('postman', 'Postman', 'https://www.postman.com', 'API platform running Postman Student Expert and classroom education programs.'),
  ('sentry', 'Sentry', 'https://sentry.io', 'Application monitoring platform partnering with GitHub Education.'),
  ('datadog', 'Datadog', 'https://www.datadoghq.com', 'Cloud monitoring platform offering a 2-year Pro student bundle via GitHub Pack.'),
  ('bootstrap-studio', 'Bootstrap Studio', 'https://bootstrapstudio.io', 'Desktop web design tool included in GitHub Student Developer Pack.'),
  ('polypane', 'Polypane', 'https://polypane.app', 'Responsive developer browser partnering with GitHub Student Developer Pack.'),
  ('amazon-india', 'Amazon India', 'https://www.amazon.in', 'E-commerce and Prime membership provider (Youth Offer status fluctuates).'),
  ('unidays', 'UNiDAYS', 'https://www.myunidays.com', 'Student identity verification and discount portal operating in India.'),
  ('student-beans', 'Student Beans', 'https://www.studentbeans.com', 'Digital student verification and discount marketplace.'),
  ('swiggy', 'Swiggy', 'https://www.swiggy.com', 'Indian food and quick-commerce platform operating Swiggy Student Rewards.'),
  ('zomato', 'Zomato', 'https://www.zomato.com', 'Indian food delivery platform (general coupons; no universal student portal).'),
  ('mcdonalds-india', 'McDonald''s India', 'https://www.mcdonaldsindia.com', 'Quick-service chain without a verified universal Indian student discount.'),
  ('burger-king-india', 'Burger King India', 'https://www.burgerking.in', 'Quick-service chain without a verified universal Indian student discount.'),
  ('dominos-india', 'Domino''s India', 'https://www.dominos.co.in', 'Pizza chain without a verified universal Indian student discount.'),
  ('starbucks-india', 'Starbucks India', 'https://www.starbucks.in', 'Coffee chain running occasional campus/UNiDAYS partner promotions.'),
  ('headspace', 'Headspace', 'https://www.headspace.com', 'Meditation app with student plan limited outside India.'),
  ('down-dog', 'Down Dog', 'https://www.downdogapp.com', 'Yoga and fitness app offering a global Schools academic email program.'),
  ('nike', 'Nike', 'https://www.nike.com', 'Sportswear brand offering free general Nike Training Club and regional SheerID promos.'),
  ('datacamp', 'DataCamp', 'https://www.datacamp.com', 'Data science learning platform offering Student discounts and GitHub Pack credits.'),
  ('frontend-masters', 'Frontend Masters', 'https://frontendmasters.com', 'Engineering course platform offering 6 months free via GitHub Student Pack.'),
  ('educative', 'Educative', 'https://www.educative.io', 'Interactive developer learning platform with academic discounts and GitHub Pack access.'),
  ('scrimba', 'Scrimba', 'https://scrimba.com', 'Interactive coding courses offering GitHub Pack Pro trial and student pricing.'),
  ('coursera', 'Coursera', 'https://www.coursera.org', 'Online course platform offering Coursera for Campus via institutional partnerships.'),
  ('linkedin-learning', 'LinkedIn Learning', 'https://learning.linkedin.com', 'Professional video learning library (institutional licensing; no standalone India student plan).'),
  ('mailgun', 'Mailgun', 'https://www.mailgun.com', 'Email API provider (discontinued legacy GitHub Student Pack benefit).'),
  ('sendgrid', 'Twilio SendGrid', 'https://sendgrid.com', 'Email API provider with general free tier; legacy GitHub Pack offer discontinued.'),
  ('buffer', 'Buffer', 'https://buffer.com', 'Social scheduling platform with general Free plan; no individual student discount.'),
  ('hootsuite', 'Hootsuite', 'https://www.hootsuite.com', 'Social media platform available only via professor-led Higher Education Program courses.'),
  ('typeform', 'Typeform', 'https://www.typeform.com', 'Form builder offering 40% monthly or 50% yearly student discounts.'),
  ('apple', 'Apple', 'https://www.apple.com', 'Offers Apple Music Student (with bundled Apple TV+) and Apple Education Store pricing in India.'),
  ('kanopy', 'Kanopy', 'https://www.kanopy.com', 'Academic streaming platform requiring university library institutional partnership.'),
  ('hoopla', 'Hoopla Digital', 'https://www.hoopladigital.com', 'Library streaming platform focused on North America/Australia libraries.'),
  ('nytimes', 'The New York Times', 'https://www.nytimes.com', 'Digital news subscription offering academic pricing verified by school email.'),
  ('wsj', 'The Wall Street Journal', 'https://www.wsj.com', 'Financial publication offering SheerID-verified student digital packs.'),
  ('twitch', 'Twitch', 'https://www.twitch.tv', 'Livestreaming platform without a permanent student subscription tier.'),
  ('discord', 'Discord', 'https://discord.com', 'Chat platform offering occasional UNiDAYS promotional Nitro trials rather than permanent pricing.'),
  ('notion', 'Notion', 'https://www.notion.com', 'Workspace platform offering free Notion Education Plus plans with academic email.'),
  ('miro', 'Miro', 'https://miro.com', 'Collaborative whiteboard offering free 2-year Student Education plans.'),
  ('obsidian', 'Obsidian', 'https://obsidian.md', 'Markdown note app (free core app; 40% student discount on Sync and Publish).'),
  ('remnote', 'RemNote', 'https://www.remnote.com', 'Spaced-repetition study tool offering 25% student discount on Pro.'),
  ('lucid', 'Lucidchart', 'https://www.lucidchart.com', 'Diagramming platform offering free educational tier accounts.'),
  ('whimsical', 'Whimsical', 'https://whimsical.com', 'Diagramming and docs tool offering 1-year free Education Pro access.'),
  ('mathworks', 'MathWorks (MATLAB & Simulink)', 'https://www.mathworks.com', 'Technical computing suite offering regional Student pricing and free campus licenses.'),
  ('wolfram', 'Wolfram Research', 'https://www.wolfram.com', 'Provider of Wolfram Mathematica Student Edition and Wolfram|Alpha Pro student pricing.'),
  ('overleaf', 'Overleaf', 'https://www.overleaf.com', 'Collaborative LaTeX editor offering student discount plans and India PPP pricing.'),
  ('researchgate', 'ResearchGate', 'https://www.researchgate.net', 'Free academic research network requiring institutional affiliation or publications.'),
  ('jstor', 'JSTOR', 'https://www.jstor.org', 'Digital academic archive primarily accessed via Indian institutional libraries or e-ShodhSindhu.'),
  ('ieee', 'IEEE', 'https://www.ieee.org', 'Engineering society offering discounted IEEE Student Membership and institutional IEEE Xplore access.'),
  ('tableau', 'Tableau', 'https://www.tableau.com', 'Analytics suite offering free 1-year Tableau for Students Desktop/Prep licenses.'),
  ('1password', '1Password', 'https://1password.com', 'Password manager offering 1-year free student membership via GitHub Education Pack.'),
  ('dashlane', 'Dashlane', 'https://www.dashlane.com', 'Password manager periodically bundled in GitHub Education Pack.'),
  ('proton', 'Proton', 'https://proton.me', 'Privacy suite offering Student Beans discounts restricted outside India (US/UK/FR/DE).'),
  ('samsung', 'Samsung India', 'https://www.samsung.com', 'Electronics maker operating Samsung Student Advantage in India.'),
  ('adidas', 'Adidas', 'https://www.adidas.co.in', 'Sportswear brand partnering with UNiDAYS in India for student discounts.'),
  ('hm', 'H&M', 'https://www2.hm.com', 'Retail brand without a permanent standalone verified student tier in India.'),
  ('sheerid', 'SheerID', 'https://www.sheerid.com', 'Student eligibility verification infrastructure used by official brands.'),
  ('acm', 'ACM', 'https://www.acm.org', 'Computing society offering discounted international and India student memberships.'),
  ('isic', 'ISIC India', 'https://www.isic.co.in', 'International Student Identity Card issuer operating student benefit networks in India.'),
  ('ynab', 'YNAB', 'https://www.ynab.com', 'Personal budgeting app offering 1 full year free for verified college students.'),
  ('indigo', 'IndiGo', 'https://www.goindigo.in', 'Indian airline offering domestic Student Fare discounts and extra check-in baggage.'),
  ('air-india', 'Air India', 'https://www.airindia.com', 'Airline offering Student Concessions with extra baggage and base-fare discounts.'),
  ('spicejet', 'SpiceJet', 'https://www.spicejet.com', 'Indian airline offering domestic student fares and extra baggage allowances.'),
  ('sbi', 'State Bank of India', 'https://sbi.co.in', 'Public bank offering general student savings accounts without universal merchant promo portals.'),
  ('hdfc', 'HDFC Bank', 'https://www.hdfcbank.com', 'Bank offering youth/student accounts without a standalone universal student discount directory.'),
  ('icici', 'ICICI Bank', 'https://www.icicibank.com', 'Bank offering campus accounts without a standalone universal student coupon tier.'),
  ('kotak', 'Kotak Mahindra Bank', 'https://www.kotak.com', 'Bank offering 811/youth accounts without a standalone universal student discount tier.')
ON CONFLICT (slug) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. Candidate Offers Seed Helper Function (Clean Idempotent Import)
--    All rows remain is_published = false until administrator approval!
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_checked_ts timestamptz := '2026-12-12T13:50:00Z';
  v_review_due timestamptz := '2027-01-11T13:50:00Z';

  -- Helper procedure to upsert a candidate offer cleanly
  PROCEDURE import_candidate(
    p_slug text,
    p_brand_slug text,
    p_cat_slug text,
    p_title text,
    p_short_desc text,
    p_benefit_type text,
    p_offer_type text,
    p_benefit_details text,
    p_benefit_value text,
    p_benefit_currency text,
    p_benefit_duration text,
    p_is_free boolean,
    p_countries text[],
    p_avail_status text,
    p_eligibility text,
    p_email_req boolean,
    p_doc_verif boolean,
    p_verif_provider text,
    p_inst_req boolean,
    p_pay_method_req boolean,
    p_card_req boolean,
    p_auto_renewal boolean,
    p_renewal_cond text,
    p_source_url text,
    p_claim_url text,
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
      brand_id, category_id, benefit_type, offer_type, benefit_details,
      benefit_value, benefit_currency, benefit_duration, offer_is_completely_free,
      country_availability, is_global, availability_status,
      eligibility_conditions, student_email_required, document_verification_available,
      verification_provider, institution_partnership_required,
      payment_method_required, payment_card_required, auto_renewal, renewal_conditions,
      official_source_url, official_claim_url,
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
      p_benefit_details,
      p_benefit_value,
      p_benefit_currency,
      p_benefit_duration,
      p_is_free,
      p_countries,
      ('GLOBAL' = ANY(p_countries)),
      p_avail_status,
      p_eligibility,
      p_email_req,
      p_doc_verif,
      p_verif_provider,
      p_inst_req,
      p_pay_method_req,
      p_card_req,
      p_auto_renewal,
      p_renewal_cond,
      p_source_url,
      p_claim_url,
      'Ongoing academic program; provider has not published a fixed end date.',
      p_evidence_note,
      'Phase 5 Initial Candidate Audit',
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
        CASE WHEN p_verif_provider = 'GitHub Student Developer Pack' THEN 'authorized_partner' ELSE 'official_offer_page' END,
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
  CALL import_candidate('github-copilot-student', 'github', 'ai-machine-learning', 'GitHub Copilot Student',
    'Free access to GitHub Copilot Pro features while verified in GitHub Student Developer Pack.',
    'free_plan', 'free_for_verified_students', 'Free GitHub Copilot access for verified students', 'Free Copilot Pro', NULL, 'While student status remains active', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Enrolled students aged 13+ verified via college email or enrollment document upload.', true, true, 'GitHub Student Developer Pack', false,
    false, false, false, 'Re-evaluated periodically by GitHub Education; no card required.',
    'https://github.com/settings/education/benefits', 'https://github.com/github-copilot/free_signup', 'SOURCE_CHECKED',
    'Verified available in India via GitHub Student Developer Pack. Separate activation required after pack approval.', true);

  CALL import_candidate('google-ai-student-offer', 'google', 'ai-machine-learning', 'Google AI for Students (Gemini)',
    'Promotional Google AI student plan access for eligible higher-education students aged 18+ in India.',
    'extended_trial', 'limited_time_promotion', 'Promotional Google AI Pro / Plus features & storage for eligible college students', 'Promotional student term', NULL, 'Check official offer term at claim time', false,
    ARRAY['IN', 'GLOBAL'], 'INDIA_AVAILABLE', 'Students aged 18+ with a personal Google account and eligible college student verification.', true, true, 'Google / SheerID', false,
    true, true, true, 'Check subscription renewal cost and cancellation date on Google One checkout before confirming.',
    'https://one.google.com/about/articles/google-ai-for-students/', 'https://one.google.com/about/articles/google-ai-for-students/', 'SOURCE_CHECKED',
    'Active in India per official Google AI for Students portal; requires personal Google Account (not Workspace account).', true);

  CALL import_candidate('perplexity-education-pro', 'perplexity', 'ai-machine-learning', 'Perplexity Education Pro',
    '50% discounted Education Pro subscription ($10/month) via SheerID student verification.',
    'discount', 'student_discount', 'Education Pro plan at $10/month (50% off standard $20/month rate)', '50% off ($10/mo)', 'USD', 'Ongoing monthly while verified', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'College/university students verified via SheerID using student email or college ID upload.', true, true, 'SheerID', false,
    true, true, true, 'Billed at $10/month; auto-renews unless cancelled.',
    'https://www.perplexity.ai/education', 'https://www.perplexity.ai/education', 'SOURCE_CHECKED',
    'Carrier promo (Airtel 12-month bundle) discontinued for new users; global SheerID $10/mo student discount remains active.', false);

  CALL import_candidate('cursor-student-plan', 'cursor', 'ai-machine-learning', 'Cursor Student Program',
    'Legacy Cursor Pro free student discount program discontinued and regional India eligibility restricted.',
    'free_plan', 'limited_time_promotion', 'Legacy student promo discontinued for new signups', NULL, NULL, NULL, false,
    ARRAY['US'], 'UNAVAILABLE_IN_INDIA', 'Legacy promotion closed; India excluded from automated student verification.', false, false, NULL, false,
    NULL, NULL, NULL, 'Only standard Free/Hobby tier or commercial Pro pricing currently applies.',
    'https://www.cursor.com/pricing', NULL, 'PAUSED',
    'Legacy 1-year free Cursor Pro student promo was discontinued globally after abuse and India restrictions.', false);

  CALL import_candidate('google-colab-free', 'google', 'ai-machine-learning', 'Google Colab',
    'Free browser Jupyter notebooks with basic GPU/TPU limits for everyone (legacy 1-year Colab Pro student promo closed).',
    'free_plan', 'free_general_plan', 'Standard free Colab notebooks (student-only Colab Pro promo ended)', NULL, NULL, 'Ongoing free general tier', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Available to all Google account holders without student verification; Colab Pro requires standard payment.', false, false, NULL, false,
    false, false, false, 'General free plan (not student-exclusive). Compute units / Pro billed at standard rates.',
    'https://colab.research.google.com/', 'https://colab.research.google.com/', 'NEEDS_VERIFICATION',
    'Legacy 1-year Colab Pro student promotion closed to new signups; standard free tier listed strictly as free_general_plan.', false);

  CALL import_candidate('kaggle-notebooks', 'google', 'ai-machine-learning', 'Kaggle Notebooks & GPU Quota',
    'General free Jupyter environment with ~30h/week GPU quota, datasets, and ML micro-courses.',
    'free_plan', 'free_general_plan', 'Free weekly GPU/TPU quota and ML competitions (open to everyone)', NULL, NULL, 'Ongoing free general tier', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Open free platform; phone verification required for GPU quotas, not academic credentials.', false, false, NULL, false,
    false, false, false, 'No payment required. Free general platform (not student-exclusive).',
    'https://www.kaggle.com/', 'https://www.kaggle.com/', 'SOURCE_CHECKED',
    'Confirmed free general resource widely used by Indian ML students.', false);

  CALL import_candidate('openai-codex-student', 'openai', 'ai-machine-learning', 'OpenAI Student / Codex Credits',
    'OpenAI consumer student promos target US/Canada via SheerID; India relies on selective Campus Leads / hackathons.',
    'credits', 'limited_time_promotion', 'Regional US/CA promos only; no universal individual student discount in India', NULL, NULL, NULL, false,
    ARRAY['US', 'CA'], 'UNAVAILABLE_IN_INDIA', 'Direct SheerID ChatGPT/Codex student promotions target US/Canada; India students may apply for OpenAI Student Collective.', true, true, 'SheerID', false,
    NULL, NULL, NULL, 'Do not advertise US credits as available in India.',
    'https://openai.com', NULL, 'NEEDS_VERIFICATION',
    'Verified no nationwide individual student discount active in India; regional US/CA only.', false);

  CALL import_candidate('anthropic-claude-education', 'anthropic', 'ai-machine-learning', 'Claude for Education',
    'Campus-wide institutional AI deployment (no individual student Pro discount; India students may apply as Campus Ambassadors).',
    'other', 'institution_dependent_access', 'Campus-wide license via partnering universities; individual free tier open to all', NULL, NULL, NULL, false,
    ARRAY['GLOBAL', 'IN'], 'INSTITUTION_ONLY', 'Full Claude for Education requires direct university partnership; individual Claude Pro has no student discount.', false, false, NULL, true,
    false, false, false, 'Institutional deployment only; individual Pro requires standard payment.',
    'https://www.anthropic.com/education', 'https://claude.com', 'SOURCE_CHECKED',
    'Verified Anthropic has no individual student discount; listed accurately as institution_dependent_access.', false);

  -- 2. CLOUD & HOSTING
  CALL import_candidate('microsoft-azure-students', 'microsoft', 'cloud-hosting', 'Microsoft Azure for Students',
    '$100 Azure cloud credit valid for 12 months plus selected free services with no credit card required at signup.',
    'credits', 'free_credits', '$100 Azure credit (valid 12 months; credit usage only, not cash)', '100', 'USD', '12 months (renewable yearly while student)', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Full-time students aged 18+ at accredited colleges/universities; academic email or verification needed.', true, true, 'Microsoft Academic Verification', false,
    false, false, false, 'No credit card required initially. Upgrading to Pay-As-You-Go converts to standard billing.',
    'https://azure.microsoft.com/en-us/free/students/', 'https://azure.microsoft.com/en-us/free/students/', 'SOURCE_CHECKED',
    'Confirmed active in India; clearly labeled free_credits (not cash).', true);

  CALL import_candidate('digitalocean-student-pack', 'digitalocean', 'cloud-hosting', 'DigitalOcean (GitHub Student Pack)',
    '$200 cloud infrastructure credit for 1 year for new accounts redeemed through GitHub Student Developer Pack.',
    'credits', 'free_credits', '$200 platform credit for new DigitalOcean student accounts (1-year validity)', '200', 'USD', '1 year from redemption', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Developer Pack members (new DigitalOcean billing accounts only).', true, true, 'GitHub Student Developer Pack', false,
    true, true, true, 'Valid payment card or PayPal often required to activate account; charges apply after $200 credit expires.',
    'https://education.github.com/pack', 'https://www.digitalocean.com/github-students', 'SOURCE_CHECKED',
    'Official GitHub Pack credit; must warn users card/PayPal billing check may apply.', false);

  CALL import_candidate('heroku-student-pack', 'heroku', 'cloud-hosting', 'Heroku for GitHub Students',
    '$13/month in Heroku platform credits for 24 months ($312 total credit) via GitHub Student Developer Pack.',
    'credits', 'free_credits', '$13/month platform credit for 24 months on Eco/Basic dynos & Postgres', '312 ($13/mo)', 'USD', '24 months', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Developer Pack holders (aged 18+ or guardian billing check).', true, true, 'GitHub Student Developer Pack', false,
    true, true, true, 'Credit card verification required by Heroku to verify identity and cover overages.',
    'https://www.heroku.com/github-students/signup', 'https://www.heroku.com/github-students/signup', 'SOURCE_CHECKED',
    'Official Heroku GitHub Students page confirmed active ($13/mo x 24 months).', false);

  CALL import_candidate('namecheap-github-me-domain', 'namecheap', 'cloud-hosting', 'Namecheap Student Bundle (GitHub Pack)',
    '1-year free .me domain registration and 1-year PositiveSSL certificate via GitHub Student Developer Pack.',
    'free_plan', 'free_for_verified_students', 'Free .me domain for 1 year + SSL certificate via GitHub Education', '1 year .me domain', NULL, '1 year (standard renewal in Year 2)', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Active GitHub Student Developer Pack member.', true, true, 'GitHub Student Developer Pack', false,
    false, false, true, 'Auto-renews at standard Namecheap pricing after Year 1 unless disabled.',
    'https://nc.me', 'https://nc.me', 'SOURCE_CHECKED',
    'Verified official nc.me Namecheap Education portal.', false);

  CALL import_candidate('name-com-student', 'name-com', 'cloud-hosting', 'Name.com Student Domain Offer',
    'Free domain registration first year on select TLDs via GitHub Student Developer Pack.',
    'free_plan', 'free_for_verified_students', 'Free 1-year domain on select extensions via GitHub Pack', '1 year domain', NULL, '1 year', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Developer Pack member.', true, true, 'GitHub Student Developer Pack', false,
    false, false, true, 'Standard annual renewal rate applies after first year unless cancelled.',
    'https://www.name.com/partner/github-students', 'https://www.name.com/partner/github-students', 'SOURCE_CHECKED',
    'Official Name.com GitHub Students partner page verified.', false);

  CALL import_candidate('dot-tech-student-domain', 'dot-tech', 'cloud-hosting', '.TECH Domain Student Offer',
    'Free 1-year .TECH standard domain via GitHub Student Developer Pack.',
    'free_plan', 'free_for_verified_students', '1 year free .TECH domain registration via GitHub Education', '1 year .TECH domain', NULL, '1 year', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Developer Pack member.', true, true, 'GitHub Student Developer Pack', false,
    false, false, true, 'Renews at standard .TECH domain pricing after 1 year.',
    'https://get.tech/github-student-developer-pack', 'https://get.tech/github-student-developer-pack', 'SOURCE_CHECKED',
    'Verified via official get.tech GitHub Student Pack offer.', false);

  CALL import_candidate('mongodb-atlas-students', 'mongodb', 'cloud-hosting', 'MongoDB for Students',
    '$50 Atlas platform credit plus free MongoDB University certification exam voucher via GitHub Student Pack.',
    'credits', 'free_credits', '$50 MongoDB Atlas credit + certification voucher', '50', 'USD', '12 months credit validity', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Developer Pack member.', true, true, 'GitHub Student Developer Pack', false,
    false, false, false, 'Credit benefit only; free M0 shared cluster remains free for general users.',
    'https://www.mongodb.com/students', 'https://www.mongodb.com/students', 'SOURCE_CHECKED',
    'Verified official MongoDB Students portal.', false);

  CALL import_candidate('vercel-hobby-free', 'vercel', 'cloud-hosting', 'Vercel Hobby Tier',
    'General non-commercial Hobby free plan (no dedicated student-only paid discount offered by Vercel).',
    'free_plan', 'free_general_plan', 'Free Hobby hosting plan for personal student projects (general free tier)', NULL, NULL, 'Ongoing general free tier', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Available to all individual developers for non-commercial use; no student status required.', false, false, NULL, false,
    false, false, false, 'Not a student-exclusive discount; Pro plans charge standard per-seat pricing.',
    'https://vercel.com/pricing', 'https://vercel.com/pricing', 'SOURCE_CHECKED',
    'Confirmed Vercel has no dedicated student plan; listed transparently as free_general_plan.', false);

  CALL import_candidate('netlify-starter-free', 'netlify', 'cloud-hosting', 'Netlify Free Tier',
    'General Starter free plan for static/web projects (no separate student-specific discount program).',
    'free_plan', 'free_general_plan', 'Free web deployment tier (general plan open to everyone)', NULL, NULL, 'Ongoing general free tier', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Open to all individual users; no academic verification required.', false, false, NULL, false,
    false, false, false, 'Not student-exclusive; overages or team tiers bill at standard pricing.',
    'https://www.netlify.com/pricing/', 'https://www.netlify.com/pricing/', 'SOURCE_CHECKED',
    'Confirmed Netlify has no standalone student plan; listed as free_general_plan.', false);

  -- 3. DESIGN & CREATIVE
  CALL import_candidate('figma-education-plan', 'figma', 'design-creative', 'Figma for Education',
    'Free Figma Professional Plan (unlimited files, libraries, FigJam) for verified higher-ed students via SheerID.',
    'free_plan', 'free_for_verified_students', 'Free Figma Professional & FigJam access', 'Free Professional Plan', NULL, '1 year (renewable while enrolled)', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Accredited higher-ed students (or verified bootcamps for 6 months) via SheerID email or ID/fee receipt upload.', true, true, 'SheerID', false,
    false, false, false, 'No payment card required; expires if student status is not re-verified annually.',
    'https://www.figma.com/education/', 'https://www.figma.com/education/', 'SOURCE_CHECKED',
    'Verified active in India via SheerID including document/receipt upload fallback.', true);

  CALL import_candidate('canva-for-education', 'canva', 'design-creative', 'Canva for Education',
    'Free Canva Pro-equivalent features exclusively for verified K-12 teachers and classrooms invited by their school.',
    'free_plan', 'institution_dependent_access', 'Free Canva classroom access for K-12 students via verified teacher/school', 'Free Education Suite', NULL, 'While enrolled in participating K-12 school', true,
    ARRAY['GLOBAL', 'IN'], 'INSTITUTION_ONLY', 'Strictly limited to K-12 teachers and their invited classes (higher-ed college students do not qualify directly).', true, true, 'Canva School Verification', true,
    false, false, false, 'Not directly claimable by individual university/college students without K-12 teacher/campus setup.',
    'https://www.canva.com/education/', 'https://www.canva.com/education/', 'SOURCE_CHECKED',
    'Verified eligibility distinction: K-12 teacher/school gated; college students should not be misled.', false);

  CALL import_candidate('autodesk-education', 'autodesk', 'design-creative', 'Autodesk Education Access',
    'Free 1-year renewable student licenses for AutoCAD, Fusion, Revit, Maya, and 3ds Max.',
    'license', 'free_for_verified_students', 'Free 1-year educational software licenses across Autodesk suite', 'Free Education License', NULL, '1 year (renewable annually)', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Enrolled students/faculty at accredited institutions with official ID, transcript, or enrollment proof.', true, true, 'Autodesk SheerID', false,
    false, false, false, 'No payment required; educational watermark/terms prohibit commercial use.',
    'https://www.autodesk.com/education/edu-software/overview', 'https://www.autodesk.com/education/edu-software/overview', 'SOURCE_CHECKED',
    'Confirmed active globally and across Indian engineering colleges.', true);

  CALL import_candidate('framer-student-plan', 'framer', 'design-creative', 'Framer for Students',
    'Free 1-year Framer Education access to build and publish student portfolio websites.',
    'free_plan', 'free_for_verified_students', 'Free Framer student plan for portfolio sites (1 year)', '1 year student plan', NULL, '1 year (re-applicable)', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Valid student email and uploaded student ID proof reviewed via Framer Education form.', true, true, 'Framer Education Review', false,
    false, false, true, 'Check site publishing/custom domain renewal terms after 1 year.',
    'https://www.framer.com/students/', 'https://www.framer.com/students/', 'SOURCE_CHECKED',
    'Official Framer student portal verified.', false);

  CALL import_candidate('sketch-education', 'sketch', 'design-creative', 'Sketch for Education',
    'Free 1-year Sketch workspace with 1 Editor seat (macOS app) and 50 GB storage for academic students.',
    'license', 'free_for_verified_students', 'Free 1-year macOS Editor seat + workspace', '1 year free seat', NULL, '1 year (renewable)', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Accredited students submitting enrollment proof/tuition receipt; requires macOS.', true, true, 'Sketch Academic Review', false,
    false, false, false, 'No card required; requires Mac computer running supported macOS.',
    'https://www.sketch.com/store/education/', 'https://www.sketch.com/store/education/', 'SOURCE_CHECKED',
    'Verified official Sketch education page.', false);

  CALL import_candidate('iconscout-github-students', 'iconscout', 'design-creative', 'IconScout (GitHub Student Pack)',
    '1-year student subscription providing monthly premium icon/illustration quota via GitHub Education Pack.',
    'free_plan', 'free_for_verified_students', '1-year IconScout student quota via GitHub Pack', '1 year quota', NULL, '1 year', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Developer Pack member.', true, true, 'GitHub Student Developer Pack', false,
    false, false, false, 'Download quota caps apply monthly.',
    'https://iconscout.com/github-students', 'https://iconscout.com/github-students', 'SOURCE_CHECKED',
    'Official IconScout GitHub Student offer verified.', false);

  CALL import_candidate('icons8-student-pack', 'icons8', 'design-creative', 'Icons8 (GitHub Student Pack)',
    'Partner student plan access to Icons8 graphics via GitHub Student Developer Pack.',
    'free_plan', 'free_for_verified_students', 'Promotional access to Icons8 assets via GitHub Student Pack', NULL, NULL, 'Pack partner term', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Developer Pack member.', true, true, 'GitHub Student Developer Pack', false,
    false, false, false, 'Verify exact current quota inside GitHub Pack dashboard.',
    'https://icons8.com/', 'https://education.github.com/pack', 'NEEDS_VERIFICATION',
    'Active GitHub Pack partner; requires admin confirmation of exact current duration/quota on live pack listing.', false);

  -- 4. DEVELOPMENT TOOLS
  CALL import_candidate('jetbrains-student-pack', 'jetbrains', 'development-tools', 'JetBrains Student Pack',
    'Free annual educational licenses for all JetBrains IDEs (IntelliJ Ultimate, PyCharm Pro, WebStorm, CLion, etc.).',
    'license', 'free_for_verified_students', 'All JetBrains professional IDEs free for non-commercial student learning', 'All-Products Academic Pack', NULL, '1 year (renewable while student)', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Full-time college/university students via institutional email, ISIC card, official document, or GitHub Pack link.', true, true, 'JetBrains / GitHub Pack / ISIC', false,
    false, false, false, 'Non-commercial academic use only; requires annual student status renewal.',
    'https://www.jetbrains.com/community/education/#students', 'https://www.jetbrains.com/shop/eform/students', 'SOURCE_CHECKED',
    'Confirmed active in India; official claim form verified.', true);

  CALL import_candidate('termius-student-pack', 'termius', 'development-tools', 'Termius Pro (GitHub Student Pack)',
    'Free Termius Pro SSH/SFTP client and encrypted sync while enrolled in GitHub Student Developer Pack.',
    'free_plan', 'free_for_verified_students', 'Free Termius Pro subscription while verified student', 'Pro Plan', NULL, 'While student pack remains active', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Active GitHub Student Developer Pack member.', true, true, 'GitHub Student Developer Pack', false,
    false, false, false, 'Reverts to free Starter tier once student eligibility ends.',
    'https://education.github.com/pack', 'https://education.github.com/pack', 'SOURCE_CHECKED',
    'Verified included benefit in GitHub Student Developer Pack.', false);

  CALL import_candidate('postman-student-programs', 'postman', 'development-tools', 'Postman Student Expert & Education',
    'Free Postman Student Expert certification training and educator/classroom collaboration features.',
    'free_plan', 'student_membership', 'Postman Student Expert program & classroom plans', NULL, NULL, 'Ongoing program', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Students & educators globally; classroom plan requires educator setup.', true, false, 'Postman Student Programs', false,
    false, false, false, 'Free general Postman tier also open to all.',
    'https://www.postman.com/student-program/', 'https://www.postman.com/student-program/', 'SOURCE_CHECKED',
    'Confirmed active in India.', false);

  CALL import_candidate('sentry-student-pack', 'sentry', 'development-tools', 'Sentry for Students (GitHub Pack)',
    'Free Sentry error monitoring student plan bundled in GitHub Student Developer Pack.',
    'free_plan', 'free_for_verified_students', 'Expanded Sentry event & project quotas for verified students', 'Education Quota', NULL, 'While verified in GitHub Pack', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Developer Pack account.', true, true, 'GitHub Student Developer Pack', false,
    false, false, false, 'Monthly event caps apply per official Sentry Pack listing.',
    'https://sentry.io/for/education/', 'https://sentry.io/for/education/', 'SOURCE_CHECKED',
    'Verified official Sentry Education portal.', false);

  CALL import_candidate('datadog-student-pack', 'datadog', 'development-tools', 'Datadog Pro (GitHub Student Pack)',
    'Datadog Pro account free for 2 years covering up to 10 servers via GitHub Student Developer Pack.',
    'free_plan', 'free_for_verified_students', '2-year Datadog Pro license for up to 10 hosts', '2 years Pro (10 servers)', NULL, '2 years', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Developer Pack account.', true, true, 'GitHub Student Developer Pack', false,
    false, false, true, 'Usage beyond 10 hosts or post-2-year retention incurs standard Datadog fees.',
    'https://education.github.com/pack', 'https://education.github.com/pack', 'SOURCE_CHECKED',
    'Confirmed in GitHub Education Pack documentation.', false);

  CALL import_candidate('bootstrap-studio-student', 'bootstrap-studio', 'development-tools', 'Bootstrap Studio Student License',
    'Free Bootstrap Studio desktop web-builder license via GitHub Student Developer Pack.',
    'license', 'free_for_verified_students', 'Free desktop license while enrolled as verified student', 'Free Standard License', NULL, 'Annual student renewal', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Developer Pack member.', true, true, 'GitHub Student Developer Pack', false,
    false, false, false, 'License must be renewed annually via GitHub link.',
    'https://bootstrapstudio.io/students', 'https://education.github.com/pack', 'SOURCE_CHECKED',
    'Verified active in GitHub Student Pack.', false);

  CALL import_candidate('polypane-student-pack', 'polypane', 'development-tools', 'Polypane (GitHub Student Pack)',
    'Free 1-year Polypane responsive browser license via GitHub Student Developer Pack.',
    'license', 'free_for_verified_students', '1-year Polypane Solo license via GitHub Education', '1 year Solo license', NULL, '1 year', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Developer Pack account.', true, true, 'GitHub Student Developer Pack', false,
    false, false, false, 'Standard renewal required after initial student year.',
    'https://polypane.app/', 'https://education.github.com/pack', 'NEEDS_VERIFICATION',
    'Included in GitHub Pack partner rotations; verify live availability inside GitHub Education portal.', false);

  -- 5. FOOD & DINING
  CALL import_candidate('swiggy-student-rewards', 'swiggy', 'food-dining', 'Swiggy Student Rewards',
    'Campus student discounts, discounted Swiggy One Lite trials, and Instamart coupons inside the Swiggy app.',
    'discount', 'student_discount', 'Student food & grocery discounts plus discounted Swiggy One Lite access', 'Campus Rewards', 'INR', 'While enrolled at eligible campus', false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'Students at participating Indian colleges verifying via official college email or valid Student ID card inside the Swiggy app.', true, true, 'Swiggy In-App Student Verification', false,
    false, false, false, 'Food orders & optional Swiggy One Lite still charge item/membership fees.',
    'https://www.swiggy.com/', 'https://www.swiggy.com/', 'SOURCE_CHECKED',
    'Verified active Indian campus student program in Swiggy.', true);

  CALL import_candidate('amazon-prime-youth-india', 'amazon-india', 'food-dining', 'Amazon Prime Youth Offer (India)',
    'Amazon India Youth Cashback (18-24) historically offered 50% cashback on Prime, subject to periodic pauses.',
    'discount', 'seasonal_offer', 'Historical 50% youth cashback program (subject to current Amazon India availability)', NULL, 'INR', NULL, false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'Previously Indian users aged 18-24 verifying age ID via Amazon App.', false, true, 'Amazon KYC', false,
    true, false, true, 'Availability fluctuates; confirm live Youth Offer banner inside Amazon India Prime page before paying.',
    'https://www.amazon.in/amazonprime', NULL, 'NEEDS_VERIFICATION',
    'Promotional terms revised/paused periodically; kept NEEDS_VERIFICATION so students are not misled.', false);

  CALL import_candidate('mcdonalds-india-student', 'mcdonalds-india', 'food-dining', 'McDonald''s India Value Offers',
    'No permanent nationwide verified student-only discount confirmed in India; general app meal deals apply.',
    'other', 'limited_time_promotion', 'No official national student-ID discount verified', NULL, 'INR', NULL, false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'General consumer app promotions rather than student-verified eligibility.', false, false, NULL, false,
    true, false, false, 'Paid food purchases; no verified universal student discount.',
    'https://www.mcdonaldsindia.com/', NULL, 'DRAFT',
    'Audit found no universal permanent Indian student offer page.', false);

  CALL import_candidate('burger-king-india-student', 'burger-king-india', 'food-dining', 'Burger King India Offers',
    'No official national student-only discount page verified in India.',
    'other', 'limited_time_promotion', 'No verified standalone student discount', NULL, 'INR', NULL, false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'General consumer offers only.', false, false, NULL, false,
    true, false, false, 'Paid purchases.',
    'https://www.burgerking.in/', NULL, 'DRAFT',
    'No official India student offer confirmed.', false);

  CALL import_candidate('dominos-india-student', 'dominos-india', 'food-dining', 'Domino''s India App Offers',
    'No official national student-ID discount program confirmed in India.',
    'other', 'limited_time_promotion', 'No verified national student-exclusive offer', NULL, 'INR', NULL, false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'General app promos only.', false, false, NULL, false,
    true, false, false, 'Paid purchases.',
    'https://www.dominos.co.in/', NULL, 'DRAFT',
    'No verified standalone Indian student offer.', false);

  CALL import_candidate('starbucks-india-student', 'starbucks-india', 'food-dining', 'Starbucks India Student / UNiDAYS Promotions',
    'Periodic campus or UNiDAYS beverage promotions; check active listings inside UNiDAYS India.',
    'discount', 'seasonal_offer', 'Seasonal student beverage promos via partner channels', NULL, 'INR', NULL, false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'Valid student verification on participating partner campaigns.', false, true, 'UNiDAYS', false,
    true, false, false, 'Limited to participating outlets and promo windows.',
    'https://www.starbucks.in/', NULL, 'NEEDS_VERIFICATION',
    'No permanent always-on national discount confirmed; seasonal only.', false);

  CALL import_candidate('zomato-india-offers', 'zomato', 'food-dining', 'Zomato India General Offers',
    'No permanent student-verification portal confirmed; uses general coupon/bank promos and Zomato Gold.',
    'other', 'limited_time_promotion', 'General consumer promos; no student-exclusive portal', NULL, 'INR', NULL, false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'Open to all consumers.', false, false, NULL, false,
    true, false, false, 'Paid orders.',
    'https://www.zomato.com/', NULL, 'DRAFT',
    'Verified Zomato lacks a dedicated universal student discount portal.', false);

  -- 6. HEALTH & WELLNESS
  CALL import_candidate('down-dog-schools', 'down-dog', 'health-wellness', 'Down Dog for Schools & Students',
    'Free or subsidized Down Dog Yoga, HIIT, Meditation, and Barre access for verified students.',
    'free_plan', 'free_for_verified_students', 'Free access to Down Dog suite via academic institution email', 'Free Student Access', NULL, 'Academic term / school verification', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Students with recognized academic institutional email domains.', true, false, 'Academic Email Verification', false,
    false, false, false, 'Requires academic email validation.',
    'https://www.downdogapp.com/schools', 'https://www.downdogapp.com/schools', 'SOURCE_CHECKED',
    'Official Down Dog Schools portal verified.', false);

  CALL import_candidate('headspace-student-plan', 'headspace', 'health-wellness', 'Headspace Student Plan',
    'Discounted student subscription available in US/UK/EU/AU/CA — not publicly available for India.',
    'discount', 'student_discount', 'Regional student plan restricted outside India', NULL, 'USD', NULL, false,
    ARRAY['US', 'GB', 'AU', 'CA', 'DE'], 'UNAVAILABLE_IN_INDIA', 'Post-secondary students aged 18+ strictly in eligible Western countries.', true, true, 'SheerID', false,
    true, true, true, 'Not offered publicly to Indian universities.',
    'https://www.headspace.com/studentplan', NULL, 'NEEDS_VERIFICATION',
    'Confirmed India is excluded from public Headspace Student Plan coverage.', false);

  CALL import_candidate('nike-training-club-free', 'nike', 'health-wellness', 'Nike Training Club (Free Tier)',
    'Workout library available free to all registered Nike members (not a student-exclusive plan).',
    'free_plan', 'free_general_plan', 'Free workouts for any Nike Membership account', NULL, NULL, 'Ongoing general free tier', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Open to all users; no student ID needed.', false, false, NULL, false,
    false, false, false, 'General free app, listed strictly as free_general_plan.',
    'https://www.nike.com/ntc-app', 'https://www.nike.com/ntc-app', 'SOURCE_CHECKED',
    'Verified free general app.', false);

  -- 7. LEARNING & EDUCATION
  CALL import_candidate('datacamp-student-plan', 'datacamp', 'learning-education', 'DataCamp Student Plan & GitHub Pack',
    '3 months free DataCamp Premium via GitHub Student Pack, or >50% ongoing Student Discount.',
    'discount', 'student_discount', '3 months free via GitHub Pack + discounted Student Premium pricing', '3 mo free / >50% off', 'USD', '3 months / ongoing student', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Pack or valid college email on DataCamp student checkout.', true, true, 'GitHub Pack / Academic Email', false,
    true, true, true, 'Paid Student Premium auto-renews unless cancelled; verify INR/USD checkout pricing.',
    'https://www.datacamp.com/pricing/student', 'https://www.datacamp.com/github-students', 'SOURCE_CHECKED',
    'Verified official DataCamp student offers available in India.', true);

  CALL import_candidate('frontend-masters-student', 'frontend-masters', 'learning-education', 'Frontend Masters (GitHub Student Pack)',
    '6 months free full access to Frontend Masters courses and workshops via GitHub Student Developer Pack.',
    'extended_trial', 'free_for_verified_students', '6 months full pro access via GitHub Student Pack', '6 months free', NULL, '6 months', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Developer Pack account.', true, true, 'GitHub Student Developer Pack', false,
    false, false, false, 'Access expires after 6 months unless renewed on paid plan.',
    'https://frontendmasters.com/guides/front-end-handbook/2019/#github-student-pack', 'https://education.github.com/pack', 'SOURCE_CHECKED',
    'Verified 6-month GitHub Pack benefit active in India.', false);

  CALL import_candidate('educative-student-offers', 'educative', 'learning-education', 'Educative Student Discount & GitHub Pack',
    'Free access to 70+ curated courses via GitHub Student Pack plus recurring student discount on full plans.',
    'discount', 'student_discount', '6 months curated courses via GitHub Pack + 30% student subscription savings', '30% off / curated free courses', 'USD', '6 months / ongoing', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Pack or recognized academic email address.', true, true, 'GitHub Pack / Academic Email', false,
    true, false, true, 'Full paid subscription auto-renews unless cancelled.',
    'https://www.educative.io/github-students', 'https://www.educative.io/github-students', 'SOURCE_CHECKED',
    'Verified official Educative GitHub Students page.', false);

  CALL import_candidate('scrimba-student-pack', 'scrimba', 'learning-education', 'Scrimba Pro (GitHub Student Pack)',
    '1 month free Scrimba Pro access via GitHub Student Developer Pack.',
    'extended_trial', 'free_for_verified_students', '1 month free Scrimba Pro via GitHub Pack', '1 month Pro', NULL, '1 month', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Developer Pack member.', true, true, 'GitHub Student Developer Pack', false,
    false, false, false, 'Converts back to free tier unless subscribed.',
    'https://scrimba.com/', 'https://education.github.com/pack', 'SOURCE_CHECKED',
    'Verified 1-month Pro perk via GitHub Student Pack.', false);

  CALL import_candidate('coursera-for-campus', 'coursera', 'learning-education', 'Coursera for Campus',
    'Free selected courses/guided projects strictly when your Indian university holds an institutional Coursera partnership (e.g. AICTE tie-ups).',
    'free_plan', 'institution_dependent_access', 'Campus-sponsored free catalog access through partnering universities', 'Campus License', NULL, 'While campus license active', true,
    ARRAY['GLOBAL', 'IN'], 'INSTITUTION_ONLY', 'Enrolled students at universities enrolled in Coursera for Campus; individual students without campus access can apply for standard Financial Aid.', true, false, 'University SSO / Email', true,
    false, false, false, 'Requires university institutional subscription.',
    'https://www.coursera.org/campus', 'https://www.coursera.org/campus', 'SOURCE_CHECKED',
    'Accurately classified as institution_dependent_access.', false);

  CALL import_candidate('linkedin-learning-campus', 'linkedin-learning', 'learning-education', 'LinkedIn Learning Access',
    'No standalone individual student discount in India; campus access depends on university license or general 1-month trial.',
    'other', 'institution_dependent_access', 'University enterprise library access or general 1-month paid trial', NULL, NULL, NULL, false,
    ARRAY['GLOBAL', 'IN'], 'INSTITUTION_ONLY', 'Individual students do not receive an independent LinkedIn Learning student discount in India.', false, false, NULL, true,
    true, true, true, 'General 1-month trial requires payment card and auto-renews at retail rate unless cancelled.',
    'https://learning.linkedin.com/', NULL, 'NEEDS_VERIFICATION',
    'Verified no standalone India student discount exists.', false);

  -- 8. MARKETING & GROWTH
  CALL import_candidate('typeform-student-discount', 'typeform', 'marketing-growth', 'Typeform Education / Student Discount',
    '40% discount on monthly plans (for 12 months) or 50% discount on yearly plans for verified students.',
    'discount', 'student_discount', '40% off monthly (12 months) or 50% off annual plan for students', '40%-50% off', 'USD', '12 months', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Enrolled students verified via Typeform support / academic credentials prior to billing.', true, true, 'Typeform Support Verification', false,
    true, true, true, 'Must apply discount before checkout; renews at standard rate after 12 months.',
    'https://www.typeform.com/help/a/apply-for-a-student-or-educator-discount-360029572551/', 'https://www.typeform.com/pricing/', 'SOURCE_CHECKED',
    'Verified official Typeform student discount documentation.', false);

  CALL import_candidate('mailgun-student-legacy', 'mailgun', 'marketing-growth', 'Mailgun Legacy Student Offer',
    'Discontinued GitHub Student Pack benefit; only standard Free sandbox tier (100 emails/day) remains open.',
    'free_plan', 'free_general_plan', 'Legacy student pack tier discontinued; general free tier capped at 100/day', NULL, NULL, NULL, true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'GitHub Student benefit terminated by Mailgun.', false, false, NULL, false,
    false, false, false, 'Do not list as student-exclusive benefit.',
    'https://www.mailgun.com/pricing/', NULL, 'EXPIRED',
    'Confirmed discontinued in GitHub Education Pack.', false);

  CALL import_candidate('sendgrid-student-legacy', 'sendgrid', 'marketing-growth', 'Twilio SendGrid Student Offer',
    'Legacy GitHub Student Pack tier phased out; only standard public Free tier applies.',
    'free_plan', 'free_general_plan', 'Legacy student tier discontinued; standard public free plan available', NULL, NULL, NULL, true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'No active dedicated student application program.', false, false, NULL, false,
    false, false, false, 'Public tier limits apply.',
    'https://sendgrid.com/en-us/pricing', NULL, 'EXPIRED',
    'Legacy GitHub Pack offer discontinued.', false);

  CALL import_candidate('buffer-free-tier', 'buffer', 'marketing-growth', 'Buffer Free Tier',
    'No individual student discount offered; free 3-channel general plan available to everyone.',
    'free_plan', 'free_general_plan', 'General Free plan (up to 3 social channels); no student tier', NULL, NULL, 'Ongoing free general tier', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Open to everyone; no academic eligibility required.', false, false, NULL, false,
    false, false, false, 'Paid upgrades bill standard rates.',
    'https://buffer.com/pricing', NULL, 'SOURCE_CHECKED',
    'Confirmed Buffer has no individual student discount.', false);

  CALL import_candidate('hootsuite-higher-ed', 'hootsuite', 'marketing-growth', 'Hootsuite Higher Education Program',
    'Classroom access exclusively when an enrolled professor registers an approved course.',
    'other', 'institution_dependent_access', 'Professor-provisioned course training coupon', NULL, NULL, 'Duration of registered academic course', true,
    ARRAY['GLOBAL', 'IN'], 'INSTITUTION_ONLY', 'Available only through participating university courses enrolled by faculty.', false, false, 'Professor Course Code', true,
    false, false, false, 'No individual self-serve student signup.',
    'https://education.hootsuite.com/', NULL, 'NEEDS_VERIFICATION',
    'Institution/course gated only.', false);

  -- 9. MEDIA & ENTERTAINMENT
  CALL import_candidate('apple-music-tv-student-india', 'apple', 'media-entertainment', 'Apple Music Student Plan + Apple TV+ (India)',
    'Special ₹69/month student pricing in India (plus 1-month trial) with Apple TV+ included while verified via UNiDAYS.',
    'discount', 'special_student_pricing', 'Apple Music at ₹69/month with bundled Apple TV+ access included', '69/mo (+ Apple TV+)', 'INR', 'Up to 48 months (UNiDAYS re-verification)', false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'Degree-granting university/college students in India verified via UNiDAYS.', true, true, 'UNiDAYS', false,
    true, true, true, '₹69/month after 1-month trial; auto-renews monthly and reverts to standard individual pricing if student status lapses.',
    'https://www.apple.com/in/apple-music/', 'https://support.apple.com/en-in/106008', 'SOURCE_CHECKED',
    'Verified official Indian pricing (₹69/month) and free Apple TV+ student bundle.', true);

  CALL import_candidate('kanopy-library-access', 'kanopy', 'media-entertainment', 'Kanopy Academic Streaming',
    'Free educational/documentary streaming strictly for students whose university library subscribes to Kanopy.',
    'free_plan', 'institution_dependent_access', 'Library-funded academic film streaming', NULL, NULL, 'While institutional subscription active', true,
    ARRAY['GLOBAL', 'IN'], 'INSTITUTION_ONLY', 'Requires active institutional university library card or university SSO login.', true, false, 'University Library SSO', true,
    false, false, false, 'Not individually purchasable.',
    'https://www.kanopy.com/', 'https://www.kanopy.com/', 'SOURCE_CHECKED',
    'Institution library gated.', false);

  CALL import_candidate('hoopla-digital-libraries', 'hoopla', 'media-entertainment', 'Hoopla Digital',
    'Public library streaming available primarily in North America and Australia; not natively supported in India.',
    'free_plan', 'institution_dependent_access', 'Library streaming focused on US/CA/AU libraries', NULL, NULL, NULL, true,
    ARRAY['US', 'CA', 'AU'], 'UNAVAILABLE_IN_INDIA', 'Requires participating public library card in supported countries.', false, false, 'Library Card', true,
    false, false, false, 'Unavailable for typical Indian universities.',
    'https://www.hoopladigital.com/', NULL, 'NEEDS_VERIFICATION',
    'Verified geographic unavailability in India.', false);

  CALL import_candidate('nyt-student-subscription', 'nytimes', 'media-entertainment', 'The New York Times Education Rate',
    'Academic digital access pricing verified with an eligible college email or Student Beans.',
    'discount', 'special_student_pricing', 'Student academic digital subscription rate', NULL, 'USD', NULL, false,
    ARRAY['GLOBAL', 'IN'], 'REGIONAL', 'Academic email or Student Beans verification; international USD billing rates vary by region.', true, true, 'Student Beans / Academic Email', false,
    true, true, true, 'Auto-renews at academic/standard digital pricing unless cancelled.',
    'https://www.nytimes.com/subscription/education', 'https://www.nytimes.com/subscription/education', 'NEEDS_VERIFICATION',
    'Verify exact INR international checkout price before publishing as India-featured.', false);

  CALL import_candidate('wsj-student-pack', 'wsj', 'media-entertainment', 'Wall Street Journal Student Digital Pack',
    'Discounted WSJ digital access (~$4/month internationally) verified through SheerID or university sponsorship.',
    'discount', 'special_student_pricing', 'Student Digital Pack ($4/mo region-dependent) via SheerID', '4/mo', 'USD', 'While enrolled as student', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Enrolled college/university students verified via SheerID (or campus institutional sponsor).', true, true, 'SheerID', false,
    true, true, true, 'Monthly subscription auto-renews unless cancelled; USD currency conversion may apply.',
    'https://www.wsj.com/student', 'https://www.wsj.com/student', 'SOURCE_CHECKED',
    'Official SheerID-backed WSJ Student page verified.', false);

  CALL import_candidate('twitch-student-status', 'twitch', 'media-entertainment', 'Twitch Student Promotions',
    'No permanent student subscription discount offered on Twitch subscriptions or Turbo.',
    'other', 'limited_time_promotion', 'No permanent dedicated student plan', NULL, NULL, NULL, false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Occasional partner campaigns only.', false, false, NULL, false,
    true, false, false, 'Standard pricing applies.',
    'https://www.twitch.tv/', NULL, 'DRAFT',
    'Confirmed Twitch has no ongoing student plan.', false);

  CALL import_candidate('discord-unidays-promos', 'discord', 'media-entertainment', 'Discord Nitro UNiDAYS Promos',
    'No permanent student pricing for Discord Nitro; occasional 1-month promotional Nitro trials via UNiDAYS.',
    'extended_trial', 'seasonal_offer', 'Seasonal UNiDAYS promotional Nitro trials for first-time subscribers', NULL, NULL, 'Promo-dependent (typically 1 month)', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Eligible first-time Nitro users verified via UNiDAYS during active promo windows.', false, true, 'UNiDAYS', false,
    true, true, true, 'Nitro trials require payment method and auto-renew at standard monthly rate unless cancelled.',
    'https://discord.com/', NULL, 'NEEDS_VERIFICATION',
    'No always-on student discount; seasonal promo only.', false);

  -- 10. PRODUCTIVITY
  CALL import_candidate('notion-education-plus', 'notion', 'productivity', 'Notion Education Plus Plan',
    'Free Notion Education Plus Plan (unlimited blocks, file uploads, 30-day history) using recognized school email.',
    'free_plan', 'free_for_verified_students', 'Free Plus workspace plan for individual students', 'Free Plus Plan', NULL, 'While student email remains active', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Higher-education students using recognized accredited university email domain (additional AI perks via GitHub Pack).', true, false, 'Academic Email / GitHub Pack', false,
    false, false, false, 'No payment card required for individual Education Plus plan.',
    'https://www.notion.com/product/notion-for-education', 'https://www.notion.com/product/notion-for-education', 'SOURCE_CHECKED',
    'Verified active globally including recognized Indian college domains.', true);

  CALL import_candidate('microsoft-365-education', 'microsoft', 'productivity', 'Microsoft 365 Education (Office A1)',
    'Free web-based Word, Excel, PowerPoint, OneNote, and Teams for students with eligible school email.',
    'free_plan', 'free_for_verified_students', 'Free Office 365 web apps (+ desktop apps if institution holds A3/A5 license)', 'Free A1 Web Suite', NULL, 'While school enrollment active', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Eligible college/school email address provisioned by an accredited academic institution.', true, false, 'School Email Verification', true,
    false, false, false, 'Desktop Office apps depend on institutional A3/A5 licensing.',
    'https://www.microsoft.com/en-in/education/products/office', 'https://www.microsoft.com/en-in/education/products/office', 'SOURCE_CHECKED',
    'Verified official Microsoft India Education page.', false);

  CALL import_candidate('miro-education-plan', 'miro', 'productivity', 'Miro Free Education Plan',
    'Free 2-year Miro Education workspace with unlimited boards and templates for verified students.',
    'free_plan', 'free_for_verified_students', 'Free 2-year Education board plan', '2 years Education Plan', NULL, '2 years', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Enrolled students submitting school email or enrollment ID documentation.', true, true, 'Miro Education Review', false,
    false, false, false, 'No credit card required.',
    'https://miro.com/education-whiteboard/', 'https://miro.com/education-whiteboard/', 'SOURCE_CHECKED',
    'Verified official Miro Education plan.', false);

  CALL import_candidate('obsidian-education-discount', 'obsidian', 'productivity', 'Obsidian Sync & Publish Education Discount (40%)',
    'Core Obsidian app is free for everyone; 40% student discount applies to optional Sync and Publish add-ons.',
    'discount', 'student_discount', 'Core app free (general); 40% off Obsidian Sync and Publish for students', '40% off Sync/Publish', 'USD', '1 year (renewable)', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Students & faculty verifying academic email or proof inside Obsidian Billing Settings.', true, true, 'Obsidian Education Review', false,
    true, true, true, 'Add-ons are paid subscriptions auto-renewing at 40% off while verified.',
    'https://obsidian.md/pricing', 'https://help.obsidian.md/Teams/Education+and+non-profit+discounts', 'SOURCE_CHECKED',
    'Accurately separates core free app from paid Sync/Publish 40% student discount.', false);

  CALL import_candidate('remnote-pro-student', 'remnote', 'productivity', 'RemNote Pro Student Discount (25%)',
    'Free core flashcard tier plus 25% academic discount on RemNote Pro plans.',
    'discount', 'student_discount', '25% off RemNote Pro subscriptions for verified students', '25% off Pro', 'USD', 'Ongoing while verified', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Recognized institutional email (or manual support verification with ID).', true, true, 'Academic Email / Support', false,
    true, true, true, 'Discounted Pro plan auto-renews unless cancelled.',
    'https://www.remnote.com/pricing', 'https://www.remnote.com/pricing', 'SOURCE_CHECKED',
    'Official RemNote 25% student discount verified.', false);

  CALL import_candidate('lucidchart-education', 'lucid', 'productivity', 'Lucid for Education Account',
    'Free individual educational account for student diagramming and flowcharts.',
    'free_plan', 'free_for_verified_students', 'Free educational tier account (subject to document limits unless school licensed)', 'Free Education Tier', NULL, 'Ongoing while student', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Sign up with academic school email selecting Student role.', true, false, 'Academic Email', false,
    false, false, false, 'Editable document limits apply on individual free educational accounts without school license.',
    'https://www.lucidchart.com/pages/usecase/education', 'https://www.lucidchart.com/pages/usecase/education', 'SOURCE_CHECKED',
    'Verified official Lucid Education page.', false);

  CALL import_candidate('whimsical-education', 'whimsical', 'productivity', 'Whimsical Education Pro (1 Year Free)',
    '1 year free access to Whimsical Pro boards, flowcharts, and docs for verified students.',
    'free_plan', 'free_for_verified_students', '1 year free Whimsical Pro workspace', '1 year Pro', NULL, '1 year (renewable)', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Students & teachers applying via Whimsical Education form with school email & student ID.', true, true, 'Whimsical Education Form', false,
    false, false, false, 'Renew annually or convert to Starter tier.',
    'https://whimsical.com/education', 'https://whimsical.com/education', 'SOURCE_CHECKED',
    'Official Whimsical Education portal verified.', false);

  -- 11. SCIENCE & RESEARCH
  CALL import_candidate('matlab-campus-student', 'mathworks', 'science-research', 'MATLAB & Simulink (Student Suite & Campus Access)',
    'Free full MATLAB/Simulink via Indian universities with Campus-Wide Licenses, or discounted Student Suite pricing.',
    'license', 'institution_dependent_access', 'Free via Campus-Wide License (`.ac.in`), or paid Student Suite ($49-$119 regional)', 'Campus Free / Student Pricing', 'USD', 'Annual / Perpetual student license', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Free for students at participating Indian IITs/NITs/colleges via `.ac.in` campus SSO; standalone paid Student Suite requires enrollment proof.', true, true, 'University Campus SSO / Enrollment', false,
    false, false, false, 'Campus license requires active university affiliation; standalone Student Suite is paid.',
    'https://www.mathworks.com/academia/students.html', 'https://www.mathworks.com/products/matlab-student.html', 'SOURCE_CHECKED',
    'Verified dual model: campus free access and discounted standalone Student Suite.', true);

  CALL import_candidate('wolfram-mathematica-student', 'wolfram', 'science-research', 'Wolfram Mathematica & Alpha Pro Student',
    'Regional student pricing for Mathematica Student Edition and Wolfram|Alpha Pro (plus campus site licenses).',
    'discount', 'special_student_pricing', 'Discounted Mathematica Student Edition & Wolfram|Alpha Pro student pricing', 'Student Edition Rate', 'USD', 'Annual / Semester subscription', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified full-time higher-education students via academic credentials.', true, true, 'Wolfram Academic Verification', false,
    true, true, true, 'Paid subscription auto-renews unless cancelled; check campus license first at IIT/IISc/IISER.',
    'https://www.wolfram.com/mathematica/pricing/students/', 'https://www.wolfram.com/mathematica/pricing/students/', 'SOURCE_CHECKED',
    'Official Wolfram Student pricing verified.', false);

  CALL import_candidate('overleaf-student-plan', 'overleaf', 'science-research', 'Overleaf Student Plan',
    'Discounted Overleaf Collaborator access for students (with localized India pricing; core Free tier remains open).',
    'discount', 'special_student_pricing', 'Discounted Student LaTeX plan with full version history & collaborator slots', 'Student Pricing', 'USD', 'Monthly / Annual', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Enrolled university students; verify exact INR localized rate at Overleaf checkout.', true, false, 'Academic Email', false,
    true, true, true, 'Auto-renews unless cancelled; solo/2-collaborator projects work on free tier.',
    'https://www.overleaf.com/user/subscription/plans', 'https://www.overleaf.com/user/subscription/plans', 'SOURCE_CHECKED',
    'Verified official Overleaf student pricing option.', false);

  CALL import_candidate('researchgate-network', 'researchgate', 'science-research', 'ResearchGate Academic Network',
    'Free scholarly network to follow publications and request full texts using institutional research emails.',
    'free_plan', 'free_general_plan', 'Free academic research profile & paper requests', NULL, NULL, 'Ongoing free access', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Institutional research email or verified scholarly publications required for full registration.', true, false, 'Institutional Email', false,
    false, false, false, 'Free platform; paywalled external articles remain subject to author/publisher rights.',
    'https://www.researchgate.net/', 'https://www.researchgate.net/signup.SignUp.html', 'SOURCE_CHECKED',
    'Verified free academic network.', false);

  CALL import_candidate('jstor-library-access', 'jstor', 'science-research', 'JSTOR Institutional Library Access',
    'Full academic journal archive access primarily provided free through Indian university library / e-ShodhSindhu proxies.',
    'free_plan', 'institution_dependent_access', 'Institutional campus library / proxy database access', NULL, NULL, 'While institution holds subscription', true,
    ARRAY['GLOBAL', 'IN'], 'INSTITUTION_ONLY', 'Enrolled students authenticating via university library credentials or e-ShodhSindhu access.', false, false, 'University Library Proxy', true,
    false, false, false, 'Independent paid JPASS subscriptions are separate.',
    'https://www.jstor.org/', 'https://www.jstor.org/', 'SOURCE_CHECKED',
    'Accurately labeled institution_dependent_access.', false);

  CALL import_candidate('ieee-xplore-membership', 'ieee', 'science-research', 'IEEE Student Membership & Xplore Access',
    'Discounted IEEE Region 10 (India) annual student membership; full IEEE Xplore downloads depend on university library access.',
    'other', 'student_membership', 'Localized IEEE India student membership rates + campus Xplore proxy access', 'Student Membership Dues', 'USD', 'Annual membership', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Undergraduate/graduate engineering/science students submitting enrollment proof.', true, true, 'IEEE Enrollment Verification', false,
    true, true, false, 'Membership requires annual dues; full Xplore paper downloads depend on campus subscription.',
    'https://www.ieee.org/membership/students/index.html', 'https://www.ieee.org/join', 'SOURCE_CHECKED',
    'Note IEEE Student Membership offers discounted dues while Xplore full-text depends on library proxy.', false);

  CALL import_candidate('tableau-for-students', 'tableau', 'science-research', 'Tableau for Students',
    'Free 1-year individual Tableau Desktop and Tableau Prep license for accredited full-time students.',
    'license', 'free_for_verified_students', 'Free 1-year Tableau Desktop & Prep student license', '1 year free license', NULL, '1 year (renewable)', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Accredited full-time students verifying via SheerID / academic enrollment documents.', true, true, 'SheerID', false,
    false, false, false, 'No payment card required; expires after 1 year unless re-verified.',
    'https://www.tableau.com/academic/students', 'https://www.tableau.com/academic/students', 'SOURCE_CHECKED',
    'Verified active in India.', true);

  -- 12. SECURITY & PRIVACY
  CALL import_candidate('1password-student-pack', '1password', 'security-privacy', '1Password for Students (GitHub Pack)',
    '1 year free 1Password membership (including Developer SSH/CLI tools) via GitHub Student Developer Pack.',
    'free_plan', 'free_for_verified_students', '1 year free 1Password individual account (50% student discount thereafter)', '1 year free + 50% off renewal', 'USD', '1 year free', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Developer Pack members.', true, true, 'GitHub Student Developer Pack', false,
    false, false, true, 'Paid subscription (~50% student discount) applies after free year if renewed.',
    'https://1password.com/github-students/', 'https://1password.com/github-students/', 'SOURCE_CHECKED',
    'Verified official 1Password GitHub Students portal.', false);

  CALL import_candidate('dashlane-student-pack', 'dashlane', 'security-privacy', 'Dashlane Premium (GitHub Student Pack)',
    '6 months promotional Dashlane Premium access when listed inside active GitHub Student Developer Pack offers.',
    'extended_trial', 'free_for_verified_students', 'Promotional Dashlane Premium months via GitHub Student Pack', '6 months Premium', NULL, '6 months', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Student Pack member (partner availability rotates).', true, true, 'GitHub Student Developer Pack', false,
    false, false, true, 'Reverts to free or paid billing after promo period.',
    'https://education.github.com/pack', 'https://education.github.com/pack', 'NEEDS_VERIFICATION',
    'Check live active inclusion inside GitHub Education Pack dashboard.', false);

  CALL import_candidate('proton-student-discount', 'proton', 'security-privacy', 'Proton Student Discounts (US/UK/FR/DE)',
    'Proton Mail/VPN student discounts via Student Beans are currently limited to US, UK, France, and Germany (not India).',
    'discount', 'student_discount', 'Student Beans student promo restricted to US, UK, FR, DE only', NULL, NULL, NULL, false,
    ARRAY['US', 'GB', 'DE', 'FR'], 'UNAVAILABLE_IN_INDIA', 'Student Beans verification strictly in supported markets outside India; Indian students only receive standard free/seasonal plans.', false, true, 'Student Beans', false,
    true, true, true, 'Excluded from India student verification.',
    'https://proton.me/student-discount', NULL, 'NEEDS_VERIFICATION',
    'Verified Proton student discount explicitly omits India.', false);

  -- 13. SHOPPING & LIFESTYLE
  CALL import_candidate('apple-education-store-india', 'apple', 'shopping-lifestyle', 'Apple Store for Education India',
    'Ongoing education pricing (~up to 10% off) on MacBooks & iPads plus seasonal Back-to-University bundles verified via UNiDAYS.',
    'discount', 'special_student_pricing', 'Education hardware discounts on Mac and iPad in India', 'Up to ~10% Education Pricing', 'INR', 'Ongoing while higher-ed student', false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'Current/accepted higher-education students in India, parents purchasing for them, and faculty verified via UNiDAYS.', true, true, 'UNiDAYS', false,
    true, false, false, 'Purchase transaction required; quantity limits per academic year apply.',
    'https://www.apple.com/in-edu/store', 'https://www.apple.com/in-edu/store', 'SOURCE_CHECKED',
    'Verified official Apple Education Store India portal.', true);

  CALL import_candidate('samsung-student-advantage-india', 'samsung', 'shopping-lifestyle', 'Samsung Student Advantage India',
    'Up to 10% off Galaxy phones, tablets, laptops, monitors, and wearables on Samsung India Student+ store.',
    'discount', 'student_discount', 'Up to 10% education pricing on Samsung India Store + trade-in/EMI options', 'Up to 10% off', 'INR', 'Ongoing while verified', false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'Indian students verifying college email ID or student credentials through Samsung Student+ portal.', true, true, 'Samsung Student Verification', false,
    true, false, false, 'Discount applies on eligible products during purchase checkout.',
    'https://www.samsung.com/in/microsite/student-advantage/', 'https://www.samsung.com/in/microsite/student-advantage/', 'SOURCE_CHECKED',
    'Verified official Samsung India Student Advantage page.', true);

  CALL import_candidate('adidas-unidays-india', 'adidas', 'shopping-lifestyle', 'Adidas Student Discount (India via UNiDAYS)',
    'Verified Indian students receive UNiDAYS student discount codes (typically ~15% off eligible items) on Adidas India.',
    'discount', 'student_discount', 'Partner student discount (~15% off eligible Adidas products) via UNiDAYS', '15% off eligible items', 'INR', 'Ongoing via UNiDAYS', false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'Active Indian student UNiDAYS verification.', true, true, 'UNiDAYS', false,
    true, false, false, 'Exclusions apply on selected limited releases.',
    'https://www.myunidays.com/IN/en-IN', 'https://www.adidas.co.in/', 'SOURCE_CHECKED',
    'Verified active UNiDAYS India partner.', false);

  CALL import_candidate('unidays-india-portal', 'unidays', 'shopping-lifestyle', 'UNiDAYS India Verification Hub',
    'Free student discount aggregator verified by college email or student ID upload unlocking Apple, Adidas, Samsung & tech offers.',
    'other', 'student_membership', 'Student identity & exclusive brand discount portal across India', 'Free Student Portal', 'INR', 'Annual UNiDAYS re-verification', true,
    ARRAY['IN', 'GLOBAL'], 'INDIA_AVAILABLE', 'College/university students aged 16+ verified via college email or official college ID proof.', true, true, 'UNiDAYS', false,
    false, false, false, 'Free to join; partner brand discounts require standard retail purchases.',
    'https://www.myunidays.com/IN/en-IN', 'https://www.myunidays.com/IN/en-IN', 'SOURCE_CHECKED',
    'Confirmed official UNiDAYS India domain.', false);

  CALL import_candidate('student-beans-portal', 'student-beans', 'shopping-lifestyle', 'Student Beans Verification Portal',
    'Student identity verification and global brand discount directory accessible in India for supported international partners.',
    'other', 'student_membership', 'Student verification & brand discount marketplace', 'Free Verification Account', NULL, 'Ongoing while student', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Enrolled university students verified via academic email or official documentation.', true, true, 'Student Beans', false,
    false, false, false, 'Free account; individual brand regional exclusions apply.',
    'https://www.studentbeans.com/', 'https://www.studentbeans.com/', 'SOURCE_CHECKED',
    'Official Student Beans portal confirmed.', false);

  CALL import_candidate('sheerid-verification-hub', 'sheerid', 'shopping-lifestyle', 'SheerID Student Verification',
    'Official eligibility verification service powering Perplexity, Figma, WSJ, Tableau, and Autodesk student approvals.',
    'other', 'student_membership', 'Official digital student verification network (used by partner brand portals)', NULL, NULL, NULL, true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Accredited Indian university students verifying via academic portal or uploaded enrollment proof.', true, true, 'SheerID', false,
    false, false, false, 'Verification infrastructure accessed through participating brand checkout pages.',
    'https://www.sheerid.com/shoppers/studentdeals/', 'https://www.sheerid.com/shoppers/studentdeals/', 'SOURCE_CHECKED',
    'Official SheerID student directory confirmed.', false);

  CALL import_candidate('nike-student-discount', 'nike', 'shopping-lifestyle', 'Nike Student Discount Status',
    'Nike SheerID student discounts operate primarily outside India (US/UK/EU); India store lacks always-on student checkout.',
    'discount', 'student_discount', 'SheerID 10% student discount regionalized primarily outside India', NULL, NULL, NULL, false,
    ARRAY['US', 'GB'], 'UNAVAILABLE_IN_INDIA', 'SheerID verification targets US/UK/EU regions.', false, true, 'SheerID', false,
    true, false, false, 'Confirm regional Nike India promotional availability before enabling.',
    'https://www.nike.com/help/a/student-discount', NULL, 'NEEDS_VERIFICATION',
    'India regional support unconfirmed on official SheerID portal.', false);

  CALL import_candidate('hm-student-status', 'hm', 'shopping-lifestyle', 'H&M Student Offers',
    'No permanent always-on verified student tier confirmed for H&M India.',
    'discount', 'seasonal_offer', 'Occasional youth/UNiDAYS partner promotions only', NULL, NULL, NULL, false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'Seasonal promotional campaigns only.', false, true, 'UNiDAYS', false,
    true, false, false, 'Standard retail terms apply.',
    'https://www2.hm.com/en_in/index.html', NULL, 'DRAFT',
    'No ongoing Indian student discount confirmed.', false);

  -- 14. STUDENT MEMBERSHIPS
  CALL import_candidate('github-student-developer-pack', 'github', 'student-memberships', 'GitHub Student Developer Pack',
    'Flagship bundle granting free GitHub Pro, Copilot Student, Azure credits, JetBrains, Namecheap .me domain, DigitalOcean, and 40+ developer offers.',
    'bundle', 'student_membership', 'Verified student developer bundle with 40+ partner cloud, domain, and IDE tools', 'Free Student Bundle', NULL, 'Re-verified while enrolled', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Enrolled students aged 13+ in degree/diploma programs via college email or current student ID/transcript.', true, true, 'GitHub Education', false,
    false, false, false, 'Individual partner tools inside the pack have their own durations and card rules.',
    'https://education.github.com/pack', 'https://github.com/settings/education/benefits', 'SOURCE_CHECKED',
    'Verified flagship pack active across India.', true);

  CALL import_candidate('github-pro-student', 'github', 'student-memberships', 'GitHub Pro (Student Benefit)',
    'Free GitHub Pro plan (unlimited private repo features, Codespaces student allowance, Insights) while verified in GitHub Education.',
    'free_plan', 'free_for_verified_students', 'Free GitHub Pro upgrade included with verified GitHub Education account', 'Free GitHub Pro', NULL, 'While student status active', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Verified GitHub Education student.', true, true, 'GitHub Education', false,
    false, false, false, 'Reverts to GitHub Free once student eligibility concludes.',
    'https://education.github.com/pack', 'https://github.com/settings/education/benefits', 'SOURCE_CHECKED',
    'Verified active included membership benefit.', false);

  CALL import_candidate('gdg-on-campus-india', 'google', 'student-memberships', 'Google Developer Groups on Campus',
    'Free campus developer chapters providing workshops, study jams, and Google developer community resources across Indian universities.',
    'other', 'student_membership', 'Free university technical community membership & events', 'Free Chapter Membership', NULL, 'Academic year', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'College/university students joining local campus chapters across India.', false, false, 'Campus Chapter Signup', false,
    false, false, false, 'Zero cost; chapter presence depends on university campus.',
    'https://developers.google.com/community/gdg', 'https://developers.google.com/community/gdg', 'SOURCE_CHECKED',
    'Official Google Developer Groups community hub confirmed.', false);

  CALL import_candidate('microsoft-learn-student-ambassadors', 'microsoft', 'student-memberships', 'Microsoft Learn Student Ambassadors',
    'Global student leadership program providing Azure credits, Microsoft 365/certification perks, and community support.',
    'bundle', 'student_membership', 'Selective campus ambassador program with Azure credits & certification perks', 'Ambassador Benefits', NULL, 'While active Ambassador', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Students aged 16+ enrolled full-time globally applying via cohort selection.', true, false, 'Ambassador Application', false,
    false, false, false, 'Requires application & acceptance rather than instant automatic claim.',
    'https://mvp.microsoft.com/studentambassadors', 'https://mvp.microsoft.com/studentambassadors', 'SOURCE_CHECKED',
    'Official Microsoft Learn Student Ambassadors portal confirmed.', false);

  CALL import_candidate('acm-student-membership-india', 'acm', 'student-memberships', 'ACM Student Membership (India)',
    'Discounted annual ACM Student Membership (with localized ACM India student pricing), digital library perks, and conference discounts.',
    'other', 'student_membership', 'Reduced student dues for Association for Computing Machinery & ACM India chapters', 'Localized Student Dues', 'INR', '1 year membership', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Full-time undergraduate or graduate computing students verifying academic enrollment.', true, true, 'ACM Membership Review', false,
    true, true, false, 'Paid annual student dues apply (discounted below professional rates).',
    'https://www.acm.org/membership/students', 'https://india.acm.org/', 'SOURCE_CHECKED',
    'Verified ACM Student & ACM India pages.', false);

  CALL import_candidate('ieee-student-membership', 'ieee', 'student-memberships', 'IEEE Student Membership (Region 10 India)',
    'Reduced IEEE annual student dues giving IEEE Spectrum access, societies, and Region 10 student branch participation.',
    'other', 'student_membership', 'Reduced annual student membership dues & society discounts', 'Student Dues Rate', 'USD', 'Calendar year membership', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Undergraduate/graduate students taking at least 50% full-time course load in engineering/STEM.', true, true, 'IEEE Verification', false,
    true, true, false, 'Annual membership fees required.',
    'https://students.ieee.org/', 'https://www.ieee.org/join', 'SOURCE_CHECKED',
    'Verified official IEEE Students portal.', false);

  -- 15. TRAVEL & FINANCE
  CALL import_candidate('isic-card-india', 'isic', 'travel-finance', 'ISIC International Student Identity Card (India)',
    'Globally recognized student ID card for Indian students unlocking international travel, museum, software, and JetBrains verification.',
    'other', 'student_membership', 'Official verified international student card recognized globally & across India', 'Paid Annual Card', 'INR', '12 months validity', false,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'Full-time school, college, or university students aged 12+ uploading current academic ID proof.', false, true, 'ISIC Verification', false,
    true, true, false, 'Nominal annual ISIC card issuance fee applies in INR.',
    'https://www.isic.co.in/', 'https://www.isic.co.in/', 'SOURCE_CHECKED',
    'Verified official ISIC India portal.', false);

  CALL import_candidate('ynab-college-free-year', 'ynab', 'travel-finance', 'YNAB (You Need A Budget) — 1 Year Free for College Students',
    'Verified college and university students receive 1 full year of YNAB budgeting subscription free.',
    'free_plan', 'free_for_verified_students', '1 full year free YNAB subscription ($109 value equivalent)', '1 year free', 'USD', '12 months', true,
    ARRAY['GLOBAL', 'IN'], 'INDIA_AVAILABLE', 'College/university students verifying enrollment via SheerID / academic proof (school email or transcript).', true, true, 'SheerID', false,
    false, false, true, 'After 12 months, converts to paid annual subscription unless cancelled (10% student discount year 2).',
    'https://www.ynab.com/college', 'https://www.ynab.com/college', 'SOURCE_CHECKED',
    'Verified official ynab.com/college portal.', false);

  CALL import_candidate('indigo-student-fare-india', 'indigo', 'travel-finance', 'IndiGo Student Fare (India)',
    'Up to 10% off domestic base fares, +10 kg extra check-in baggage (25 kg total), and change-fee waiver terms for Indian students.',
    'discount', 'student_discount', 'Discounted domestic base fare + extra 10 kg baggage allowance on IndiGo', 'Up to 10% base fare + 10kg baggage', 'INR', 'Ongoing per eligible booking', false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'Valid student ID card from an accredited school/university in India (aged 12+) must be presented physically at airport check-in.', false, true, 'Physical College ID at Check-in', false,
    true, false, false, 'Select "Student" fare while booking on goindigo.in; standard airfare & taxes apply.',
    'https://www.goindigo.in/', 'https://www.goindigo.in/', 'SOURCE_CHECKED',
    'Verified active IndiGo domestic student fare.', true);

  CALL import_candidate('air-india-student-concession', 'air-india', 'travel-finance', 'Air India Student Concession',
    'Up to 10% base fare discount plus extra baggage allowance and flexible date-change perks on eligible Air India flights.',
    'discount', 'student_discount', 'Base fare concession + extra baggage allowance on domestic & international routes', 'Up to 10% base fare + extra baggage', 'INR', 'Ongoing per eligible booking', false,
    ARRAY['IN', 'GLOBAL'], 'INDIA_AVAILABLE', 'Students aged 12-30 enrolled in recognized full-time courses presenting valid student ID / acceptance letter / ISIC at airport.', false, true, 'College ID / Acceptance Letter / ISIC', false,
    true, false, false, 'Ticket fare payment required; eligibility verified at airport check-in.',
    'https://www.airindia.com/in/en/book/special-offers/student-concession.html', 'https://www.airindia.com/in/en/book/special-offers/student-concession.html', 'SOURCE_CHECKED',
    'Verified Air India Student Concession portal.', false);

  CALL import_candidate('spicejet-student-fare', 'spicejet', 'travel-finance', 'SpiceJet Student Discount Fare',
    'Up to 10% base fare discount and up to 25 kg total check-in baggage on direct domestic SpiceJet flights.',
    'discount', 'student_discount', 'Up to 10% off domestic base fare + extra baggage up to 25 kg', 'Up to 10% off + extra baggage', 'INR', 'Ongoing per eligible booking', false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'Verified Indian students aged 12+ presenting original college/university ID at airport counter.', false, true, 'Physical College ID at Check-in', false,
    true, false, false, 'Applies on select domestic direct flights booked under Student Fare.',
    'https://www.spicejet.com/', 'https://www.spicejet.com/', 'SOURCE_CHECKED',
    'Verified SpiceJet Student Fare terms.', false);

  -- Indian banking youth accounts (transparent general/KYC student accounts, kept DRAFT until specific merchant promo terms verified)
  CALL import_candidate('sbi-student-banking-info', 'sbi', 'travel-finance', 'SBI Student / Youth Savings Accounts',
    'Zero-balance student/youth savings accounts with basic debit card features (no standalone software promo directory).',
    'other', 'free_general_plan', 'Zero-balance youth banking services via KYC', NULL, 'INR', NULL, true,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'Indian residents satisfying standard bank KYC requirements.', false, true, 'Bank KYC', false,
    false, false, false, 'Standard banking terms apply.',
    'https://sbi.co.in/', NULL, 'DRAFT',
    'No verified universal student coupon benefit beyond general youth banking account.', false);

  CALL import_candidate('hdfc-student-banking-info', 'hdfc', 'travel-finance', 'HDFC Youth / SmartBuy Student Offers',
    'Debit/card SmartBuy merchant offers for eligible youth account holders (card-holder offers, not universal free student perks).',
    'discount', 'seasonal_offer', 'Card-linked merchant cashbacks rather than universal student-ID offers', NULL, 'INR', NULL, false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'Requires eligible HDFC debit/credit account.', false, true, 'Bank KYC', false,
    true, true, false, 'Requires active HDFC payment instrument.',
    'https://www.hdfcbank.com/', NULL, 'DRAFT',
    'Bank card promo rather than standalone verified student benefit.', false);

  CALL import_candidate('icici-student-banking-info', 'icici', 'travel-finance', 'ICICI Campus & Youth Banking',
    'Student/campus accounts with periodic bank card merchant discounts.',
    'discount', 'seasonal_offer', 'Bank-account-gated card discounts', NULL, 'INR', NULL, false,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'ICICI bank KYC eligibility.', false, true, 'Bank KYC', false,
    true, true, false, 'Requires ICICI account.',
    'https://www.icicibank.com/', NULL, 'DRAFT',
    'No universal non-account student claim URL confirmed.', false);

  CALL import_candidate('kotak-student-banking-info', 'kotak', 'travel-finance', 'Kotak 811 / Youth Banking',
    'Digital savings account used by students with general debit card merchant offers.',
    'other', 'free_general_plan', 'Digital youth savings account & standard debit card', NULL, 'INR', NULL, true,
    ARRAY['IN'], 'INDIA_AVAILABLE', 'Indian resident bank KYC.', false, true, 'Bank KYC', false,
    false, false, false, 'Standard banking terms apply.',
    'https://www.kotak.com/', NULL, 'DRAFT',
    'No universal student-only software/retail discount program verified.', false);

END $$;
