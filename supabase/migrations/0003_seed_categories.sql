-- ============================================================================
-- Phase 1: DevSaathi Labs Student Offers — Canonical Category Taxonomy Seed
-- Migration: 0003_seed_categories.sql
--
-- Contains ONLY structural offer categories (zero invented offers, brands,
-- URLs, or expiry dates).
-- ============================================================================

INSERT INTO public.categories (slug, name, description, sort_order)
VALUES
  ('developer-tools', 'Developer Tools', 'IDEs, code hosting, dev utilities, and terminal tools for students.', 1),
  ('cloud-infrastructure', 'Cloud & Hosting', 'Cloud credits, hosting plans, databases, and deployment platforms.', 2),
  ('design-creative', 'Design & Creative', 'UI/UX design, prototyping, vector graphics, and creative suites.', 3),
  ('productivity-notes', 'Productivity & Notes', 'Note-taking, writing, project tracking, and document workspaces.', 4),
  ('learning-courses', 'Learning & Certifications', 'Online courses, documentation libraries, and learning memberships.', 5),
  ('data-science-ml', 'Data Science & AI', 'Notebooks, data visualization, analytics, and compute tools.', 6)
ON CONFLICT (slug) DO NOTHING;
