-- ============================================================================
-- Migration 00020: Non-Destructive Schema Alignment, Indexes & Ledger Guards
-- ============================================================================
-- Status: PREPARED ONLY — NOT applied to any deployed database.
-- Policy: Strictly additive/non-destructive. Zero DROP TABLE, TRUNCATE, or
--         column drops. Safe to run idempotently against an existing DB.
-- Canonical migration directory: database/migrations/
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Create the 8 Prisma models missing from earlier SQL migrations
CREATE TABLE IF NOT EXISTS branches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(20),
    contact_number VARCHAR(50),
    email VARCHAR(255),
    manager_id UUID,
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    plan_name VARCHAR(100) NOT NULL,
    price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    billing_cycle VARCHAR(50) NOT NULL DEFAULT 'monthly',
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    starts_at TIMESTAMP WITH TIME ZONE NOT NULL,
    ends_at TIMESTAMP WITH TIME ZONE NOT NULL,
    trial_ends_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS teacher_leaves (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    leave_type VARCHAR(50) NOT NULL,
    starts_at DATE NOT NULL,
    ends_at DATE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    reason TEXT,
    approved_by_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS teacher_attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'present',
    remarks VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT uq_teacher_attendance UNIQUE (teacher_id, date)
);

CREATE TABLE IF NOT EXISTS teacher_subjects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    batch_id UUID NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
    teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS attendance_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    attendance_id UUID NOT NULL REFERENCES attendance(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL DEFAULT 'present',
    remarks VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS notification_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    subject VARCHAR(255),
    body TEXT NOT NULL,
    type VARCHAR(50) NOT NULL DEFAULT 'in_app',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS login_activities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    attempted_email VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- 2. Add missing non-destructive columns on existing tables (IF NOT EXISTS)
ALTER TABLE users ADD COLUMN IF NOT EXISTS initial_password TEXT; -- DEPRECATED: plaintext no longer used or populated
ALTER TABLE users ADD COLUMN IF NOT EXISTS refresh_token TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_token VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_email_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_default_password BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_password_token VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_password_expires TIMESTAMP WITH TIME ZONE;

ALTER TABLE students ADD COLUMN IF NOT EXISTS branch_id UUID;
ALTER TABLE students ADD COLUMN IF NOT EXISTS course_id UUID;
ALTER TABLE students ADD COLUMN IF NOT EXISTS batch_id UUID;
ALTER TABLE students ADD COLUMN IF NOT EXISTS father_name VARCHAR(255);
ALTER TABLE students ADD COLUMN IF NOT EXISTS mother_name VARCHAR(255);
ALTER TABLE students ADD COLUMN IF NOT EXISTS roll_number VARCHAR(50);
ALTER TABLE students ADD COLUMN IF NOT EXISTS fee_plan VARCHAR(255);
ALTER TABLE students ADD COLUMN IF NOT EXISTS student_photo_id UUID;
ALTER TABLE students ADD COLUMN IF NOT EXISTS aadhaar_id UUID;
ALTER TABLE students ADD COLUMN IF NOT EXISTS previous_marks_card_id UUID;

ALTER TABLE teachers ADD COLUMN IF NOT EXISTS branch_id UUID;
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS employee_number VARCHAR(100);
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS designation VARCHAR(100);
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS salary_structure JSONB DEFAULT '{}'::jsonb;
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS status VARCHAR(50) NOT NULL DEFAULT 'active';

ALTER TABLE courses ADD COLUMN IF NOT EXISTS branch_id UUID;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS syllabus_id UUID;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS status VARCHAR(50) NOT NULL DEFAULT 'active';
ALTER TABLE courses ADD COLUMN IF NOT EXISTS duration VARCHAR(100);

ALTER TABLE subjects ADD COLUMN IF NOT EXISTS course_id UUID;
ALTER TABLE subjects ADD COLUMN IF NOT EXISTS subject_type VARCHAR(50) NOT NULL DEFAULT 'theory';
ALTER TABLE subjects ADD COLUMN IF NOT EXISTS status VARCHAR(50) NOT NULL DEFAULT 'active';

ALTER TABLE batches ADD COLUMN IF NOT EXISTS branch_id UUID;
ALTER TABLE batches ADD COLUMN IF NOT EXISTS code VARCHAR(50);
ALTER TABLE batches ADD COLUMN IF NOT EXISTS capacity INT;

ALTER TABLE attendance ADD COLUMN IF NOT EXISTS subject_id UUID;
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS teacher_id UUID;

ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS material_type VARCHAR(50);
ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS url TEXT;

-- 3. Align CHECK constraints with application DTOs (non-destructive)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'fee_structures' AND constraint_name = 'fee_structures_frequency_check'
    ) THEN
        ALTER TABLE fee_structures DROP CONSTRAINT fee_structures_frequency_check;
    END IF;
    ALTER TABLE fee_structures
        ADD CONSTRAINT fee_structures_frequency_check
        CHECK (frequency IN ('one_time', 'monthly', 'term', 'quarterly', 'semi_annual', 'annual', 'yearly'));
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'notifications' AND constraint_name = 'notifications_type_check'
    ) THEN
        ALTER TABLE notifications DROP CONSTRAINT notifications_type_check;
    END IF;
    ALTER TABLE notifications
        ADD CONSTRAINT notifications_type_check
        CHECK (type IN ('email', 'sms', 'push', 'in_app', 'whatsapp'));
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- 4. Multi-tenant & foreign-key performance indexes (IF NOT EXISTS)
CREATE INDEX IF NOT EXISTS idx_branches_academy_active ON branches(academy_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_subscriptions_academy_status ON subscriptions(academy_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_academy_status ON users(academy_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_students_academy_branch_course_batch ON students(academy_id, branch_id, course_id, batch_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_teachers_academy_branch ON teachers(academy_id, branch_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_courses_academy_branch ON courses(academy_id, branch_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_subjects_academy_course ON subjects(academy_id, course_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_batches_academy_branch_course ON batches(academy_id, branch_id, course_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_attendance_records_attendance_student ON attendance_records(academy_id, attendance_id, student_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_fee_allocations_academy_student_status ON fee_allocations(academy_id, student_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_fee_allocations_academy_due_date ON fee_allocations(academy_id, due_date) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_payments_academy_date ON payments(academy_id, payment_date) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_payment_transactions_academy_status ON payment_transactions(academy_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_academy_user_status ON notifications(academy_id, user_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_media_files_academy_uploader ON media_files(academy_id, uploaded_by) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_dashboard_cache_lookup ON dashboard_cache(academy_id, metric_key, dimension, dimension_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_login_activities_email_created ON login_activities(attempted_email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_teacher_subjects_lookup ON teacher_subjects(academy_id, teacher_id, course_id, batch_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_teacher_leaves_academy_teacher ON teacher_leaves(academy_id, teacher_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_gallery_albums_academy ON gallery_albums(academy_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_gallery_images_album ON gallery_images(academy_id, album_id) WHERE deleted_at IS NULL;

-- 5. Enable RLS on the newly aligned tables (service_role / owner bypasses RLS)
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_leaves ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_activities ENABLE ROW LEVEL SECURITY;

-- 6. Guard updated_at triggers (create only if missing)
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'branches', 'subscriptions', 'teacher_leaves', 'teacher_attendance',
        'teacher_subjects', 'attendance_records', 'notification_templates'
    ]
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_trigger WHERE tgname = format('update_%s_updated_at', tbl)
        ) THEN
            EXECUTE format(
                'CREATE TRIGGER update_%s_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();',
                tbl, tbl
            );
        END IF;
    END LOOP;
END $$;
