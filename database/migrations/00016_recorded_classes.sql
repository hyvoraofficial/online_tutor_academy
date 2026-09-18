-- ============================================================================
-- Migration: 00016_recorded_classes.sql
-- Description: Provision Recorded Classes, Resources, and Watch Progress with tenant isolation
-- ============================================================================

-- 1. Create recorded_classes table
CREATE TABLE IF NOT EXISTS recorded_classes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    batch_id UUID NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    live_class_id UUID REFERENCES live_classes(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    chapter VARCHAR(255),
    topic VARCHAR(255),
    video_source VARCHAR(50) NOT NULL DEFAULT 'upload',
    video_url VARCHAR(1024),
    storage_path VARCHAR(512),
    media_file_id UUID REFERENCES media_files(id) ON DELETE SET NULL,
    thumbnail_url VARCHAR(1024),
    thumbnail_id UUID REFERENCES media_files(id) ON DELETE SET NULL,
    duration_seconds INT NOT NULL DEFAULT 0,
    status VARCHAR(50) NOT NULL DEFAULT 'draft',
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- 2. Create recorded_class_resources table
CREATE TABLE IF NOT EXISTS recorded_class_resources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    recorded_class_id UUID NOT NULL REFERENCES recorded_classes(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    resource_type VARCHAR(50) NOT NULL DEFAULT 'pdf',
    url VARCHAR(1024),
    media_file_id UUID REFERENCES media_files(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- 3. Create recorded_class_progress table
CREATE TABLE IF NOT EXISTS recorded_class_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE CASCADE,
    recorded_class_id UUID NOT NULL REFERENCES recorded_classes(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    last_position_seconds INT NOT NULL DEFAULT 0,
    watched_seconds INT NOT NULL DEFAULT 0,
    progress_percentage DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at TIMESTAMPTZ,
    last_watched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    CONSTRAINT uq_recorded_class_student_progress UNIQUE (recorded_class_id, student_id)
);

-- 4. Create performance indexing for high-frequency queries
CREATE INDEX IF NOT EXISTS idx_recorded_classes_academy ON recorded_classes(academy_id);
CREATE INDEX IF NOT EXISTS idx_recorded_classes_course ON recorded_classes(course_id);
CREATE INDEX IF NOT EXISTS idx_recorded_classes_batch ON recorded_classes(batch_id);
CREATE INDEX IF NOT EXISTS idx_recorded_classes_subject ON recorded_classes(subject_id);
CREATE INDEX IF NOT EXISTS idx_recorded_classes_teacher ON recorded_classes(teacher_id);
CREATE INDEX IF NOT EXISTS idx_recorded_classes_live_class ON recorded_classes(live_class_id);
CREATE INDEX IF NOT EXISTS idx_recorded_classes_status ON recorded_classes(status);
CREATE INDEX IF NOT EXISTS idx_recorded_classes_deleted ON recorded_classes(deleted_at);

CREATE INDEX IF NOT EXISTS idx_recorded_class_resources_academy ON recorded_class_resources(academy_id);
CREATE INDEX IF NOT EXISTS idx_recorded_class_resources_class ON recorded_class_resources(recorded_class_id);

CREATE INDEX IF NOT EXISTS idx_recorded_class_progress_academy ON recorded_class_progress(academy_id);
CREATE INDEX IF NOT EXISTS idx_recorded_class_progress_class ON recorded_class_progress(recorded_class_id);
CREATE INDEX IF NOT EXISTS idx_recorded_class_progress_student ON recorded_class_progress(student_id);
