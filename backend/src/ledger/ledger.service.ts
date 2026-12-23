import { Injectable, BadRequestException, ConflictException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

export type LedgerEntryInput = {
  accountId: string;
  entryType: 'DEBIT' | 'CREDIT';
  amountMinor: bigint;
  memo?: string;
};

export type PostJournalInput = {
  academyId: string;
  transactionType: string;
  businessRefType: string;
  businessRefId: string;
  description: string;
  currency: string;
  idempotencyKey: string;
  actorId?: string | null;
  reversalOfId?: string | null;
  isSimulated?: boolean;
  entries: LedgerEntryInput[];
};

const OPERATIONAL_SYSTEM_ACCOUNTS: Array<{
  code: string;
  name: string;
  accountType: string;
  normalBalance: 'DEBIT' | 'CREDIT';
}> = [
  { code: 'BANK_CLEARING_INR', name: 'Bank / Sponsor Receipts Clearing (INR)', accountType: 'SPONSOR_POOL', normalBalance: 'DEBIT' },
  { code: 'STUDENT_RESERVED_INR', name: 'Student Reserved Credits (INR)', accountType: 'STUDENT_RESERVED', normalBalance: 'CREDIT' },
  { code: 'COURSE_SETTLEMENT_INR', name: 'Course Settlement Account (INR)', accountType: 'COURSE_SETTLEMENT', normalBalance: 'CREDIT' },
  { code: 'PRODUCT_SETTLEMENT_INR', name: 'Product Settlement Account (INR)', accountType: 'PRODUCT_SETTLEMENT', normalBalance: 'CREDIT' },
  { code: 'REFUND_CLEARING_INR', name: 'Refund Clearing Account (INR)', accountType: 'REFUND_CLEARING', normalBalance: 'DEBIT' },
  { code: 'EXPIRED_FUNDING_INR', name: 'Expired Funding Settlement (INR)', accountType: 'EXPIRED_FUNDING', normalBalance: 'CREDIT' },
  { code: 'SPONSOR_RETURN_INR', name: 'Sponsor Return Clearing (INR)', accountType: 'SPONSOR_RETURN', normalBalance: 'CREDIT' },
  { code: 'ADJUSTMENT_CLEARING_INR', name: 'Approved Adjustment Clearing (INR)', accountType: 'ADJUSTMENT_CLEARING', normalBalance: 'DEBIT' },
];

@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  async ensureSystemAccount(
    tx: any,
    academyId: string,
    code: string,
    currency = 'INR',
  ) {
    const upperCur = currency.toUpperCase();
    const resolvedCode = code.endsWith(`_${upperCur}`) ? code : `${code}_${upperCur}`;
    const existing = await tx.ledgerAccount.findFirst({
      where: { academyId, code: resolvedCode },
    });
    if (existing) return existing;

    const meta = OPERATIONAL_SYSTEM_ACCOUNTS.find((a) => a.code === `${code}_INR` || a.code === code) || {
      code: resolvedCode,
      name: `${code.replace(/_/g, ' ')} (${upperCur})`,
      accountType: code.includes('SPONSOR') ? 'SPONSOR_POOL' : 'ADJUSTMENT_CLEARING',
      normalBalance: 'CREDIT' as const,
    };

    return tx.ledgerAccount.create({
      data: {
        academyId,
        code: resolvedCode,
        name: meta.name.replace('INR', upperCur),
        accountType: meta.accountType,
        normalBalance: meta.normalBalance,
        currency: upperCur,
        balanceMinor: 0n,
      },
    });
  }

  /**
   * Central, exclusive financial posting authority.
   * Guarantees:
   * - Total DEBIT == Total CREDIT (strictly > 0)
   * - All entries strictly positive BIGINT minor units in matching currency
   * - Idempotent via UNIQUE idempotency_key
   * - Deterministic row locking order (sorted account IDs) prevents deadlocks
   */
  async postJournal(tx: any, input: PostJournalInput) {
    if (!input.entries || input.entries.length < 2) {
      throw new BadRequestException('A double-entry journal requires at least 2 entries.');
    }
    if (!input.idempotencyKey?.trim()) {
      throw new BadRequestException('idempotencyKey is required for every ledger posting.');
    }

    const currency = input.currency.toUpperCase();

    // Idempotent replay check
    const existing = await tx.ledgerTransaction.findUnique({
      where: { idempotencyKey: input.idempotencyKey.trim() },
      include: { entries: true },
    });
    if (existing) {
      return { journal: existing, idempotentReplay: true };
    }

    let totalDebit = 0n;
    let totalCredit = 0n;
    for (const e of input.entries) {
      if (typeof e.amountMinor !== 'bigint' || e.amountMinor <= 0n) {
        throw new BadRequestException('Ledger entry amountMinor must be a positive BigInt.');
      }
      if (e.entryType === 'DEBIT') totalDebit += e.amountMinor;
      else if (e.entryType === 'CREDIT') totalCredit += e.amountMinor;
      else throw new BadRequestException(`Invalid entryType: ${e.entryType}`);
    }

    if (totalDebit !== totalCredit || totalDebit <= 0n) {
      throw new BadRequestException(
        `Unbalanced ledger journal rejected: debit=${totalDebit.toString()} credit=${totalCredit.toString()}`,
      );
    }

    // Lock involved ledger accounts in deterministic sorted UUID order to avoid deadlocks
    const uniqueAccountIds = Array.from(new Set(input.entries.map((e) => e.accountId))).sort();
    const accountMap = new Map<string, any>();
    for (const accId of uniqueAccountIds) {
      const rows: any[] = await tx.$queryRawUnsafe(
        `SELECT id, currency, normal_balance, balance_minor, academy_id FROM ledger_accounts WHERE id = $1::uuid FOR UPDATE`,
        accId,
      );
      if (!rows.length) {
        throw new BadRequestException(`Ledger account ${accId} not found.`);
      }
      const acc = rows[0];
      if (acc.academy_id !== input.academyId) {
        throw new BadRequestException('Cross-institution ledger account access denied.');
      }
      if (acc.currency !== currency) {
        throw new BadRequestException(
          `Currency mismatch on ledger account ${accId}: expected ${currency}, got ${acc.currency}.`,
        );
      }
      accountMap.set(accId, acc);
    }

    const journalNumber = `JRN-${new Date().getUTCFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const journal = await tx.ledgerTransaction.create({
      data: {
        academyId: input.academyId,
        journalNumber,
        transactionType: input.transactionType,
        businessRefType: input.businessRefType,
        businessRefId: input.businessRefId,
        description: input.description,
        currency,
        totalDebitMinor: totalDebit,
        totalCreditMinor: totalCredit,
        idempotencyKey: input.idempotencyKey.trim(),
        actorId: input.actorId || null,
        reversalOfId: input.reversalOfId || null,
        isSimulated: Boolean(input.isSimulated),
        entries: {
          create: input.entries.map((e) => ({
            accountId: e.accountId,
            entryType: e.entryType,
            amountMinor: e.amountMinor,
            currency,
            memo: e.memo || null,
          })),
        },
      },
      include: { entries: true },
    });

    // Update cached account balance projections using each account's normal balance direction
    const deltas = new Map<string, bigint>();
    for (const e of input.entries) {
      const acc = accountMap.get(e.accountId);
      const isNormal = e.entryType === acc.normal_balance;
      const delta = isNormal ? e.amountMinor : -e.amountMinor;
      deltas.set(e.accountId, (deltas.get(e.accountId) || 0n) + delta);
    }

    for (const [accId, delta] of deltas.entries()) {
      await tx.$executeRawUnsafe(
        `UPDATE ledger_accounts SET balance_minor = balance_minor + $1::bigint, updated_at = NOW() WHERE id = $2::uuid`,
        delta.toString(),
        accId,
      );
    }

    return { journal, idempotentReplay: false };
  }

  /**
   * Compute authoritative balance of a ledger account strictly from posted ledger_entries.
   */
  async computeAuthoritativeBalance(accountId: string): Promise<bigint> {
    const account = await this.prisma.ledgerAccount.findUnique({ where: { id: accountId } });
    if (!account) throw new ConflictException('Ledger account missing.');
    const entries = await this.prisma.ledgerEntry.findMany({
      where: { accountId },
      select: { entryType: true, amountMinor: true },
    });
    let bal = 0n;
    for (const e of entries) {
      bal += e.entryType === account.normalBalance ? e.amountMinor : -e.amountMinor;
    }
    return bal;
  }

  async listJournals(academyId: string, filters: { transactionType?: string; limit?: number }) {
    const limit = Math.min(200, Math.max(1, Number(filters.limit) || 50));
    return this.prisma.ledgerTransaction.findMany({
      where: {
        academyId,
        ...(filters.transactionType ? { transactionType: filters.transactionType } : {}),
      },
      include: {
        entries: {
          include: { account: { select: { code: true, name: true, accountType: true, normalBalance: true } } },
        },
      },
      orderBy: { postedAt: 'desc' },
      take: limit,
    });
  }
}
