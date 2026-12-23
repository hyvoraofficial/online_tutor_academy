import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from './ledger.service';
import { serializeBigInt } from '../common/utils/money.util';

@Injectable()
export class ReconciliationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
  ) {}

  /**
   * Independent read-only financial reconciliation (NEVER silently overwrites balances).
   * Checks:
   * 1. Every posted journal is balanced (sum debit == sum credit)
   * 2. Every wallet projection matches its authoritative ledger account balance
   * 3. No negative wallet balances or overspent funding lots
   * 4. Active holds sum matches wallet reserved balances
   * 5. Sponsor programs are never overallocated
   * 6. Refunds never exceed original order totals
   */
  async runReconciliation(academyId: string, actorId?: string, scope = 'FULL') {
    const discrepancies: Array<{ severity: string; entityType: string; entityId: string; message: string; expected?: string; actual?: string }> = [];
    let checkedRecords = 0;

    // 1. Check journal balances
    const journals = await this.prisma.ledgerTransaction.findMany({
      where: { academyId },
      include: { entries: true },
    });
    for (const j of journals) {
      checkedRecords++;
      const d = j.entries.filter((e) => e.entryType === 'DEBIT').reduce((a, b) => a + b.amountMinor, 0n);
      const c = j.entries.filter((e) => e.entryType === 'CREDIT').reduce((a, b) => a + b.amountMinor, 0n);
      if (d !== c || d !== j.totalDebitMinor || c !== j.totalCreditMinor) {
        discrepancies.push({
          severity: 'CRITICAL',
          entityType: 'ledger_transaction',
          entityId: j.id,
          message: `Unbalanced journal ${j.journalNumber}`,
          expected: d.toString(),
          actual: c.toString(),
        });
      }
    }

    // 2. Check wallets vs ledger accounts & active holds & lot sums
    const wallets = await this.prisma.wallet.findMany({
      where: { academyId },
      include: { fundingLots: true, holds: { where: { status: 'ACTIVE' } } },
    });
    for (const w of wallets) {
      checkedRecords++;
      const ledgerBal = await this.ledgerService.computeAuthoritativeBalance(w.ledgerAccountId);
      const walletTotal = w.availableBalanceMinor + w.reservedBalanceMinor;

      if (w.availableBalanceMinor < 0n || w.reservedBalanceMinor < 0n) {
        discrepancies.push({
          severity: 'CRITICAL',
          entityType: 'wallet',
          entityId: w.id,
          message: 'Negative wallet balance detected',
          expected: '>= 0',
          actual: `avail=${w.availableBalanceMinor}, res=${w.reservedBalanceMinor}`,
        });
      }

      // STUDENT_WALLET ledger account holds available (unreserved) student credits;
      // reserved funds are transferred via balanced journal to STUDENT_RESERVED_{CUR}.
      if (ledgerBal !== w.availableBalanceMinor) {
        discrepancies.push({
          severity: 'CRITICAL',
          entityType: 'wallet',
          entityId: w.id,
          message: 'Wallet available balance diverges from authoritative STUDENT_WALLET ledger balance',
          expected: ledgerBal.toString(),
          actual: w.availableBalanceMinor.toString(),
        });
      }

      const activeHoldsSum = w.holds.reduce((a, h) => a + h.amountMinor, 0n);
      if (activeHoldsSum !== w.reservedBalanceMinor) {
        discrepancies.push({
          severity: 'HIGH',
          entityType: 'wallet_holds',
          entityId: w.id,
          message: 'Active holds sum does not match reservedBalanceMinor',
          expected: activeHoldsSum.toString(),
          actual: w.reservedBalanceMinor.toString(),
        });
      }

      const lotsRemaining = w.fundingLots.reduce((a, l) => a + l.remainingAmountMinor, 0n);
      if (lotsRemaining !== w.availableBalanceMinor) {
        discrepancies.push({
          severity: 'HIGH',
          entityType: 'wallet_funding_lots',
          entityId: w.id,
          message: 'Sum of funding lot remaining balances diverges from wallet availableBalanceMinor',
          expected: lotsRemaining.toString(),
          actual: w.availableBalanceMinor.toString(),
        });
      }
    }

    // 2b. Verify aggregate STUDENT_RESERVED ledger account matches sum of reserved wallet balances per currency
    const reservedByCurrency = new Map<string, bigint>();
    for (const w of wallets) {
      reservedByCurrency.set(w.currency, (reservedByCurrency.get(w.currency) || 0n) + w.reservedBalanceMinor);
    }
    const reservedAccounts = await this.prisma.ledgerAccount.findMany({
      where: { academyId, accountType: 'STUDENT_RESERVED' },
    });
    for (const acct of reservedAccounts) {
      checkedRecords++;
      const acctBal = await this.ledgerService.computeAuthoritativeBalance(acct.id);
      const sumReserved = reservedByCurrency.get(acct.currency) || 0n;
      if (acctBal !== sumReserved) {
        discrepancies.push({
          severity: 'CRITICAL',
          entityType: 'ledger_account',
          entityId: acct.id,
          message: `Aggregate STUDENT_RESERVED (${acct.currency}) diverges from sum of wallet reserved balances`,
          expected: acctBal.toString(),
          actual: sumReserved.toString(),
        });
      }
    }

    // 3. Check sponsor programs are not overallocated
    const programs = await this.prisma.sponsorshipProgram.findMany({ where: { academyId } });
    for (const p of programs) {
      checkedRecords++;
      if (p.allocatedAmountMinor > p.receivedAmountMinor) {
        discrepancies.push({
          severity: 'CRITICAL',
          entityType: 'sponsorship_program',
          entityId: p.id,
          message: `Program ${p.code} allocated exceeds verified received funding`,
          expected: `<= ${p.receivedAmountMinor}`,
          actual: p.allocatedAmountMinor.toString(),
        });
      }
      const poolBal = await this.ledgerService.computeAuthoritativeBalance(p.poolLedgerAccountId);
      const expectedPool = p.receivedAmountMinor - p.allocatedAmountMinor + p.expiredAmountMinor;
      if (poolBal !== expectedPool) {
        discrepancies.push({
          severity: 'HIGH',
          entityType: 'sponsorship_pool_ledger',
          entityId: p.id,
          message: `Program ${p.code} pool ledger differs from received-allocated`,
          expected: expectedPool.toString(),
          actual: poolBal.toString(),
        });
      }
    }

    // 4. Check orders vs refunds
    const orders = await this.prisma.marketplaceOrder.findMany({ where: { academyId } });
    for (const o of orders) {
      checkedRecords++;
      if (o.refundedMinor > o.totalMinor) {
        discrepancies.push({
          severity: 'CRITICAL',
          entityType: 'marketplace_order',
          entityId: o.id,
          message: `Order ${o.orderNumber} refunded exceeds order total`,
          expected: `<= ${o.totalMinor}`,
          actual: o.refundedMinor.toString(),
        });
      }
    }

    const record = await this.prisma.reconciliationRecord.create({
      data: {
        academyId,
        scope,
        status: discrepancies.length === 0 ? 'BALANCED' : 'DISCREPANCY_FOUND',
        checkedRecords,
        discrepancyCount: discrepancies.length,
        summaryJson: {
          journalsChecked: journals.length,
          walletsChecked: wallets.length,
          programsChecked: programs.length,
          ordersChecked: orders.length,
        },
        discrepanciesJson: discrepancies,
        executedById: actorId || null,
      },
    });

    return serializeBigInt(record);
  }

  async listReconciliations(academyId: string) {
    return this.prisma.reconciliationRecord.findMany({
      where: { academyId },
      orderBy: { executedAt: 'desc' },
      take: 30,
    });
  }
}
