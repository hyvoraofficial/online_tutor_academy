-- =========================================================================
-- Migration 00023: ScholarB Wallet, Sponsorship, Double-Entry Ledger,
-- Marketplace, Communication Hub, Certification, Career & Zoho Import
-- Strictly additive & idempotent. Monetary values: BIGINT minor units (INR paise).
-- =========================================================================

ALTER TABLE "courses"
  ADD COLUMN IF NOT EXISTS "category" VARCHAR(100),
  ADD COLUMN IF NOT EXISTS "delivery_mode" VARCHAR(40) NOT NULL DEFAULT 'online',
  ADD COLUMN IF NOT EXISTS "price_minor" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS "capacity" INTEGER,
  ADD COLUMN IF NOT EXISTS "prerequisites" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS "skill_tags" JSONB NOT NULL DEFAULT '[]';

-- CreateTable
CREATE TABLE IF NOT EXISTS "ledger_accounts" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "code" VARCHAR(100) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "account_type" VARCHAR(50) NOT NULL,
    "normal_balance" VARCHAR(10) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "balance_minor" BIGINT NOT NULL DEFAULT 0,
    "reference_type" VARCHAR(60),
    "reference_id" UUID,
    "statutory_map" VARCHAR(120),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ledger_transactions" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "journal_number" VARCHAR(80) NOT NULL,
    "transaction_type" VARCHAR(60) NOT NULL,
    "business_ref_type" VARCHAR(60) NOT NULL,
    "business_ref_id" VARCHAR(120) NOT NULL,
    "description" TEXT NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "total_debit_minor" BIGINT NOT NULL,
    "total_credit_minor" BIGINT NOT NULL,
    "idempotency_key" VARCHAR(180) NOT NULL,
    "actor_id" UUID,
    "reversal_of_id" UUID,
    "is_simulated" BOOLEAN NOT NULL DEFAULT false,
    "posted_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ledger_entries" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "transaction_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "entry_type" VARCHAR(10) NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "memo" VARCHAR(255),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "wallets" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "ledger_account_id" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "available_balance_minor" BIGINT NOT NULL DEFAULT 0,
    "reserved_balance_minor" BIGINT NOT NULL DEFAULT 0,
    "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    "freeze_reason" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wallets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "sponsors" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "code" VARCHAR(60) NOT NULL,
    "sponsor_type" VARCHAR(50) NOT NULL DEFAULT 'corporate',
    "registration_no" VARCHAR(120),
    "tax_id" VARCHAR(120),
    "contact_person" VARCHAR(150),
    "email" VARCHAR(255),
    "phone" VARCHAR(50),
    "address" TEXT,
    "partnership_start" DATE,
    "partnership_end" DATE,
    "documents" JSONB NOT NULL DEFAULT '[]',
    "notes" TEXT,
    "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sponsors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "sponsorship_programs" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "sponsor_id" UUID NOT NULL,
    "pool_ledger_account_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "committed_amount_minor" BIGINT NOT NULL DEFAULT 0,
    "received_amount_minor" BIGINT NOT NULL DEFAULT 0,
    "allocated_amount_minor" BIGINT NOT NULL DEFAULT 0,
    "utilized_amount_minor" BIGINT NOT NULL DEFAULT 0,
    "refunded_amount_minor" BIGINT NOT NULL DEFAULT 0,
    "expired_amount_minor" BIGINT NOT NULL DEFAULT 0,
    "returned_amount_minor" BIGINT NOT NULL DEFAULT 0,
    "max_per_student_minor" BIGINT,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "expiry_policy" VARCHAR(50) NOT NULL DEFAULT 'RETURN_TO_SPONSOR_POOL',
    "refund_policy" VARCHAR(50) NOT NULL DEFAULT 'RESTORE_TO_ORIGINAL_LOT',
    "maker_checker_required" BOOLEAN NOT NULL DEFAULT true,
    "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    "documents" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sponsorship_programs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "sponsor_spending_policies" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "program_id" UUID NOT NULL,
    "allowed_categories" JSONB NOT NULL DEFAULT '[]',
    "allowed_course_ids" JSONB NOT NULL DEFAULT '[]',
    "allowed_product_ids" JSONB NOT NULL DEFAULT '[]',
    "excluded_product_ids" JSONB NOT NULL DEFAULT '[]',
    "allowed_product_types" JSONB NOT NULL DEFAULT '[]',
    "category_limits_json" JSONB NOT NULL DEFAULT '{}',
    "max_order_amount_minor" BIGINT,
    "notes" TEXT,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sponsor_spending_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "sponsor_fund_receipts" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "sponsor_id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "receipt_number" VARCHAR(80) NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "payment_method" VARCHAR(50) NOT NULL,
    "bank_reference" VARCHAR(150) NOT NULL,
    "statement_ref" VARCHAR(150),
    "transaction_date" DATE NOT NULL,
    "received_date" DATE NOT NULL,
    "documents" JSONB NOT NULL DEFAULT '[]',
    "remarks" TEXT,
    "status" VARCHAR(40) NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "created_by_id" UUID NOT NULL,
    "verified_by_id" UUID,
    "verified_at" TIMESTAMPTZ,
    "rejection_reason" TEXT,
    "ledger_transaction_id" UUID,
    "is_simulated" BOOLEAN NOT NULL DEFAULT false,
    "idempotency_key" VARCHAR(180) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sponsor_fund_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "bulk_allocation_jobs" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "batch_code" VARCHAR(80) NOT NULL,
    "total_students" INTEGER NOT NULL,
    "succeeded_count" INTEGER NOT NULL DEFAULT 0,
    "failed_count" INTEGER NOT NULL DEFAULT 0,
    "total_amount_minor" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "status" VARCHAR(40) NOT NULL DEFAULT 'PENDING',
    "errors_json" JSONB NOT NULL DEFAULT '[]',
    "idempotency_key" VARCHAR(180) NOT NULL,
    "created_by_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ,

    CONSTRAINT "bulk_allocation_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "sponsor_allocations" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "bulk_job_id" UUID,
    "amount_minor" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "expires_at" TIMESTAMPTZ,
    "reason" TEXT,
    "status" VARCHAR(40) NOT NULL DEFAULT 'PENDING_APPROVAL',
    "created_by_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "posted_at" TIMESTAMPTZ,
    "ledger_transaction_id" UUID,
    "idempotency_key" VARCHAR(180) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sponsor_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "wallet_funding_lots" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "wallet_id" UUID NOT NULL,
    "program_id" UUID NOT NULL,
    "allocation_id" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "original_amount_minor" BIGINT NOT NULL,
    "remaining_amount_minor" BIGINT NOT NULL,
    "reserved_amount_minor" BIGINT NOT NULL DEFAULT 0,
    "consumed_amount_minor" BIGINT NOT NULL DEFAULT 0,
    "refunded_amount_minor" BIGINT NOT NULL DEFAULT 0,
    "expired_amount_minor" BIGINT NOT NULL DEFAULT 0,
    "allocated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ,
    "policy_snapshot_json" JSONB NOT NULL DEFAULT '{}',
    "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "wallet_funding_lots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "wallet_holds" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "wallet_id" UUID NOT NULL,
    "order_id" UUID,
    "amount_minor" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "lot_breakdown_json" JSONB NOT NULL DEFAULT '[]',
    "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    "reason" VARCHAR(255),
    "expires_at" TIMESTAMPTZ NOT NULL,
    "idempotency_key" VARCHAR(180) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wallet_holds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "financial_approvals" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "entity_type" VARCHAR(60) NOT NULL,
    "entity_id" UUID NOT NULL,
    "action_type" VARCHAR(60) NOT NULL,
    "amount_minor" BIGINT,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "requested_by_id" UUID NOT NULL,
    "reviewed_by_id" UUID,
    "status" VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMPTZ,

    CONSTRAINT "financial_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "product_categories" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "products" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "category_id" UUID,
    "course_id" UUID,
    "sku" VARCHAR(80) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "product_type" VARCHAR(40) NOT NULL DEFAULT 'COURSE',
    "price_minor" BIGINT NOT NULL,
    "discount_minor" BIGINT NOT NULL DEFAULT 0,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "stock_quantity" INTEGER NOT NULL DEFAULT 0,
    "reserved_quantity" INTEGER NOT NULL DEFAULT 0,
    "low_stock_threshold" INTEGER NOT NULL DEFAULT 5,
    "track_inventory" BOOLEAN NOT NULL DEFAULT false,
    "image_url" VARCHAR(1024),
    "digital_asset_ref" VARCHAR(512),
    "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "inventory_transactions" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "product_id" UUID NOT NULL,
    "tx_type" VARCHAR(40) NOT NULL,
    "quantity_delta" INTEGER NOT NULL,
    "stock_after" INTEGER NOT NULL,
    "reference_type" VARCHAR(60),
    "reference_id" VARCHAR(120),
    "actor_id" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "marketplace_orders" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "order_number" VARCHAR(80) NOT NULL,
    "student_id" UUID NOT NULL,
    "wallet_id" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "subtotal_minor" BIGINT NOT NULL,
    "discount_minor" BIGINT NOT NULL DEFAULT 0,
    "total_minor" BIGINT NOT NULL,
    "refunded_minor" BIGINT NOT NULL DEFAULT 0,
    "payment_method" VARCHAR(40) NOT NULL DEFAULT 'WALLET',
    "status" VARCHAR(40) NOT NULL DEFAULT 'COMPLETED',
    "fulfillment_status" VARCHAR(40) NOT NULL DEFAULT 'COMPLETED',
    "ledger_transaction_id" UUID,
    "hold_id" UUID,
    "idempotency_key" VARCHAR(180) NOT NULL,
    "is_simulated" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketplace_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "marketplace_order_items" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "order_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "course_id" UUID,
    "product_name" VARCHAR(255) NOT NULL,
    "product_type" VARCHAR(40) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_price_minor" BIGINT NOT NULL,
    "total_price_minor" BIGINT NOT NULL,
    "refunded_minor" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "marketplace_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "funding_consumption_records" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "order_item_id" UUID NOT NULL,
    "funding_lot_id" UUID NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "refunded_amount_minor" BIGINT NOT NULL DEFAULT 0,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "funding_consumption_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "marketplace_refunds" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "refund_number" VARCHAR(80) NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "reason" TEXT NOT NULL,
    "status" VARCHAR(40) NOT NULL DEFAULT 'REQUESTED',
    "requested_by_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "lot_restoration_json" JSONB NOT NULL DEFAULT '[]',
    "ledger_transaction_id" UUID,
    "idempotency_key" VARCHAR(180) NOT NULL,
    "completed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketplace_refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "course_enrollments" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "order_id" UUID,
    "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    "progress_percent" INTEGER NOT NULL DEFAULT 0,
    "enrolled_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ,

    CONSTRAINT "course_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "reconciliation_records" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "scope" VARCHAR(60) NOT NULL,
    "status" VARCHAR(30) NOT NULL,
    "checked_records" INTEGER NOT NULL,
    "discrepancy_count" INTEGER NOT NULL,
    "summary_json" JSONB NOT NULL,
    "discrepancies_json" JSONB NOT NULL DEFAULT '[]',
    "executed_by_id" UUID,
    "executed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reconciliation_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "idempotency_records" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "idempotency_key" VARCHAR(180) NOT NULL,
    "operation_type" VARCHAR(80) NOT NULL,
    "actor_id" UUID,
    "request_fingerprint" VARCHAR(128) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'PROCESSING',
    "response_json" JSONB,
    "entity_id" VARCHAR(120),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "transactional_outbox_events" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "event_type" VARCHAR(80) NOT NULL,
    "entity_type" VARCHAR(60) NOT NULL,
    "entity_id" VARCHAR(120) NOT NULL,
    "audience_user_ids" JSONB NOT NULL DEFAULT '[]',
    "payload" JSONB NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "published_at" TIMESTAMPTZ,

    CONSTRAINT "transactional_outbox_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "internal_messages" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "thread_id" UUID NOT NULL,
    "parent_id" UUID,
    "sender_id" UUID NOT NULL,
    "subject" VARCHAR(255) NOT NULL,
    "body" TEXT NOT NULL,
    "priority" VARCHAR(20) NOT NULL DEFAULT 'normal',
    "is_draft" BOOLEAN NOT NULL DEFAULT false,
    "attachments" JSONB NOT NULL DEFAULT '[]',
    "sent_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "internal_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "internal_message_recipients" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "message_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "folder" VARCHAR(30) NOT NULL DEFAULT 'inbox',
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMPTZ,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "internal_message_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "announcements" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "body" TEXT NOT NULL,
    "priority" VARCHAR(20) NOT NULL DEFAULT 'normal',
    "audience_type" VARCHAR(50) NOT NULL,
    "audience_filter" JSONB NOT NULL DEFAULT '{}',
    "attachments" JSONB NOT NULL DEFAULT '[]',
    "requires_ack" BOOLEAN NOT NULL DEFAULT false,
    "status" VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    "published_by_id" UUID,
    "published_at" TIMESTAMPTZ,
    "expires_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "announcement_recipients" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "announcement_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMPTZ,
    "acknowledged_at" TIMESTAMPTZ,

    CONSTRAINT "announcement_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "certificate_templates" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "layout_json" JSONB NOT NULL DEFAULT '{}',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificate_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "certificates" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "template_id" UUID,
    "certificate_code" VARCHAR(80) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "skills_achieved" JSONB NOT NULL DEFAULT '[]',
    "eligibility_json" JSONB NOT NULL DEFAULT '{}',
    "status" VARCHAR(30) NOT NULL DEFAULT 'ISSUED',
    "issued_by_id" UUID NOT NULL,
    "issued_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ,
    "revoke_reason" TEXT,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "hiring_partners" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "company_name" VARCHAR(255) NOT NULL,
    "industry" VARCHAR(120),
    "contact_person" VARCHAR(150),
    "email" VARCHAR(255),
    "phone" VARCHAR(50),
    "required_skills" JSONB NOT NULL DEFAULT '[]',
    "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hiring_partners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "career_opportunities" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "partner_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "opportunity_type" VARCHAR(40) NOT NULL DEFAULT 'JOB',
    "description" TEXT,
    "location" VARCHAR(150),
    "required_skills" JSONB NOT NULL DEFAULT '[]',
    "required_course_ids" JSONB NOT NULL DEFAULT '[]',
    "stipend_or_salary" VARCHAR(120),
    "deadline_at" TIMESTAMPTZ,
    "status" VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "career_opportunities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "career_applications" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "opportunity_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "match_score" INTEGER NOT NULL DEFAULT 0,
    "resume_shared" BOOLEAN NOT NULL DEFAULT false,
    "resume_url" VARCHAR(512),
    "portfolio_url" VARCHAR(512),
    "cover_note" TEXT,
    "status" VARCHAR(40) NOT NULL DEFAULT 'APPLIED',
    "interview_at" TIMESTAMPTZ,
    "feedback" TEXT,
    "applied_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "career_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "zoho_import_jobs" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v4(),
    "academy_id" UUID NOT NULL,
    "category" VARCHAR(60) NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "mode" VARCHAR(20) NOT NULL DEFAULT 'DRY_RUN',
    "total_rows" INTEGER NOT NULL DEFAULT 0,
    "valid_rows" INTEGER NOT NULL DEFAULT 0,
    "duplicate_rows" INTEGER NOT NULL DEFAULT 0,
    "error_rows" INTEGER NOT NULL DEFAULT 0,
    "preview_json" JSONB NOT NULL DEFAULT '[]',
    "errors_json" JSONB NOT NULL DEFAULT '[]',
    "status" VARCHAR(30) NOT NULL DEFAULT 'PREVIEWED',
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "zoho_import_jobs_pkey" PRIMARY KEY ("id")
);

-- Indexes
-- CreateIndex
CREATE INDEX IF NOT EXISTS "ledger_accounts_academy_id_account_type_currency_idx" ON "ledger_accounts"("academy_id", "account_type", "currency");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ledger_accounts_academy_id_code_key" ON "ledger_accounts"("academy_id", "code");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ledger_transactions_idempotency_key_key" ON "ledger_transactions"("idempotency_key");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "ledger_transactions_academy_id_transaction_type_posted_at_idx" ON "ledger_transactions"("academy_id", "transaction_type", "posted_at");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "ledger_transactions_business_ref_type_business_ref_id_idx" ON "ledger_transactions"("business_ref_type", "business_ref_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ledger_transactions_academy_id_journal_number_key" ON "ledger_transactions"("academy_id", "journal_number");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "ledger_entries_account_id_created_at_idx" ON "ledger_entries"("account_id", "created_at");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "ledger_entries_transaction_id_idx" ON "ledger_entries"("transaction_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "wallets_ledger_account_id_key" ON "wallets"("ledger_account_id");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "wallets_academy_id_status_idx" ON "wallets"("academy_id", "status");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "wallets_student_id_currency_key" ON "wallets"("student_id", "currency");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "sponsors_academy_id_code_key" ON "sponsors"("academy_id", "code");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "sponsorship_programs_pool_ledger_account_id_key" ON "sponsorship_programs"("pool_ledger_account_id");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "sponsorship_programs_academy_id_sponsor_id_status_idx" ON "sponsorship_programs"("academy_id", "sponsor_id", "status");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "sponsorship_programs_academy_id_code_key" ON "sponsorship_programs"("academy_id", "code");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "sponsor_spending_policies_program_id_key" ON "sponsor_spending_policies"("program_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "sponsor_fund_receipts_idempotency_key_key" ON "sponsor_fund_receipts"("idempotency_key");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "sponsor_fund_receipts_academy_id_program_id_status_idx" ON "sponsor_fund_receipts"("academy_id", "program_id", "status");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "sponsor_fund_receipts_academy_id_bank_reference_key" ON "sponsor_fund_receipts"("academy_id", "bank_reference");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "sponsor_fund_receipts_academy_id_receipt_number_key" ON "sponsor_fund_receipts"("academy_id", "receipt_number");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "bulk_allocation_jobs_idempotency_key_key" ON "bulk_allocation_jobs"("idempotency_key");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "sponsor_allocations_idempotency_key_key" ON "sponsor_allocations"("idempotency_key");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "sponsor_allocations_academy_id_program_id_status_idx" ON "sponsor_allocations"("academy_id", "program_id", "status");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "sponsor_allocations_academy_id_student_id_idx" ON "sponsor_allocations"("academy_id", "student_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "wallet_funding_lots_allocation_id_key" ON "wallet_funding_lots"("allocation_id");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "wallet_funding_lots_wallet_id_status_expires_at_idx" ON "wallet_funding_lots"("wallet_id", "status", "expires_at");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "wallet_holds_idempotency_key_key" ON "wallet_holds"("idempotency_key");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "wallet_holds_wallet_id_status_expires_at_idx" ON "wallet_holds"("wallet_id", "status", "expires_at");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "financial_approvals_academy_id_status_entity_type_idx" ON "financial_approvals"("academy_id", "status", "entity_type");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "product_categories_academy_id_code_key" ON "product_categories"("academy_id", "code");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "products_academy_id_product_type_status_idx" ON "products"("academy_id", "product_type", "status");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "products_academy_id_sku_key" ON "products"("academy_id", "sku");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "inventory_transactions_product_id_created_at_idx" ON "inventory_transactions"("product_id", "created_at");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "marketplace_orders_idempotency_key_key" ON "marketplace_orders"("idempotency_key");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "marketplace_orders_academy_id_student_id_created_at_idx" ON "marketplace_orders"("academy_id", "student_id", "created_at");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "marketplace_orders_academy_id_order_number_key" ON "marketplace_orders"("academy_id", "order_number");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "funding_consumption_records_order_item_id_idx" ON "funding_consumption_records"("order_item_id");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "funding_consumption_records_funding_lot_id_idx" ON "funding_consumption_records"("funding_lot_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "marketplace_refunds_idempotency_key_key" ON "marketplace_refunds"("idempotency_key");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "marketplace_refunds_academy_id_refund_number_key" ON "marketplace_refunds"("academy_id", "refund_number");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "course_enrollments_academy_id_course_id_status_idx" ON "course_enrollments"("academy_id", "course_id", "status");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "course_enrollments_student_id_course_id_key" ON "course_enrollments"("student_id", "course_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "idempotency_records_academy_id_idempotency_key_key" ON "idempotency_records"("academy_id", "idempotency_key");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "transactional_outbox_events_academy_id_status_created_at_idx" ON "transactional_outbox_events"("academy_id", "status", "created_at");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "internal_messages_academy_id_thread_id_created_at_idx" ON "internal_messages"("academy_id", "thread_id", "created_at");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "internal_messages_academy_id_sender_id_is_draft_idx" ON "internal_messages"("academy_id", "sender_id", "is_draft");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "internal_message_recipients_user_id_folder_is_read_idx" ON "internal_message_recipients"("user_id", "folder", "is_read");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "internal_message_recipients_message_id_user_id_key" ON "internal_message_recipients"("message_id", "user_id");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "announcements_academy_id_status_published_at_idx" ON "announcements"("academy_id", "status", "published_at");
-- CreateIndex
CREATE INDEX IF NOT EXISTS "announcement_recipients_user_id_is_read_idx" ON "announcement_recipients"("user_id", "is_read");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "announcement_recipients_announcement_id_user_id_key" ON "announcement_recipients"("announcement_id", "user_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "certificates_certificate_code_key" ON "certificates"("certificate_code");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "certificates_student_id_course_id_key" ON "certificates"("student_id", "course_id");
-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "career_applications_opportunity_id_student_id_key" ON "career_applications"("opportunity_id", "student_id");

-- Foreign Keys
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ledger_accounts_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "ledger_accounts" ADD CONSTRAINT "ledger_accounts_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ledger_transactions_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "ledger_transactions" ADD CONSTRAINT "ledger_transactions_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ledger_entries_transaction_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "ledger_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ledger_entries_account_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "ledger_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallets_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "wallets" ADD CONSTRAINT "wallets_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallets_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "wallets" ADD CONSTRAINT "wallets_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallets_ledger_account_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "wallets" ADD CONSTRAINT "wallets_ledger_account_id_fkey" FOREIGN KEY ("ledger_account_id") REFERENCES "ledger_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sponsors_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "sponsors" ADD CONSTRAINT "sponsors_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sponsorship_programs_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "sponsorship_programs" ADD CONSTRAINT "sponsorship_programs_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sponsorship_programs_sponsor_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "sponsorship_programs" ADD CONSTRAINT "sponsorship_programs_sponsor_id_fkey" FOREIGN KEY ("sponsor_id") REFERENCES "sponsors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sponsorship_programs_pool_ledger_account_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "sponsorship_programs" ADD CONSTRAINT "sponsorship_programs_pool_ledger_account_id_fkey" FOREIGN KEY ("pool_ledger_account_id") REFERENCES "ledger_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sponsor_spending_policies_program_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "sponsor_spending_policies" ADD CONSTRAINT "sponsor_spending_policies_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "sponsorship_programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sponsor_fund_receipts_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "sponsor_fund_receipts" ADD CONSTRAINT "sponsor_fund_receipts_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sponsor_fund_receipts_sponsor_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "sponsor_fund_receipts" ADD CONSTRAINT "sponsor_fund_receipts_sponsor_id_fkey" FOREIGN KEY ("sponsor_id") REFERENCES "sponsors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sponsor_fund_receipts_program_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "sponsor_fund_receipts" ADD CONSTRAINT "sponsor_fund_receipts_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "sponsorship_programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bulk_allocation_jobs_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "bulk_allocation_jobs" ADD CONSTRAINT "bulk_allocation_jobs_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bulk_allocation_jobs_program_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "bulk_allocation_jobs" ADD CONSTRAINT "bulk_allocation_jobs_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "sponsorship_programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sponsor_allocations_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "sponsor_allocations" ADD CONSTRAINT "sponsor_allocations_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sponsor_allocations_program_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "sponsor_allocations" ADD CONSTRAINT "sponsor_allocations_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "sponsorship_programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sponsor_allocations_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "sponsor_allocations" ADD CONSTRAINT "sponsor_allocations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sponsor_allocations_bulk_job_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "sponsor_allocations" ADD CONSTRAINT "sponsor_allocations_bulk_job_id_fkey" FOREIGN KEY ("bulk_job_id") REFERENCES "bulk_allocation_jobs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallet_funding_lots_wallet_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "wallet_funding_lots" ADD CONSTRAINT "wallet_funding_lots_wallet_id_fkey" FOREIGN KEY ("wallet_id") REFERENCES "wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallet_funding_lots_program_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "wallet_funding_lots" ADD CONSTRAINT "wallet_funding_lots_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "sponsorship_programs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallet_funding_lots_allocation_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "wallet_funding_lots" ADD CONSTRAINT "wallet_funding_lots_allocation_id_fkey" FOREIGN KEY ("allocation_id") REFERENCES "sponsor_allocations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallet_holds_wallet_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "wallet_holds" ADD CONSTRAINT "wallet_holds_wallet_id_fkey" FOREIGN KEY ("wallet_id") REFERENCES "wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'financial_approvals_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "financial_approvals" ADD CONSTRAINT "financial_approvals_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'product_categories_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_category_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "product_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_course_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'inventory_transactions_product_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "inventory_transactions" ADD CONSTRAINT "inventory_transactions_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketplace_orders_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "marketplace_orders" ADD CONSTRAINT "marketplace_orders_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketplace_orders_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "marketplace_orders" ADD CONSTRAINT "marketplace_orders_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketplace_orders_wallet_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "marketplace_orders" ADD CONSTRAINT "marketplace_orders_wallet_id_fkey" FOREIGN KEY ("wallet_id") REFERENCES "wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketplace_order_items_order_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "marketplace_order_items" ADD CONSTRAINT "marketplace_order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "marketplace_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketplace_order_items_product_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "marketplace_order_items" ADD CONSTRAINT "marketplace_order_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'funding_consumption_records_order_item_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "funding_consumption_records" ADD CONSTRAINT "funding_consumption_records_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "marketplace_order_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'funding_consumption_records_funding_lot_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "funding_consumption_records" ADD CONSTRAINT "funding_consumption_records_funding_lot_id_fkey" FOREIGN KEY ("funding_lot_id") REFERENCES "wallet_funding_lots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketplace_refunds_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "marketplace_refunds" ADD CONSTRAINT "marketplace_refunds_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'marketplace_refunds_order_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "marketplace_refunds" ADD CONSTRAINT "marketplace_refunds_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "marketplace_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'course_enrollments_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'course_enrollments_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'course_enrollments_course_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reconciliation_records_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "reconciliation_records" ADD CONSTRAINT "reconciliation_records_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'idempotency_records_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "idempotency_records" ADD CONSTRAINT "idempotency_records_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'transactional_outbox_events_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "transactional_outbox_events" ADD CONSTRAINT "transactional_outbox_events_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'internal_messages_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "internal_messages" ADD CONSTRAINT "internal_messages_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'internal_message_recipients_message_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "internal_message_recipients" ADD CONSTRAINT "internal_message_recipients_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "internal_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'announcements_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'announcement_recipients_announcement_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "announcement_recipients" ADD CONSTRAINT "announcement_recipients_announcement_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "announcements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificate_templates_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "certificate_templates" ADD CONSTRAINT "certificate_templates_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificates_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificates_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificates_course_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificates_template_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "certificate_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hiring_partners_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "hiring_partners" ADD CONSTRAINT "hiring_partners_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'career_opportunities_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "career_opportunities" ADD CONSTRAINT "career_opportunities_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'career_opportunities_partner_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "career_opportunities" ADD CONSTRAINT "career_opportunities_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "hiring_partners"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'career_applications_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "career_applications" ADD CONSTRAINT "career_applications_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'career_applications_opportunity_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "career_applications" ADD CONSTRAINT "career_applications_opportunity_id_fkey" FOREIGN KEY ("opportunity_id") REFERENCES "career_opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'career_applications_student_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "career_applications" ADD CONSTRAINT "career_applications_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'zoho_import_jobs_academy_id_fkey') THEN
    -- AddForeignKey
ALTER TABLE "zoho_import_jobs" ADD CONSTRAINT "zoho_import_jobs_academy_id_fkey" FOREIGN KEY ("academy_id") REFERENCES "academies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
