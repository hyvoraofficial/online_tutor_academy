-- ============================================================================
-- HYVORA EduERP — Migration 00019
-- Description: Enable RLS and Revoke Data API access on Live Classes,
--              Recorded Classes, and Live Exams tables.
-- ============================================================================

-- 1. Enable Row Level Security on all 11 affected tables
ALTER TABLE public.live_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_class_attendances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recorded_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recorded_class_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recorded_class_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_bank_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_exam_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_exam_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_exam_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_exam_answers ENABLE ROW LEVEL SECURITY;

-- 2. Drop any existing policies on these 11 tables to ensure strict least-privilege state
DROP POLICY IF EXISTS service_role_all ON public.live_classes;
DROP POLICY IF EXISTS service_role_all ON public.live_class_attendances;
DROP POLICY IF EXISTS service_role_all ON public.recorded_classes;
DROP POLICY IF EXISTS service_role_all ON public.recorded_class_resources;
DROP POLICY IF EXISTS service_role_all ON public.recorded_class_progress;
DROP POLICY IF EXISTS service_role_all ON public.question_bank_questions;
DROP POLICY IF EXISTS service_role_all ON public.live_exams;
DROP POLICY IF EXISTS service_role_all ON public.live_exam_batches;
DROP POLICY IF EXISTS service_role_all ON public.live_exam_questions;
DROP POLICY IF EXISTS service_role_all ON public.live_exam_attempts;
DROP POLICY IF EXISTS service_role_all ON public.live_exam_answers;

-- 3. Revoke all privileges from anon and authenticated PostgREST roles on these 11 tables
REVOKE ALL ON TABLE public.live_classes FROM anon, authenticated;
REVOKE ALL ON TABLE public.live_class_attendances FROM anon, authenticated;
REVOKE ALL ON TABLE public.recorded_classes FROM anon, authenticated;
REVOKE ALL ON TABLE public.recorded_class_resources FROM anon, authenticated;
REVOKE ALL ON TABLE public.recorded_class_progress FROM anon, authenticated;
REVOKE ALL ON TABLE public.question_bank_questions FROM anon, authenticated;
REVOKE ALL ON TABLE public.live_exams FROM anon, authenticated;
REVOKE ALL ON TABLE public.live_exam_batches FROM anon, authenticated;
REVOKE ALL ON TABLE public.live_exam_questions FROM anon, authenticated;
REVOKE ALL ON TABLE public.live_exam_attempts FROM anon, authenticated;
REVOKE ALL ON TABLE public.live_exam_answers FROM anon, authenticated;

-- 4. Configure PostgreSQL default privileges for the postgres owner role and current schema
--    so future tables created in schema public do not automatically grant privileges to anon/authenticated
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
