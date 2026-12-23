-- =========================================================================
-- Migration 00024: Financial Integrity Constraints, Immutability Trigger & RLS
-- Enforces double-entry balance, non-negative wallets/lots/stock, & immutability
-- at the PostgreSQL database layer (defense-in-depth beyond app logic).
-- =========================================================================

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_ledger_tx_balanced') THEN
    ALTER TABLE "ledger_transactions"
      ADD CONSTRAINT chk_ledger_tx_balanced
      CHECK (total_debit_minor > 0 AND total_debit_minor = total_credit_minor);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_ledger_entry_pos') THEN
    ALTER TABLE "ledger_entries"
      ADD CONSTRAINT chk_ledger_entry_pos
      CHECK (amount_minor > 0 AND entry_type IN ('DEBIT', 'CREDIT'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_wallet_nonneg') THEN
    ALTER TABLE "wallets"
      ADD CONSTRAINT chk_wallet_nonneg
      CHECK (available_balance_minor >= 0 AND reserved_balance_minor >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_wallet_lot_nonneg') THEN
    ALTER TABLE "wallet_funding_lots"
      ADD CONSTRAINT chk_wallet_lot_nonneg
      CHECK (
        original_amount_minor >= 0
        AND remaining_amount_minor >= 0
        AND reserved_amount_minor >= 0
        AND consumed_amount_minor >= 0
        AND refunded_amount_minor >= 0
        AND expired_amount_minor >= 0
      );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_product_stock_nonneg') THEN
    ALTER TABLE "products"
      ADD CONSTRAINT chk_product_stock_nonneg
      CHECK (price_minor >= 0 AND stock_quantity >= 0 AND reserved_quantity >= 0 AND reserved_quantity <= stock_quantity);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_order_amounts_nonneg') THEN
    ALTER TABLE "marketplace_orders"
      ADD CONSTRAINT chk_order_amounts_nonneg
      CHECK (subtotal_minor >= 0 AND discount_minor >= 0 AND total_minor >= 0 AND refunded_minor >= 0 AND refunded_minor <= total_minor);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_receipt_amount_pos') THEN
    ALTER TABLE "sponsor_fund_receipts"
      ADD CONSTRAINT chk_receipt_amount_pos
      CHECK (amount_minor > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_allocation_amount_pos') THEN
    ALTER TABLE "sponsor_allocations"
      ADD CONSTRAINT chk_allocation_amount_pos
      CHECK (amount_minor > 0);
  END IF;
END $$;

-- Immutability guard: posted ledger_transactions and ledger_entries cannot be UPDATEd or DELETEd
CREATE OR REPLACE FUNCTION fn_prevent_ledger_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Posted ledger records are immutable. Use a compensating/reversal journal transaction.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_immutable_ledger_transactions ON "ledger_transactions";
CREATE TRIGGER trg_immutable_ledger_transactions
  BEFORE UPDATE OR DELETE ON "ledger_transactions"
  FOR EACH ROW EXECUTE FUNCTION fn_prevent_ledger_mutation();

DROP TRIGGER IF EXISTS trg_immutable_ledger_entries ON "ledger_entries";
CREATE TRIGGER trg_immutable_ledger_entries
  BEFORE UPDATE OR DELETE ON "ledger_entries"
  FOR EACH ROW EXECUTE FUNCTION fn_prevent_ledger_mutation();

-- Enable RLS on all new tables (defense-in-depth for Supabase)
ALTER TABLE "announcement_recipients" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "announcements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "bulk_allocation_jobs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "career_applications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "career_opportunities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "certificate_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "certificates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "course_enrollments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "financial_approvals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "funding_consumption_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hiring_partners" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "idempotency_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "internal_message_recipients" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "internal_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_transactions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ledger_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ledger_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ledger_transactions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "marketplace_order_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "marketplace_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "marketplace_refunds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "product_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "products" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reconciliation_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sponsor_allocations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sponsor_fund_receipts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sponsor_spending_policies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sponsors" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sponsorship_programs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transactional_outbox_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "wallet_funding_lots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "wallet_holds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "wallets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "zoho_import_jobs" ENABLE ROW LEVEL SECURITY;
