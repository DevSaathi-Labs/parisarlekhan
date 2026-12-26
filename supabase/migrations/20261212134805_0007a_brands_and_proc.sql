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
