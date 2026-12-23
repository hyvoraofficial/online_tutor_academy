-- =========================================================================
-- Migration 00021: ScholarB Academy — Online Tutoring Platform Schema
-- Covers BR-01 through BR-16. Strictly additive & idempotent.
-- Monetary amounts: BIGINT minor units + ISO-4217 currency.
-- Tutoring credits: INTEGER minutes (no floating point arithmetic).
-- =========================================================================

-- Additive columns on existing core tables
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
  ADD COLUMN IF NOT EXISTS "preferred_locale" VARCHAR(16) NOT NULL DEFAULT 'en';

ALTER TABLE "academy_settings"
  ADD COLUMN IF NOT EXISTS "supported_currencies" JSONB,
  ADD COLUMN IF NOT EXISTS "app_mode" VARCHAR(30) NOT NULL DEFAULT 'demo',
  ADD COLUMN IF NOT EXISTS "encrypted_secrets" TEXT;

ALTER TABLE "students"
  ADD COLUMN IF NOT EXISTS "grade" VARCHAR(50),
  ADD COLUMN IF NOT EXISTS "curriculum" VARCHAR(100),
  ADD COLUMN IF NOT EXISTS "school_name" VARCHAR(255),
  ADD COLUMN IF NOT EXISTS "country" VARCHAR(100),
  ADD COLUMN IF NOT EXISTS "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
  ADD COLUMN IF NOT EXISTS "learning_objectives" TEXT,
  ADD COLUMN IF NOT EXISTS "academic_challenges" TEXT,
  ADD COLUMN IF NOT EXISTS "learning_preferences" JSONB,
  ADD COLUMN IF NOT EXISTS "minor_consent_status" VARCHAR(50) NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS "student_status" VARCHAR(50) NOT NULL DEFAULT 'active';

ALTER TABLE "teachers"
  ADD COLUMN IF NOT EXISTS "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
  ADD COLUMN IF NOT EXISTS "verification_status" VARCHAR(50) NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS "verified_by_id" UUID,
  ADD COLUMN IF NOT EXISTS "verified_at" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "onboarding_status" VARCHAR(50) NOT NULL DEFAULT 'invited';

ALTER TABLE "fee_allocations"
  ADD COLUMN IF NOT EXISTS "currency" VARCHAR(3) NOT NULL DEFAULT 'USD';

ALTER TABLE "live_classes"
  ADD COLUMN IF NOT EXISTS "session_type" VARCHAR(50) NOT NULL DEFAULT 'regular',
  ADD COLUMN IF NOT EXISTS "origin_timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC';

-- New ScholarB tables


-- CreateTable
CREATE TABLE IF NOT EXISTS "lead_sources" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(60) NOT NULL,
    "channel" VARCHAR(50) NOT NULL DEFAULT 'website',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "lead_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "leads" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "lead_source_id" UUID,
    "assigned_to_id" UUID,
    "lead_number" VARCHAR(60) NOT NULL,
    "enquiry_type" VARCHAR(50) NOT NULL DEFAULT 'parent_admission',
    "status" VARCHAR(50) NOT NULL DEFAULT 'new_enquiry',
    "priority" VARCHAR(30) NOT NULL DEFAULT 'normal',
    "parent_name" VARCHAR(255),
    "contact_name" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(50),
    "preferred_channel" VARCHAR(40) NOT NULL DEFAULT 'email',
    "student_name" VARCHAR(255),
    "student_grade" VARCHAR(50),
    "curriculum" VARCHAR(100),
    "country" VARCHAR(100),
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "required_subjects" JSONB NOT NULL DEFAULT '[]',
    "academic_concerns" TEXT,
    "preferred_timings" TEXT,
    "tutor_preferences" TEXT,
    "notes" TEXT,
    "lost_reason" TEXT,
    "next_follow_up_at" TIMESTAMPTZ,
    "duplicate_of_lead_id" UUID,
    "parent_profile_id" UUID,
    "converted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "lead_activities" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "actor_id" UUID,
    "type" VARCHAR(60) NOT NULL,
    "summary" TEXT NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "lead_follow_ups" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "assigned_to_id" UUID,
    "due_at" TIMESTAMPTZ NOT NULL,
    "channel" VARCHAR(40) NOT NULL DEFAULT 'phone',
    "note" TEXT NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'pending',
    "outcome" TEXT,
    "completed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "lead_follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_applications" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "lead_id" UUID,
    "application_number" VARCHAR(60) NOT NULL,
    "coordinator_id" UUID,
    "status" VARCHAR(50) NOT NULL DEFAULT 'application_received',
    "student_first_name" VARCHAR(150) NOT NULL,
    "student_last_name" VARCHAR(150) NOT NULL,
    "student_email" VARCHAR(255),
    "student_dob" DATE,
    "grade" VARCHAR(50),
    "curriculum" VARCHAR(100),
    "school_name" VARCHAR(255),
    "country" VARCHAR(100),
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "parent_name" VARCHAR(255) NOT NULL,
    "parent_email" VARCHAR(255) NOT NULL,
    "parent_phone" VARCHAR(50) NOT NULL,
    "subject_requirements" JSONB NOT NULL DEFAULT '[]',
    "learning_objectives" TEXT,
    "academic_challenges" TEXT,
    "preferred_schedule" TEXT,
    "tutor_preferences" TEXT,
    "supporting_documents" JSONB NOT NULL DEFAULT '[]',
    "selected_package_id" UUID,
    "enrolled_student_id" UUID,
    "decision_notes" TEXT,
    "approved_at" TIMESTAMPTZ,
    "enrolled_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "admission_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "admission_status_history" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "application_id" UUID NOT NULL,
    "from_status" VARCHAR(50),
    "to_status" VARCHAR(50) NOT NULL,
    "changed_by_id" UUID,
    "note" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "consultation_bookings" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "lead_id" UUID,
    "coordinator_id" UUID,
    "scheduled_start_at" TIMESTAMPTZ NOT NULL,
    "duration_minutes" INTEGER NOT NULL DEFAULT 15,
    "origin_timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "status" VARCHAR(40) NOT NULL DEFAULT 'scheduled',
    "meeting_url" VARCHAR(1024),
    "parent_expectation" TEXT,
    "notes" TEXT,
    "outcome" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "consultation_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "demo_bookings" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "lead_id" UUID,
    "student_id" UUID,
    "subject_id" UUID,
    "tutor_id" UUID,
    "student_name" VARCHAR(255) NOT NULL,
    "parent_name" VARCHAR(255) NOT NULL,
    "parent_email" VARCHAR(255) NOT NULL,
    "parent_phone" VARCHAR(50),
    "grade" VARCHAR(50),
    "curriculum" VARCHAR(100),
    "scheduled_start_at" TIMESTAMPTZ NOT NULL,
    "scheduled_end_at" TIMESTAMPTZ NOT NULL,
    "duration_minutes" INTEGER NOT NULL DEFAULT 30,
    "origin_timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "meeting_url" VARCHAR(1024),
    "meeting_room_id" VARCHAR(255),
    "status" VARCHAR(40) NOT NULL DEFAULT 'requested',
    "attendance_status" VARCHAR(40),
    "cancel_reason" TEXT,
    "converted_app_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "demo_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "demo_feedback" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "demo_booking_id" UUID NOT NULL,
    "author_role" VARCHAR(30) NOT NULL,
    "author_user_id" UUID,
    "rating" INTEGER,
    "comments" TEXT,
    "recommended_plan" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "demo_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "parent_profiles" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "full_name" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(50),
    "country" VARCHAR(100),
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "preferred_channel" VARCHAR(40) NOT NULL DEFAULT 'email',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "parent_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "parent_student_links" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "parent_profile_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "relationship" VARCHAR(50) NOT NULL DEFAULT 'parent',
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "status" VARCHAR(30) NOT NULL DEFAULT 'active',
    "verified_by_id" UUID,
    "verified_at" TIMESTAMPTZ,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "parent_student_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "guardian_permissions" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "link_id" UUID NOT NULL,
    "permission_code" VARCHAR(80) NOT NULL,
    "allowed" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guardian_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tutor_profiles" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "bio" TEXT,
    "experience_years" INTEGER NOT NULL DEFAULT 0,
    "languages" JSONB NOT NULL DEFAULT '["English"]',
    "curricula" JSONB NOT NULL DEFAULT '[]',
    "grade_levels" JSONB NOT NULL DEFAULT '[]',
    "country" VARCHAR(100),
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "max_weekly_minutes" INTEGER NOT NULL DEFAULT 1800,
    "rating_average" DECIMAL(3,2) NOT NULL DEFAULT 0.00,
    "rating_count" INTEGER NOT NULL DEFAULT 0,
    "background_verified" BOOLEAN NOT NULL DEFAULT false,
    "assessment_passed" BOOLEAN NOT NULL DEFAULT false,
    "mock_demo_passed" BOOLEAN NOT NULL DEFAULT false,
    "contract_ref" VARCHAR(150),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "tutor_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tutor_expertise" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "grade_level" VARCHAR(50) NOT NULL DEFAULT 'all',
    "curriculum" VARCHAR(80) NOT NULL DEFAULT 'general',
    "proficiency" VARCHAR(40) NOT NULL DEFAULT 'expert',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "tutor_expertise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tutor_qualifications" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "institution" VARCHAR(255),
    "year_completed" INTEGER,
    "document_media_id" UUID,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verified_by_id" UUID,
    "verified_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "tutor_qualifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tutor_availability" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "start_time" VARCHAR(10) NOT NULL,
    "end_time" VARCHAR(10) NOT NULL,
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "is_recurring" BOOLEAN NOT NULL DEFAULT true,
    "specific_date" DATE,
    "is_blocked" BOOLEAN NOT NULL DEFAULT false,
    "note" VARCHAR(255),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "tutor_availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tutor_allocations" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "allocation_type" VARCHAR(40) NOT NULL DEFAULT 'primary',
    "status" VARCHAR(40) NOT NULL DEFAULT 'active',
    "match_score" INTEGER,
    "match_reasons" JSONB NOT NULL DEFAULT '[]',
    "reason" TEXT,
    "assigned_by_id" UUID,
    "starts_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ends_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "tutor_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tutor_allocation_history" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "allocation_id" UUID NOT NULL,
    "action" VARCHAR(50) NOT NULL,
    "from_teacher_id" UUID,
    "to_teacher_id" UUID,
    "changed_by_id" UUID,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tutor_allocation_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "recurring_schedules" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "student_ids" JSONB NOT NULL DEFAULT '[]',
    "title" VARCHAR(255) NOT NULL,
    "session_type" VARCHAR(40) NOT NULL DEFAULT 'regular',
    "day_of_week" INTEGER NOT NULL,
    "local_start_time" VARCHAR(10) NOT NULL,
    "duration_minutes" INTEGER NOT NULL DEFAULT 60,
    "origin_timezone" VARCHAR(64) NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE,
    "status" VARCHAR(30) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "recurring_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tutoring_sessions" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "recurring_schedule_id" UUID,
    "live_class_id" UUID,
    "teacher_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "session_type" VARCHAR(40) NOT NULL DEFAULT 'regular',
    "scheduled_start_at" TIMESTAMPTZ NOT NULL,
    "scheduled_end_at" TIMESTAMPTZ NOT NULL,
    "scheduled_duration_minutes" INTEGER NOT NULL DEFAULT 60,
    "actual_start_at" TIMESTAMPTZ,
    "actual_end_at" TIMESTAMPTZ,
    "actual_duration_minutes" INTEGER,
    "origin_timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "status" VARCHAR(40) NOT NULL DEFAULT 'scheduled',
    "meeting_provider" VARCHAR(40) NOT NULL DEFAULT 'jitsi',
    "meeting_room_id" VARCHAR(255),
    "meeting_url" VARCHAR(1024),
    "completion_idempotency_key" VARCHAR(120),
    "completed_by_id" UUID,
    "completed_at" TIMESTAMPTZ,
    "cancel_reason" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "tutoring_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "session_participants" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "session_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "student_package_id" UUID,
    "role" VARCHAR(30) NOT NULL DEFAULT 'student',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "schedule_exceptions" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "teacher_id" UUID,
    "exception_type" VARCHAR(40) NOT NULL DEFAULT 'holiday',
    "title" VARCHAR(255) NOT NULL,
    "starts_at" TIMESTAMPTZ NOT NULL,
    "ends_at" TIMESTAMPTZ NOT NULL,
    "origin_timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "schedule_exceptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "session_attendance" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "session_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "participant_role" VARCHAR(30) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'present',
    "joined_at" TIMESTAMPTZ,
    "left_at" TIMESTAMPTZ,
    "duration_minutes" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "session_feedback" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "session_id" UUID NOT NULL,
    "author_user_id" UUID NOT NULL,
    "author_role" VARCHAR(30) NOT NULL,
    "rating" INTEGER,
    "comments" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "reschedule_requests" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "requested_by_id" UUID NOT NULL,
    "proposed_start_at" TIMESTAMPTZ NOT NULL,
    "proposed_timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "reason" TEXT,
    "status" VARCHAR(30) NOT NULL DEFAULT 'pending',
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reschedule_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tutoring_packages" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "package_type" VARCHAR(40) NOT NULL DEFAULT 'hourly',
    "eligible_subject_ids" JSONB NOT NULL DEFAULT '[]',
    "included_minutes" INTEGER NOT NULL,
    "included_sessions" INTEGER,
    "default_session_mins" INTEGER NOT NULL DEFAULT 60,
    "validity_days" INTEGER NOT NULL DEFAULT 90,
    "allow_partial_minutes" BOOLEAN NOT NULL DEFAULT true,
    "allow_carry_forward" BOOLEAN NOT NULL DEFAULT false,
    "allow_overdraft" BOOLEAN NOT NULL DEFAULT false,
    "cancellation_policy" TEXT,
    "refund_policy" TEXT,
    "renewal_policy" TEXT,
    "status" VARCHAR(30) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "tutoring_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "package_prices" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "package_id" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "tax_rate_bps" INTEGER NOT NULL DEFAULT 0,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "package_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "student_packages" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "package_id" UUID NOT NULL,
    "purchased_minutes" INTEGER NOT NULL,
    "consumed_minutes" INTEGER NOT NULL DEFAULT 0,
    "remaining_minutes" INTEGER NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "purchase_amount_minor" BIGINT NOT NULL,
    "purchased_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activated_at" TIMESTAMPTZ,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "student_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "credit_accounts" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "student_package_id" UUID NOT NULL,
    "balance_minutes" INTEGER NOT NULL DEFAULT 0,
    "allow_overdraft" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credit_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "credit_transactions" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "credit_account_id" UUID NOT NULL,
    "session_id" UUID,
    "transaction_type" VARCHAR(50) NOT NULL,
    "minutes_delta" INTEGER NOT NULL,
    "balance_after" INTEGER NOT NULL,
    "idempotency_key" VARCHAR(150) NOT NULL,
    "reason" TEXT NOT NULL,
    "created_by_id" UUID,
    "approved_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credit_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "package_renewals" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "student_package_id" UUID NOT NULL,
    "new_package_id" UUID,
    "added_minutes" INTEGER NOT NULL,
    "extended_until" TIMESTAMPTZ NOT NULL,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "package_renewals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "invoices" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "invoice_number" VARCHAR(80) NOT NULL,
    "student_id" UUID NOT NULL,
    "parent_profile_id" UUID,
    "student_package_id" UUID,
    "currency" VARCHAR(3) NOT NULL,
    "subtotal_minor" BIGINT NOT NULL,
    "tax_minor" BIGINT NOT NULL DEFAULT 0,
    "discount_minor" BIGINT NOT NULL DEFAULT 0,
    "total_minor" BIGINT NOT NULL,
    "paid_minor" BIGINT NOT NULL DEFAULT 0,
    "status" VARCHAR(40) NOT NULL DEFAULT 'issued',
    "issued_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "due_date" DATE NOT NULL,
    "notes" TEXT,
    "is_simulated" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "invoice_items" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "invoice_id" UUID NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_amount_minor" BIGINT NOT NULL,
    "total_amount_minor" BIGINT NOT NULL,

    CONSTRAINT "invoice_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "refunds" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "reason" TEXT NOT NULL,
    "status" VARCHAR(40) NOT NULL DEFAULT 'requested',
    "requested_by_id" UUID,
    "approved_by_id" UUID,
    "processed_at" TIMESTAMPTZ,
    "is_simulated" BOOLEAN NOT NULL DEFAULT false,
    "reference_no" VARCHAR(150),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "financial_adjustments" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "adjustment_type" VARCHAR(40) NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "reason" TEXT NOT NULL,
    "approved_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tutor_rates" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "subject_id" UUID,
    "session_type" VARCHAR(40) NOT NULL DEFAULT 'regular',
    "rate_model" VARCHAR(30) NOT NULL DEFAULT 'hourly',
    "rate_minor" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "approval_status" VARCHAR(30) NOT NULL DEFAULT 'approved',
    "approved_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "tutor_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tutor_earnings" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "applied_rate_id" UUID,
    "applied_rate_model" VARCHAR(30) NOT NULL,
    "applied_rate_minor" BIGINT NOT NULL,
    "billable_minutes" INTEGER NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'pending',
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ,
    "paid_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tutor_earnings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "payroll_runs" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "run_number" VARCHAR(60) NOT NULL,
    "period_start" DATE NOT NULL,
    "period_end" DATE NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "total_minor" BIGINT NOT NULL DEFAULT 0,
    "status" VARCHAR(30) NOT NULL DEFAULT 'draft',
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ,
    "paid_at" TIMESTAMPTZ,
    "payment_ref" VARCHAR(150),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payroll_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "payroll_items" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "payroll_run_id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "earning_id" UUID,
    "base_minor" BIGINT NOT NULL,
    "adjustment_minor" BIGINT NOT NULL DEFAULT 0,
    "net_minor" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payroll_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "compensation_adjustments" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "payroll_item_id" UUID NOT NULL,
    "type" VARCHAR(30) NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "reason" TEXT NOT NULL,
    "approved_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compensation_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "learning_plans" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "baseline_level" VARCHAR(100),
    "target_level" VARCHAR(100),
    "review_date" DATE,
    "status" VARCHAR(30) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "learning_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "learning_objectives" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "learning_plan_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "progress_percent" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(30) NOT NULL DEFAULT 'in_progress',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "learning_objectives_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "academic_milestones" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "learning_plan_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "target_date" DATE,
    "achieved_at" TIMESTAMPTZ,
    "status" VARCHAR(30) NOT NULL DEFAULT 'pending',
    "evidence" TEXT,

    CONSTRAINT "academic_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "session_academic_notes" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "session_id" UUID NOT NULL,
    "topics_covered" TEXT,
    "objectives_met" TEXT,
    "participation" VARCHAR(40),
    "understanding" VARCHAR(40),
    "strengths" TEXT,
    "improvements" TEXT,
    "homework_assigned" TEXT,
    "next_steps" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_academic_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "student_progress_records" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "student_id" UUID NOT NULL,
    "subject_id" UUID,
    "metric_type" VARCHAR(50) NOT NULL,
    "score_value" DECIMAL(6,2) NOT NULL,
    "max_value" DECIMAL(6,2) NOT NULL DEFAULT 100.00,
    "source_ref" VARCHAR(150),
    "recorded_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_progress_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "progress_reports" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "period_type" VARCHAR(30) NOT NULL DEFAULT 'monthly',
    "period_start" DATE NOT NULL,
    "period_end" DATE NOT NULL,
    "summary_data" JSONB NOT NULL,
    "tutor_notes" TEXT,
    "shared_at" TIMESTAMPTZ,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "progress_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "conversations" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "subject" VARCHAR(255),
    "category" VARCHAR(50) NOT NULL DEFAULT 'general',
    "participant_ids" JSONB NOT NULL DEFAULT '[]',
    "student_id" UUID,
    "last_message_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "messages" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "conversation_id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "read_by_ids" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "communication_preferences" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "user_id" UUID NOT NULL,
    "email_enabled" BOOLEAN NOT NULL DEFAULT true,
    "sms_enabled" BOOLEAN NOT NULL DEFAULT false,
    "whatsapp_enabled" BOOLEAN NOT NULL DEFAULT false,
    "in_app_enabled" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "communication_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "communication_logs" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "recipient_id" UUID,
    "recipient" VARCHAR(255) NOT NULL,
    "channel" VARCHAR(30) NOT NULL,
    "category" VARCHAR(60) NOT NULL DEFAULT 'general',
    "subject" VARCHAR(255),
    "body_preview" TEXT,
    "status" VARCHAR(30) NOT NULL DEFAULT 'queued',
    "is_simulated" BOOLEAN NOT NULL DEFAULT false,
    "error" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "communication_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "support_tickets" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "ticket_number" VARCHAR(60) NOT NULL,
    "raised_by_id" UUID NOT NULL,
    "assigned_to_id" UUID,
    "student_id" UUID,
    "category" VARCHAR(50) NOT NULL DEFAULT 'general',
    "priority" VARCHAR(30) NOT NULL DEFAULT 'normal',
    "status" VARCHAR(30) NOT NULL DEFAULT 'open',
    "subject" VARCHAR(255) NOT NULL,
    "description" TEXT NOT NULL,
    "rating" INTEGER,
    "feedback" TEXT,
    "resolved_at" TIMESTAMPTZ,
    "closed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ticket_activities" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "ticket_id" UUID NOT NULL,
    "actor_id" UUID,
    "action" VARCHAR(80) NOT NULL,
    "detail" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ticket_messages" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "ticket_id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "is_internal" BOOLEAN NOT NULL DEFAULT false,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ticket_attachments" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "ticket_id" UUID NOT NULL,
    "media_id" UUID,
    "file_name" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "automation_rules" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "category" VARCHAR(50) NOT NULL DEFAULT 'operations',
    "trigger_type" VARCHAR(80) NOT NULL,
    "conditions" JSONB NOT NULL DEFAULT '{}',
    "action_type" VARCHAR(80) NOT NULL,
    "action_config" JSONB NOT NULL DEFAULT '{}',
    "schedule_cron" VARCHAR(80),
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "requires_approval" BOOLEAN NOT NULL DEFAULT false,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "last_run_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "automation_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "automation_executions" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "rule_id" UUID NOT NULL,
    "idempotency_key" VARCHAR(180) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'queued',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "result" JSONB,
    "error" TEXT,
    "started_at" TIMESTAMPTZ,
    "finished_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "automation_executions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "scheduled_tasks" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "task_type" VARCHAR(80) NOT NULL,
    "entity_type" VARCHAR(60),
    "entity_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "assigned_to_id" UUID,
    "due_at" TIMESTAMPTZ NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'pending',
    "payload" JSONB NOT NULL DEFAULT '{}',
    "idempotency_key" VARCHAR(180),
    "completed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scheduled_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "integration_configs" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "provider_type" VARCHAR(50) NOT NULL,
    "provider_name" VARCHAR(80) NOT NULL,
    "mode" VARCHAR(30) NOT NULL DEFAULT 'demo',
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "public_config" JSONB NOT NULL DEFAULT '{}',
    "encrypted_secrets" TEXT,
    "status" VARCHAR(40) NOT NULL DEFAULT 'not_configured',
    "last_verified_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "integration_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "external_mappings" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "entity_type" VARCHAR(60) NOT NULL,
    "entity_id" UUID NOT NULL,
    "provider_name" VARCHAR(80) NOT NULL,
    "external_id" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "external_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "webhook_events" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "provider" VARCHAR(60) NOT NULL,
    "external_event_id" VARCHAR(180) NOT NULL,
    "event_type" VARCHAR(100) NOT NULL,
    "payload" JSONB NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'received',
    "processed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "audit_logs" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "actor_id" UUID,
    "action" VARCHAR(100) NOT NULL,
    "entity_type" VARCHAR(80) NOT NULL,
    "entity_id" VARCHAR(100),
    "changes" JSONB,
    "ip_address" VARCHAR(64),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "audit_logs"
  ADD COLUMN IF NOT EXISTS "actor_id" UUID,
  ADD COLUMN IF NOT EXISTS "entity_type" VARCHAR(80),
  ADD COLUMN IF NOT EXISTS "entity_id" VARCHAR(100),
  ADD COLUMN IF NOT EXISTS "changes" JSONB;

-- CreateTable
CREATE TABLE IF NOT EXISTS "security_events" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "event_type" VARCHAR(80) NOT NULL,
    "severity" VARCHAR(30) NOT NULL DEFAULT 'info',
    "actor_id" UUID,
    "detail" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "security_events_pkey" PRIMARY KEY ("id")
);

-- Indexes
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "lead_sources_academy_id_code_key" ON "lead_sources"("academy_id", "code");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "leads_academy_id_status_priority_idx" ON "leads"("academy_id", "status", "priority");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "leads_academy_id_email_idx" ON "leads"("academy_id", "email");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "leads_academy_id_next_follow_up_at_idx" ON "leads"("academy_id", "next_follow_up_at");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "leads_academy_id_lead_number_key" ON "leads"("academy_id", "lead_number");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "lead_activities_academy_id_lead_id_created_at_idx" ON "lead_activities"("academy_id", "lead_id", "created_at");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "lead_follow_ups_academy_id_status_due_at_idx" ON "lead_follow_ups"("academy_id", "status", "due_at");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "admission_applications_lead_id_key" ON "admission_applications"("lead_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "admission_applications_enrolled_student_id_key" ON "admission_applications"("enrolled_student_id");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "admission_applications_academy_id_status_idx" ON "admission_applications"("academy_id", "status");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "admission_applications_academy_id_application_number_key" ON "admission_applications"("academy_id", "application_number");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "admission_status_history_application_id_created_at_idx" ON "admission_status_history"("application_id", "created_at");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "consultation_bookings_academy_id_scheduled_start_at_status_idx" ON "consultation_bookings"("academy_id", "scheduled_start_at", "status");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "demo_bookings_academy_id_tutor_id_scheduled_start_at_idx" ON "demo_bookings"("academy_id", "tutor_id", "scheduled_start_at");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "demo_bookings_academy_id_status_idx" ON "demo_bookings"("academy_id", "status");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "parent_profiles_user_id_key" ON "parent_profiles"("user_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "parent_profiles_academy_id_email_key" ON "parent_profiles"("academy_id", "email");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "parent_student_links_academy_id_student_id_idx" ON "parent_student_links"("academy_id", "student_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "parent_student_links_parent_profile_id_student_id_key" ON "parent_student_links"("parent_profile_id", "student_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "guardian_permissions_link_id_permission_code_key" ON "guardian_permissions"("link_id", "permission_code");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "tutor_profiles_teacher_id_key" ON "tutor_profiles"("teacher_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "tutor_expertise_teacher_id_subject_id_grade_level_curriculu_key" ON "tutor_expertise"("teacher_id", "subject_id", "grade_level", "curriculum");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "tutor_availability_academy_id_teacher_id_day_of_week_idx" ON "tutor_availability"("academy_id", "teacher_id", "day_of_week");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "tutor_allocations_academy_id_student_id_status_idx" ON "tutor_allocations"("academy_id", "student_id", "status");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "tutor_allocations_academy_id_teacher_id_status_idx" ON "tutor_allocations"("academy_id", "teacher_id", "status");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "recurring_schedules_academy_id_teacher_id_status_idx" ON "recurring_schedules"("academy_id", "teacher_id", "status");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "tutoring_sessions_live_class_id_key" ON "tutoring_sessions"("live_class_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "tutoring_sessions_completion_idempotency_key_key" ON "tutoring_sessions"("completion_idempotency_key");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "tutoring_sessions_academy_id_teacher_id_scheduled_start_at_idx" ON "tutoring_sessions"("academy_id", "teacher_id", "scheduled_start_at");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "tutoring_sessions_academy_id_status_scheduled_start_at_idx" ON "tutoring_sessions"("academy_id", "status", "scheduled_start_at");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "session_participants_session_id_student_id_key" ON "session_participants"("session_id", "student_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "session_attendance_session_id_user_id_key" ON "session_attendance"("session_id", "user_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "tutoring_packages_academy_id_code_key" ON "tutoring_packages"("academy_id", "code");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "package_prices_package_id_currency_key" ON "package_prices"("package_id", "currency");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "student_packages_academy_id_student_id_status_idx" ON "student_packages"("academy_id", "student_id", "status");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "student_packages_academy_id_expires_at_status_idx" ON "student_packages"("academy_id", "expires_at", "status");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "credit_accounts_student_package_id_key" ON "credit_accounts"("student_package_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "credit_transactions_idempotency_key_key" ON "credit_transactions"("idempotency_key");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "credit_transactions_academy_id_credit_account_id_created_at_idx" ON "credit_transactions"("academy_id", "credit_account_id", "created_at");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "invoices_academy_id_status_due_date_idx" ON "invoices"("academy_id", "status", "due_date");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "invoices_academy_id_invoice_number_key" ON "invoices"("academy_id", "invoice_number");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "tutor_rates_academy_id_teacher_id_effective_from_idx" ON "tutor_rates"("academy_id", "teacher_id", "effective_from");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "tutor_earnings_academy_id_teacher_id_status_idx" ON "tutor_earnings"("academy_id", "teacher_id", "status");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "tutor_earnings_session_id_teacher_id_key" ON "tutor_earnings"("session_id", "teacher_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_runs_academy_id_run_number_key" ON "payroll_runs"("academy_id", "run_number");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "payroll_items_earning_id_key" ON "payroll_items"("earning_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "session_academic_notes_session_id_key" ON "session_academic_notes"("session_id");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "student_progress_records_student_id_recorded_at_idx" ON "student_progress_records"("student_id", "recorded_at");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "messages_conversation_id_created_at_idx" ON "messages"("conversation_id", "created_at");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "communication_preferences_user_id_key" ON "communication_preferences"("user_id");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "communication_logs_academy_id_channel_status_idx" ON "communication_logs"("academy_id", "channel", "status");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "support_tickets_academy_id_status_priority_idx" ON "support_tickets"("academy_id", "status", "priority");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "support_tickets_academy_id_ticket_number_key" ON "support_tickets"("academy_id", "ticket_number");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "automation_executions_idempotency_key_key" ON "automation_executions"("idempotency_key");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "automation_executions_academy_id_status_created_at_idx" ON "automation_executions"("academy_id", "status", "created_at");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "scheduled_tasks_idempotency_key_key" ON "scheduled_tasks"("idempotency_key");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "scheduled_tasks_academy_id_status_due_at_idx" ON "scheduled_tasks"("academy_id", "status", "due_at");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "integration_configs_academy_id_provider_type_provider_name_key" ON "integration_configs"("academy_id", "provider_type", "provider_name");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "external_mappings_provider_name_entity_type_external_id_key" ON "external_mappings"("provider_name", "entity_type", "external_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "webhook_events_provider_external_event_id_key" ON "webhook_events"("provider", "external_event_id");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "audit_logs_academy_id_entity_type_created_at_idx" ON "audit_logs"("academy_id", "entity_type", "created_at");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "security_events_academy_id_severity_created_at_idx" ON "security_events"("academy_id", "severity", "created_at");

-- Foreign Keys (idempotent)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lead_sources_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "lead_sources" ADD CONSTRAINT "lead_sources_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leads_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leads_lead_source_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_lead_source_id_fkey" FOREIGN KEY ("lead_source_id") REFERENCES "lead_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leads_assigned_to_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leads_parent_profile_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_parent_profile_id_fkey" FOREIGN KEY ("parent_profile_id") REFERENCES "parent_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lead_activities_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "lead_activities" ADD CONSTRAINT "lead_activities_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lead_activities_lead_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "lead_activities" ADD CONSTRAINT "lead_activities_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lead_follow_ups_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "lead_follow_ups" ADD CONSTRAINT "lead_follow_ups_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lead_follow_ups_lead_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "lead_follow_ups" ADD CONSTRAINT "lead_follow_ups_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'admission_applications_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "admission_applications" ADD CONSTRAINT "admission_applications_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'admission_applications_lead_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "admission_applications" ADD CONSTRAINT "admission_applications_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'admission_applications_enrolled_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "admission_applications" ADD CONSTRAINT "admission_applications_enrolled_student_id_fkey" FOREIGN KEY ("enrolled_student_id") REFERENCES "students"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'admission_status_history_application_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "admission_status_history" ADD CONSTRAINT "admission_status_history_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "admission_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'consultation_bookings_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "consultation_bookings" ADD CONSTRAINT "consultation_bookings_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'consultation_bookings_lead_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "consultation_bookings" ADD CONSTRAINT "consultation_bookings_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'demo_bookings_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "demo_bookings" ADD CONSTRAINT "demo_bookings_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'demo_bookings_lead_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "demo_bookings" ADD CONSTRAINT "demo_bookings_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'demo_bookings_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "demo_bookings" ADD CONSTRAINT "demo_bookings_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'demo_bookings_subject_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "demo_bookings" ADD CONSTRAINT "demo_bookings_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'demo_bookings_tutor_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "demo_bookings" ADD CONSTRAINT "demo_bookings_tutor_id_fkey" FOREIGN KEY ("tutor_id") REFERENCES "teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'demo_feedback_demo_booking_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "demo_feedback" ADD CONSTRAINT "demo_feedback_demo_booking_id_fkey" FOREIGN KEY ("demo_booking_id") REFERENCES "demo_bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'parent_profiles_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "parent_profiles" ADD CONSTRAINT "parent_profiles_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'parent_profiles_user_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "parent_profiles" ADD CONSTRAINT "parent_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'parent_student_links_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "parent_student_links" ADD CONSTRAINT "parent_student_links_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'parent_student_links_parent_profile_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "parent_student_links" ADD CONSTRAINT "parent_student_links_parent_profile_id_fkey" FOREIGN KEY ("parent_profile_id") REFERENCES "parent_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'parent_student_links_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "parent_student_links" ADD CONSTRAINT "parent_student_links_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'guardian_permissions_link_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "guardian_permissions" ADD CONSTRAINT "guardian_permissions_link_id_fkey" FOREIGN KEY ("link_id") REFERENCES "parent_student_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_profiles_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_profiles" ADD CONSTRAINT "tutor_profiles_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_profiles_teacher_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_profiles" ADD CONSTRAINT "tutor_profiles_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_expertise_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_expertise" ADD CONSTRAINT "tutor_expertise_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_expertise_teacher_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_expertise" ADD CONSTRAINT "tutor_expertise_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_expertise_subject_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_expertise" ADD CONSTRAINT "tutor_expertise_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_qualifications_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_qualifications" ADD CONSTRAINT "tutor_qualifications_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_qualifications_teacher_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_qualifications" ADD CONSTRAINT "tutor_qualifications_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_availability_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_availability" ADD CONSTRAINT "tutor_availability_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_availability_teacher_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_availability" ADD CONSTRAINT "tutor_availability_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_allocations_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_allocations" ADD CONSTRAINT "tutor_allocations_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_allocations_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_allocations" ADD CONSTRAINT "tutor_allocations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_allocations_teacher_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_allocations" ADD CONSTRAINT "tutor_allocations_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_allocations_subject_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_allocations" ADD CONSTRAINT "tutor_allocations_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_allocation_history_allocation_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_allocation_history" ADD CONSTRAINT "tutor_allocation_history_allocation_id_fkey" FOREIGN KEY ("allocation_id") REFERENCES "tutor_allocations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recurring_schedules_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "recurring_schedules" ADD CONSTRAINT "recurring_schedules_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recurring_schedules_teacher_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "recurring_schedules" ADD CONSTRAINT "recurring_schedules_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recurring_schedules_subject_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "recurring_schedules" ADD CONSTRAINT "recurring_schedules_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutoring_sessions_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutoring_sessions" ADD CONSTRAINT "tutoring_sessions_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutoring_sessions_recurring_schedule_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutoring_sessions" ADD CONSTRAINT "tutoring_sessions_recurring_schedule_id_fkey" FOREIGN KEY ("recurring_schedule_id") REFERENCES "recurring_schedules"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutoring_sessions_live_class_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutoring_sessions" ADD CONSTRAINT "tutoring_sessions_live_class_id_fkey" FOREIGN KEY ("live_class_id") REFERENCES "live_classes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutoring_sessions_teacher_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutoring_sessions" ADD CONSTRAINT "tutoring_sessions_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutoring_sessions_subject_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutoring_sessions" ADD CONSTRAINT "tutoring_sessions_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'session_participants_session_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "session_participants" ADD CONSTRAINT "session_participants_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "tutoring_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'session_participants_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "session_participants" ADD CONSTRAINT "session_participants_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'schedule_exceptions_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "schedule_exceptions" ADD CONSTRAINT "schedule_exceptions_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'session_attendance_session_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "session_attendance" ADD CONSTRAINT "session_attendance_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "tutoring_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'session_feedback_session_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "session_feedback" ADD CONSTRAINT "session_feedback_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "tutoring_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reschedule_requests_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "reschedule_requests" ADD CONSTRAINT "reschedule_requests_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reschedule_requests_session_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "reschedule_requests" ADD CONSTRAINT "reschedule_requests_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "tutoring_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutoring_packages_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutoring_packages" ADD CONSTRAINT "tutoring_packages_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'package_prices_package_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "package_prices" ADD CONSTRAINT "package_prices_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "tutoring_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'student_packages_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "student_packages" ADD CONSTRAINT "student_packages_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'student_packages_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "student_packages" ADD CONSTRAINT "student_packages_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'student_packages_package_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "student_packages" ADD CONSTRAINT "student_packages_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "tutoring_packages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'credit_accounts_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "credit_accounts" ADD CONSTRAINT "credit_accounts_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'credit_accounts_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "credit_accounts" ADD CONSTRAINT "credit_accounts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'credit_accounts_student_package_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "credit_accounts" ADD CONSTRAINT "credit_accounts_student_package_id_fkey" FOREIGN KEY ("student_package_id") REFERENCES "student_packages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'credit_transactions_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "credit_transactions" ADD CONSTRAINT "credit_transactions_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'credit_transactions_credit_account_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "credit_transactions" ADD CONSTRAINT "credit_transactions_credit_account_id_fkey" FOREIGN KEY ("credit_account_id") REFERENCES "credit_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'credit_transactions_session_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "credit_transactions" ADD CONSTRAINT "credit_transactions_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "tutoring_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'package_renewals_student_package_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "package_renewals" ADD CONSTRAINT "package_renewals_student_package_id_fkey" FOREIGN KEY ("student_package_id") REFERENCES "student_packages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invoices_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invoices_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invoices_parent_profile_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_parent_profile_id_fkey" FOREIGN KEY ("parent_profile_id") REFERENCES "parent_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invoices_student_package_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_student_package_id_fkey" FOREIGN KEY ("student_package_id") REFERENCES "student_packages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invoice_items_invoice_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'refunds_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'refunds_invoice_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'financial_adjustments_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "financial_adjustments" ADD CONSTRAINT "financial_adjustments_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'financial_adjustments_invoice_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "financial_adjustments" ADD CONSTRAINT "financial_adjustments_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_rates_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_rates" ADD CONSTRAINT "tutor_rates_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_rates_teacher_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_rates" ADD CONSTRAINT "tutor_rates_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_rates_subject_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_rates" ADD CONSTRAINT "tutor_rates_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_earnings_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_earnings" ADD CONSTRAINT "tutor_earnings_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_earnings_teacher_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_earnings" ADD CONSTRAINT "tutor_earnings_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_earnings_session_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_earnings" ADD CONSTRAINT "tutor_earnings_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "tutoring_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tutor_earnings_applied_rate_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "tutor_earnings" ADD CONSTRAINT "tutor_earnings_applied_rate_id_fkey" FOREIGN KEY ("applied_rate_id") REFERENCES "tutor_rates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payroll_runs_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "payroll_runs" ADD CONSTRAINT "payroll_runs_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payroll_items_payroll_run_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "payroll_items" ADD CONSTRAINT "payroll_items_payroll_run_id_fkey" FOREIGN KEY ("payroll_run_id") REFERENCES "payroll_runs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payroll_items_teacher_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "payroll_items" ADD CONSTRAINT "payroll_items_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payroll_items_earning_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "payroll_items" ADD CONSTRAINT "payroll_items_earning_id_fkey" FOREIGN KEY ("earning_id") REFERENCES "tutor_earnings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'compensation_adjustments_payroll_item_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "compensation_adjustments" ADD CONSTRAINT "compensation_adjustments_payroll_item_id_fkey" FOREIGN KEY ("payroll_item_id") REFERENCES "payroll_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'learning_plans_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "learning_plans" ADD CONSTRAINT "learning_plans_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'learning_plans_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "learning_plans" ADD CONSTRAINT "learning_plans_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'learning_plans_subject_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "learning_plans" ADD CONSTRAINT "learning_plans_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'learning_objectives_learning_plan_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "learning_objectives" ADD CONSTRAINT "learning_objectives_learning_plan_id_fkey" FOREIGN KEY ("learning_plan_id") REFERENCES "learning_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'academic_milestones_learning_plan_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "academic_milestones" ADD CONSTRAINT "academic_milestones_learning_plan_id_fkey" FOREIGN KEY ("learning_plan_id") REFERENCES "learning_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'session_academic_notes_session_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "session_academic_notes" ADD CONSTRAINT "session_academic_notes_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "tutoring_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'student_progress_records_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "student_progress_records" ADD CONSTRAINT "student_progress_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'progress_reports_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "progress_reports" ADD CONSTRAINT "progress_reports_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'progress_reports_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "progress_reports" ADD CONSTRAINT "progress_reports_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'conversations_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'messages_conversation_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'messages_sender_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'communication_preferences_user_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "communication_preferences" ADD CONSTRAINT "communication_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'communication_logs_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "communication_logs" ADD CONSTRAINT "communication_logs_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'support_tickets_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'support_tickets_raised_by_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_raised_by_id_fkey" FOREIGN KEY ("raised_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'support_tickets_assigned_to_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ticket_activities_ticket_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "ticket_activities" ADD CONSTRAINT "ticket_activities_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ticket_messages_ticket_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "ticket_messages" ADD CONSTRAINT "ticket_messages_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ticket_attachments_ticket_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "ticket_attachments" ADD CONSTRAINT "ticket_attachments_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'automation_rules_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "automation_rules" ADD CONSTRAINT "automation_rules_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'automation_executions_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "automation_executions" ADD CONSTRAINT "automation_executions_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'automation_executions_rule_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "automation_executions" ADD CONSTRAINT "automation_executions_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "automation_rules"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'scheduled_tasks_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "scheduled_tasks" ADD CONSTRAINT "scheduled_tasks_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'integration_configs_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "integration_configs" ADD CONSTRAINT "integration_configs_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'webhook_events_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "webhook_events" ADD CONSTRAINT "webhook_events_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'audit_logs_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'audit_logs_actor_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'security_events_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "security_events" ADD CONSTRAINT "security_events_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
