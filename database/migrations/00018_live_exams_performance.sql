-- ============================================================================
-- HYVORA EduERP — PHASE 5 MIGRATION: LIVE EXAMS PERFORMANCE & RELIABILITY
-- Migration: 00018_live_exams_performance.sql
-- ============================================================================

-- 1. Add immutable question snapshots column to live_exam_attempts
ALTER TABLE live_exam_attempts
ADD COLUMN IF NOT EXISTS question_snapshots JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. Add Composite & High-Frequency Query Performance Indexes
CREATE INDEX IF NOT EXISTS idx_live_exam_attempts_exam_status 
ON live_exam_attempts (live_exam_id, status)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_live_exam_attempts_student_status 
ON live_exam_attempts (student_id, status)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_live_exam_attempts_expires_status 
ON live_exam_attempts (expires_at, status)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_live_exam_answers_attempt_q 
ON live_exam_answers (attempt_id, question_id)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_live_exam_batches_batch_id 
ON live_exam_batches (batch_id)
WHERE deleted_at IS NULL;
