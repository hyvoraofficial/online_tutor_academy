-- ============================================================================
-- Migration: 00015_live_classes.sql
-- Description: Provision Live Classes and Attendance tables with full tenant isolation
-- ============================================================================

-- 1. Create live_classes table
CREATE TABLE IF NOT EXISTS live_classes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    batch_id UUID NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    scheduled_start_time TIMESTAMPTZ NOT NULL,
    scheduled_end_time TIMESTAMPTZ,
    actual_start_time TIMESTAMPTZ,
    actual_end_time TIMESTAMPTZ,
    status VARCHAR(50) NOT NULL DEFAULT 'scheduled',
    meeting_provider VARCHAR(50) NOT NULL DEFAULT 'in_app',
    meeting_room_id VARCHAR(255),
    meeting_password VARCHAR(100),
    join_url VARCHAR(1024),
    host_url VARCHAR(1024),
    recording_url VARCHAR(1024),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- 2. Create live_class_attendances table
CREATE TABLE IF NOT EXISTS live_class_attendances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    live_class_id UUID NOT NULL REFERENCES live_classes(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    left_at TIMESTAMPTZ,
    duration_seconds INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    CONSTRAINT uq_live_class_attendance_student UNIQUE (live_class_id, student_id)
);

-- 3. Create performance indexing for high-frequency queries
CREATE INDEX IF NOT EXISTS idx_live_classes_academy ON live_classes(academy_id);
CREATE INDEX IF NOT EXISTS idx_live_classes_course ON live_classes(course_id);
CREATE INDEX IF NOT EXISTS idx_live_classes_batch ON live_classes(batch_id);
CREATE INDEX IF NOT EXISTS idx_live_classes_subject ON live_classes(subject_id);
CREATE INDEX IF NOT EXISTS idx_live_classes_teacher ON live_classes(teacher_id);
CREATE INDEX IF NOT EXISTS idx_live_classes_status ON live_classes(status);
CREATE INDEX IF NOT EXISTS idx_live_classes_scheduled_start ON live_classes(scheduled_start_time);
CREATE INDEX IF NOT EXISTS idx_live_classes_deleted ON live_classes(deleted_at);

CREATE INDEX IF NOT EXISTS idx_live_class_attendances_academy ON live_class_attendances(academy_id);
CREATE INDEX IF NOT EXISTS idx_live_class_attendances_class ON live_class_attendances(live_class_id);
CREATE INDEX IF NOT EXISTS idx_live_class_attendances_student ON live_class_attendances(student_id);
