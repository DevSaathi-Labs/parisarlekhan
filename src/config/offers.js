/**
 * @fileoverview Canonical domain constants and safe column lists for the
 * DevSaathi Labs Student Offers platform. Matches SQL constraints in
 * `supabase/migrations/0001_student_offers_schema.sql`.
 */

export const STUDO_BRAND = Object.freeze({
  name: 'Studo',
  company: 'DevSaathi Labs',
  tagline: 'Student benefits, all in one place.',
  shortDescription:
    'Discover student offers, understand eligibility and conditions, and claim benefits directly from official provider websites.',
  description:
    'Studo makes it easier for students to discover useful offers, free plans, credits, educational licences and exclusive benefits from companies. Understand the eligibility requirements, check regional restrictions and continue directly to official provider websites to claim eligible benefits.',
  defaultCountry: 'IN',
});

export const STUDO_CATEGORIES = Object.freeze([
  {
    slug: 'ai-machine-learning',
    name: 'AI & Machine Learning',
    description: 'AI assistants, coding copilots, language models, and notebook platforms for students.',
    sort_order: 1,
  },
  {
    slug: 'cloud-hosting',
    name: 'Cloud & Hosting',
    description: 'Cloud compute credits, web hosting, databases, domains, and deployment platforms.',
    sort_order: 2,
  },
  {
    slug: 'design-creative',
    name: 'Design & Creative',
    description: 'UI/UX design, CAD, 3D modeling, vector assets, and creative software.',
    sort_order: 3,
  },
  {
    slug: 'development-tools',
    name: 'Development Tools',
    description: 'IDEs, code hosting, terminal tools, APIs, testing, and developer monitoring.',
    sort_order: 4,
  },
  {
    slug: 'food-dining',
    name: 'Food & Dining',
    description: 'Student dining offers, campus food delivery plans, and verified cafe discounts.',
    sort_order: 5,
  },
  {
    slug: 'health-wellness',
    name: 'Health & Wellness',
    description: 'Mindfulness, meditation, fitness, and student wellbeing apps.',
    sort_order: 6,
  },
  {
    slug: 'learning-education',
    name: 'Learning & Education',
    description: 'Interactive coding tracks, courses, certification prep, and academic libraries.',
    sort_order: 7,
  },
  {
    slug: 'marketing-growth',
    name: 'Marketing & Growth',
    description: 'Email APIs, analytics, social scheduling, and student project outreach tools.',
    sort_order: 8,
  },
  {
    slug: 'media-entertainment',
    name: 'Media & Entertainment',
    description: 'Student streaming plans, news subscriptions, library cinema, and creator platforms.',
    sort_order: 9,
  },
  {
    slug: 'productivity',
    name: 'Productivity',
    description: 'Note-taking, whiteboarding, academic writing, and document workspaces.',
    sort_order: 10,
  },
  {
    slug: 'science-research',
    name: 'Science & Research',
    description: 'Technical computing, LaTeX typesetting, journals, and data analysis software.',
    sort_order: 11,
  },
  {
    slug: 'security-privacy',
    name: 'Security & Privacy',
    description: 'Password managers, encrypted email, and VPN privacy plans for students.',
    sort_order: 12,
  },
  {
    slug: 'shopping-lifestyle',
    name: 'Shopping & Lifestyle',
    description: 'Verified student portals, education hardware pricing, and retail discounts.',
    sort_order: 13,
  },
  {
    slug: 'student-memberships',
    name: 'Student Memberships',
    description: 'Developer packs, campus chapters, and international student organizations.',
    sort_order: 14,
  },
  {
    slug: 'travel-finance',
    name: 'Travel & Finance',
    description: 'Student bank accounts, budgeting tools, international student cards, and airfare concessions.',
    sort_order: 15,
  },
]);

// Backwards-compatible internal constant aliases preserved for legacy callers.
export const LABHSETU_BRAND = STUDO_BRAND;
export const LABHSETU_CATEGORIES = STUDO_CATEGORIES;

export const OFFER_TYPES = Object.freeze([
  'free_for_verified_students',
  'free_trial',
  'free_credits',
  'student_discount',
  'special_student_pricing',
  'free_general_plan',
  'institution_dependent_access',
  'student_membership',
  'seasonal_offer',
  'limited_time_promotion',
]);

export const REVIEW_STATUSES = Object.freeze([
  'DRAFT',
  'NEEDS_VERIFICATION',
  'SOURCE_CHECKED',
  'ACTIVE',
  'PAUSED',
  'EXPIRED',
  'NEEDS_RECHECK',
]);

export const AVAILABILITY_STATUSES = Object.freeze([
  'INDIA_AVAILABLE',
  'GLOBAL',
  'REGIONAL',
  'US_ONLY',
  'INSTITUTION_ONLY',
  'UNAVAILABLE_IN_INDIA',
  'UNKNOWN',
]);

export const VERIFICATION_METHODS = Object.freeze([
  'college_email',
  'document_upload',
  'sheerid',
  'unidays',
  'student_beans',
  'github_pack',
  'institution_sso',
  'bank_kyc',
]);

export const OFFER_SORT_OPTIONS = Object.freeze([
  'recently_checked',
  'recently_added',
  'expiry_date',
]);

export const OFFER_BENEFIT_TYPES = Object.freeze([
  'free_plan',
  'discount',
  'credits',
  'extended_trial',
  'license',
  'bundle',
  'other',
]);

export const OFFER_VERIFICATION_STATUSES = Object.freeze([
  'unconfirmed',
  'official_source_checked',
  'eligibility_checked',
  'recently_rechecked',
  'needs_review',
  'expired',
  'archived',
]);

export const VERIFIED_PUBLIC_STATUSES = Object.freeze([
  'official_source_checked',
  'eligibility_checked',
  'recently_rechecked',
]);

export const VERIFICATION_TRANSITIONS = Object.freeze({
  unconfirmed: Object.freeze(['official_source_checked', 'needs_review', 'expired', 'archived']),
  official_source_checked: Object.freeze([
    'official_source_checked',
    'eligibility_checked',
    'needs_review',
    'expired',
    'archived',
  ]),
  eligibility_checked: Object.freeze([
    'eligibility_checked',
    'recently_rechecked',
    'needs_review',
    'expired',
    'archived',
  ]),
  recently_rechecked: Object.freeze([
    'recently_rechecked',
    'eligibility_checked',
    'needs_review',
    'expired',
    'archived',
  ]),
  needs_review: Object.freeze([
    'official_source_checked',
    'eligibility_checked',
    'recently_rechecked',
    'expired',
    'archived',
  ]),
  expired: Object.freeze(['official_source_checked', 'needs_review', 'archived']),
  archived: Object.freeze(['unconfirmed', 'needs_review']),
});

export const OFFER_PUBLICATION_STATUSES = Object.freeze([
  'draft',
  'published',
  'unpublished',
  'archived',
]);

export const OFFER_SOURCE_TYPES = Object.freeze([
  'official_offer_page',
  'official_pricing',
  'official_terms',
  'official_announcement',
  'authorized_partner',
  'vendor_confirmation',
  'screenshot_evidence',
]);

export const VERIFICATION_CHECKLIST_KEYS = Object.freeze([
  'source_page_exists',
  'offer_described_on_source',
  'claim_url_working',
  'eligibility_changed',
  'countries_changed',
  'expiry_passed',
  'offer_withdrawn',
]);

export const OFFER_CHECK_METHODS = Object.freeze([
  'manual_admin',
  'scheduled_recheck',
  'report_triage',
]);

export const OFFER_REPORT_REASONS = Object.freeze([
  'expired',
  'broken_link',
  'eligibility_changed',
  'benefit_changed',
  'inaccurate_terms',
  'region_restriction',
  'other',
]);

export const OFFER_REPORT_TRIAGE_STATUSES = Object.freeze([
  'open',
  'in_review',
  'resolved',
  'dismissed',
]);

export const ADMIN_ROLE_LEVELS = Object.freeze([
  'super_admin',
  'admin',
  'reviewer',
]);

export const ADMIN_EDITOR_ROLES = Object.freeze(['super_admin', 'admin']);

export const OFFER_COUNTRIES = Object.freeze([
  { code: 'IN', label: 'India' },
  { code: 'GLOBAL', label: 'Global' },
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'CA', label: 'Canada' },
  { code: 'AU', label: 'Australia' },
  { code: 'DE', label: 'Germany' },
  { code: 'SG', label: 'Singapore' },
]);

/**
 * Exact column whitelist exposed via `public.public_offers_view` for anonymous
 * and non-admin readers. Excludes internal audit columns (`created_by`,
 * `updated_by`, `publication_status`, `next_review_at`).
 */
export const PUBLIC_OFFER_SAFE_COLUMNS = Object.freeze([
  'id',
  'slug',
  'name',
  'description',
  'brand_id',
  'brand_slug',
  'brand_name',
  'brand_website_url',
  'brand_logo_url',
  'category_id',
  'category_slug',
  'category_name',
  'benefit_type',
  'benefit_details',
  'country_availability',
  'is_global',
  'eligibility_conditions',
  'official_source_url',
  'official_claim_url',
  'terms_url',
  'starts_at',
  'expires_at',
  'verification_status',
  'last_checked_at',
  'is_review_overdue',
  'updated_at',
  'provider_name',
  'short_description',
  'full_description',
  'offer_type',
  'benefit_value',
  'benefit_currency',
  'plan_name',
  'included_features',
  'benefit_duration',
  'offer_is_completely_free',
  'free_trial_duration',
  'excluded_countries',
  'eligible_student_types',
  'eligible_institution_types',
  'minimum_age',
  'student_email_required',
  'accepted_email_domains',
  'document_verification_available',
  'verification_provider',
  'institution_partnership_required',
  'payment_method_required',
  'payment_card_required',
  'price_during_offer',
  'price_after_offer',
  'billing_currency',
  'auto_renewal',
  'cancellation_required',
  'renewal_conditions',
  'usage_limits',
  'credit_expiry',
  'claim_deadline',
  'expiry_reason_none',
  'official_verification_url',
  'review_status',
  'availability_status',
  'is_featured',
  'created_at',
]);

export const PUBLIC_CATEGORY_SAFE_COLUMNS = Object.freeze([
  'id',
  'slug',
  'name',
  'description',
  'sort_order',
  'active_offer_count',
]);

export const PUBLIC_SOURCE_SAFE_COLUMNS = Object.freeze([
  'id',
  'offer_id',
  'source_url',
  'source_type',
  'evidence_note',
  'captured_at',
  'reviewed_at',
]);

export const PUBLIC_VERIFICATION_SAFE_COLUMNS = Object.freeze([
  'id',
  'offer_id',
  'check_method',
  'new_status',
  'checked_at',
]);
