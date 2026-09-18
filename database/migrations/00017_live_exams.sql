-- Migration 00017: Live Exams (CBT) and Question Bank System
-- HYVORA EduERP Phase 4

-- 1. Question Bank Questions
CREATE TABLE IF NOT EXISTS "question_bank_questions" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL REFERENCES "academies"("id") ON DELETE CASCADE,
    "course_id" UUID NOT NULL REFERENCES "courses"("id") ON DELETE CASCADE,
    "subject_id" UUID NOT NULL REFERENCES "subjects"("id") ON DELETE CASCADE,
    "teacher_id" UUID REFERENCES "teachers"("id") ON DELETE SET NULL,
    "question_text" TEXT NOT NULL,
    "question_type" VARCHAR(50) NOT NULL DEFAULT 'SINGLE_CHOICE',
    "marks" DECIMAL(6, 2) NOT NULL DEFAULT 1.00,
    "negative_marks" DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    "explanation" TEXT,
    "difficulty" VARCHAR(50) NOT NULL DEFAULT 'MEDIUM',
    "options" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "correct_answer" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "deleted_at" TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS "idx_qbank_academy_course_subject" ON "question_bank_questions"("academy_id", "course_id", "subject_id");

-- 2. Live Exams
CREATE TABLE IF NOT EXISTS "live_exams" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL REFERENCES "academies"("id") ON DELETE CASCADE,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "course_id" UUID NOT NULL REFERENCES "courses"("id") ON DELETE CASCADE,
    "subject_id" UUID NOT NULL REFERENCES "subjects"("id") ON DELETE CASCADE,
    "teacher_id" UUID REFERENCES "teachers"("id") ON DELETE SET NULL,
    "duration_minutes" INTEGER NOT NULL DEFAULT 60,
    "total_marks" DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    "passing_marks" DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    "negative_marking_enabled" BOOLEAN NOT NULL DEFAULT FALSE,
    "default_negative_marks" DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    "start_at" TIMESTAMPTZ NOT NULL,
    "end_at" TIMESTAMPTZ NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'DRAFT',
    "shuffle_questions" BOOLEAN NOT NULL DEFAULT FALSE,
    "shuffle_options" BOOLEAN NOT NULL DEFAULT FALSE,
    "allow_question_review" BOOLEAN NOT NULL DEFAULT TRUE,
    "max_attempts" INTEGER NOT NULL DEFAULT 1,
    "show_result_after_submit" BOOLEAN NOT NULL DEFAULT TRUE,
    "show_correct_answers_after_exam" BOOLEAN NOT NULL DEFAULT TRUE,
    "published_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "deleted_at" TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS "idx_live_exams_academy_status" ON "live_exams"("academy_id", "status");
CREATE INDEX IF NOT EXISTS "idx_live_exams_academy_dates" ON "live_exams"("academy_id", "start_at", "end_at");

-- 3. Live Exam Batches
CREATE TABLE IF NOT EXISTS "live_exam_batches" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL REFERENCES "academies"("id") ON DELETE CASCADE,
    "live_exam_id" UUID NOT NULL REFERENCES "live_exams"("id") ON DELETE CASCADE,
    "batch_id" UUID NOT NULL REFERENCES "batches"("id") ON DELETE CASCADE,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "deleted_at" TIMESTAMPTZ,
    CONSTRAINT "uq_live_exam_batch" UNIQUE ("live_exam_id", "batch_id")
);

CREATE INDEX IF NOT EXISTS "idx_live_exam_batches_academy_batch" ON "live_exam_batches"("academy_id", "batch_id");

-- 4. Live Exam Questions
CREATE TABLE IF NOT EXISTS "live_exam_questions" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL REFERENCES "academies"("id") ON DELETE CASCADE,
    "live_exam_id" UUID NOT NULL REFERENCES "live_exams"("id") ON DELETE CASCADE,
    "question_id" UUID NOT NULL REFERENCES "question_bank_questions"("id") ON DELETE CASCADE,
    "question_order" INTEGER NOT NULL DEFAULT 1,
    "marks_override" DECIMAL(6, 2),
    "negative_marks_override" DECIMAL(6, 2),
    "section" VARCHAR(100),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "deleted_at" TIMESTAMPTZ,
    CONSTRAINT "uq_live_exam_question" UNIQUE ("live_exam_id", "question_id")
);

CREATE INDEX IF NOT EXISTS "idx_live_exam_questions_academy_exam" ON "live_exam_questions"("academy_id", "live_exam_id");

-- 5. Live Exam Attempts
CREATE TABLE IF NOT EXISTS "live_exam_attempts" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL REFERENCES "academies"("id") ON DELETE CASCADE,
    "live_exam_id" UUID NOT NULL REFERENCES "live_exams"("id") ON DELETE CASCADE,
    "student_id" UUID NOT NULL REFERENCES "students"("id") ON DELETE CASCADE,
    "attempt_number" INTEGER NOT NULL DEFAULT 1,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "expires_at" TIMESTAMPTZ NOT NULL,
    "submitted_at" TIMESTAMPTZ,
    "status" VARCHAR(50) NOT NULL DEFAULT 'IN_PROGRESS',
    "score" DECIMAL(6, 2),
    "total_marks" DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    "correct_count" INTEGER NOT NULL DEFAULT 0,
    "incorrect_count" INTEGER NOT NULL DEFAULT 0,
    "unanswered_count" INTEGER NOT NULL DEFAULT 0,
    "tab_switch_count" INTEGER NOT NULL DEFAULT 0,
    "question_order" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "option_order" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "deleted_at" TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS "idx_live_exam_attempts_student" ON "live_exam_attempts"("academy_id", "live_exam_id", "student_id");
CREATE INDEX IF NOT EXISTS "idx_live_exam_attempts_status" ON "live_exam_attempts"("academy_id", "status");

-- 6. Live Exam Answers
CREATE TABLE IF NOT EXISTS "live_exam_answers" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL REFERENCES "academies"("id") ON DELETE CASCADE,
    "attempt_id" UUID NOT NULL REFERENCES "live_exam_attempts"("id") ON DELETE CASCADE,
    "question_id" UUID NOT NULL REFERENCES "question_bank_questions"("id") ON DELETE CASCADE,
    "selected_option_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "numerical_answer" DECIMAL(12, 4),
    "text_answer" TEXT,
    "marked_for_review" BOOLEAN NOT NULL DEFAULT FALSE,
    "is_correct" BOOLEAN,
    "marks_awarded" DECIMAL(6, 2),
    "answered_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "deleted_at" TIMESTAMPTZ,
    CONSTRAINT "uq_live_exam_attempt_answer" UNIQUE ("attempt_id", "question_id")
);

CREATE INDEX IF NOT EXISTS "idx_live_exam_answers_attempt" ON "live_exam_answers"("academy_id", "attempt_id");
