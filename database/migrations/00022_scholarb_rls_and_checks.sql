-- =========================================================================
-- Migration 00022: ScholarB Academy — RLS Policies & Financial Integrity Checks
-- Additive, idempotent security hardening for all ScholarB tables.
-- =========================================================================

ALTER TABLE "academic_milestones" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "academic_milestones" FROM anon, authenticated;
ALTER TABLE "admission_applications" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "admission_applications" FROM anon, authenticated;
ALTER TABLE "admission_status_history" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "admission_status_history" FROM anon, authenticated;
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "audit_logs" FROM anon, authenticated;
ALTER TABLE "automation_executions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "automation_executions" FROM anon, authenticated;
ALTER TABLE "automation_rules" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "automation_rules" FROM anon, authenticated;
ALTER TABLE "communication_logs" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "communication_logs" FROM anon, authenticated;
ALTER TABLE "communication_preferences" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "communication_preferences" FROM anon, authenticated;
ALTER TABLE "compensation_adjustments" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "compensation_adjustments" FROM anon, authenticated;
ALTER TABLE "consultation_bookings" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "consultation_bookings" FROM anon, authenticated;
ALTER TABLE "conversations" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "conversations" FROM anon, authenticated;
ALTER TABLE "credit_accounts" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "credit_accounts" FROM anon, authenticated;
ALTER TABLE "credit_transactions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "credit_transactions" FROM anon, authenticated;
ALTER TABLE "demo_bookings" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "demo_bookings" FROM anon, authenticated;
ALTER TABLE "demo_feedback" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "demo_feedback" FROM anon, authenticated;
ALTER TABLE "external_mappings" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "external_mappings" FROM anon, authenticated;
ALTER TABLE "financial_adjustments" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "financial_adjustments" FROM anon, authenticated;
ALTER TABLE "guardian_permissions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "guardian_permissions" FROM anon, authenticated;
ALTER TABLE "integration_configs" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "integration_configs" FROM anon, authenticated;
ALTER TABLE "invoice_items" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "invoice_items" FROM anon, authenticated;
ALTER TABLE "invoices" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "invoices" FROM anon, authenticated;
ALTER TABLE "lead_activities" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "lead_activities" FROM anon, authenticated;
ALTER TABLE "lead_follow_ups" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "lead_follow_ups" FROM anon, authenticated;
ALTER TABLE "lead_sources" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "lead_sources" FROM anon, authenticated;
ALTER TABLE "leads" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "leads" FROM anon, authenticated;
ALTER TABLE "learning_objectives" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "learning_objectives" FROM anon, authenticated;
ALTER TABLE "learning_plans" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "learning_plans" FROM anon, authenticated;
ALTER TABLE "messages" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "messages" FROM anon, authenticated;
ALTER TABLE "package_prices" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "package_prices" FROM anon, authenticated;
ALTER TABLE "package_renewals" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "package_renewals" FROM anon, authenticated;
ALTER TABLE "parent_profiles" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "parent_profiles" FROM anon, authenticated;
ALTER TABLE "parent_student_links" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "parent_student_links" FROM anon, authenticated;
ALTER TABLE "payroll_items" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "payroll_items" FROM anon, authenticated;
ALTER TABLE "payroll_runs" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "payroll_runs" FROM anon, authenticated;
ALTER TABLE "progress_reports" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "progress_reports" FROM anon, authenticated;
ALTER TABLE "recurring_schedules" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "recurring_schedules" FROM anon, authenticated;
ALTER TABLE "refunds" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "refunds" FROM anon, authenticated;
ALTER TABLE "reschedule_requests" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "reschedule_requests" FROM anon, authenticated;
ALTER TABLE "schedule_exceptions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "schedule_exceptions" FROM anon, authenticated;
ALTER TABLE "scheduled_tasks" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "scheduled_tasks" FROM anon, authenticated;
ALTER TABLE "security_events" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "security_events" FROM anon, authenticated;
ALTER TABLE "session_academic_notes" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "session_academic_notes" FROM anon, authenticated;
ALTER TABLE "session_attendance" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "session_attendance" FROM anon, authenticated;
ALTER TABLE "session_feedback" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "session_feedback" FROM anon, authenticated;
ALTER TABLE "session_participants" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "session_participants" FROM anon, authenticated;
ALTER TABLE "student_packages" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "student_packages" FROM anon, authenticated;
ALTER TABLE "student_progress_records" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "student_progress_records" FROM anon, authenticated;
ALTER TABLE "support_tickets" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "support_tickets" FROM anon, authenticated;
ALTER TABLE "ticket_activities" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ticket_activities" FROM anon, authenticated;
ALTER TABLE "ticket_attachments" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ticket_attachments" FROM anon, authenticated;
ALTER TABLE "ticket_messages" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ticket_messages" FROM anon, authenticated;
ALTER TABLE "tutor_allocation_history" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "tutor_allocation_history" FROM anon, authenticated;
ALTER TABLE "tutor_allocations" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "tutor_allocations" FROM anon, authenticated;
ALTER TABLE "tutor_availability" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "tutor_availability" FROM anon, authenticated;
ALTER TABLE "tutor_earnings" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "tutor_earnings" FROM anon, authenticated;
ALTER TABLE "tutor_expertise" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "tutor_expertise" FROM anon, authenticated;
ALTER TABLE "tutor_profiles" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "tutor_profiles" FROM anon, authenticated;
ALTER TABLE "tutor_qualifications" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "tutor_qualifications" FROM anon, authenticated;
ALTER TABLE "tutor_rates" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "tutor_rates" FROM anon, authenticated;
ALTER TABLE "tutoring_packages" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "tutoring_packages" FROM anon, authenticated;
ALTER TABLE "tutoring_sessions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "tutoring_sessions" FROM anon, authenticated;
ALTER TABLE "webhook_events" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "webhook_events" FROM anon, authenticated;

-- Check constraints (idempotent)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tutoring_sessions_duration_pos') THEN
    ALTER TABLE "tutoring_sessions" ADD CONSTRAINT chk_tutoring_sessions_duration_pos CHECK (scheduled_duration_minutes > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_invoices_amounts_nonneg') THEN
    ALTER TABLE "invoices" ADD CONSTRAINT chk_invoices_amounts_nonneg CHECK (subtotal_minor >= 0 AND tax_minor >= 0 AND discount_minor >= 0 AND total_minor >= 0 AND paid_minor >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_package_prices_nonneg') THEN
    ALTER TABLE "package_prices" ADD CONSTRAINT chk_package_prices_nonneg CHECK (amount_minor >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tutor_rates_nonneg') THEN
    ALTER TABLE "tutor_rates" ADD CONSTRAINT chk_tutor_rates_nonneg CHECK (rate_minor >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tutor_earnings_nonneg') THEN
    ALTER TABLE "tutor_earnings" ADD CONSTRAINT chk_tutor_earnings_nonneg CHECK (amount_minor >= 0 AND billable_minutes >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_refunds_amount_pos') THEN
    ALTER TABLE "refunds" ADD CONSTRAINT chk_refunds_amount_pos CHECK (amount_minor > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_credit_tx_nonzero') THEN
    ALTER TABLE "credit_transactions" ADD CONSTRAINT chk_credit_tx_nonzero CHECK (minutes_delta <> 0);
  END IF;
END $$;
