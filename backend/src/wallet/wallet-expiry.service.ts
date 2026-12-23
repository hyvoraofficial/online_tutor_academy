import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { serializeBigInt } from '../common/utils/money.util';

@Injectable()
export class WalletExpiryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
  ) {}

  /**
   * Idempotent expiry processor: expires active funding lots past their expiresAt date.
   * Honors program expiryPolicy (RETURN_TO_SPONSOR_POOL | EXPIRE_TO_SETTLEMENT).
   * Safe against races with checkout via SELECT ... FOR UPDATE on wallet + lot rows.
   */
  async expireDueLots(academyId: string, actorId?: string) {
    const now = new Date();
    const dueLots = await this.prisma.walletFundingLot.findMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { lte: now },
        remainingAmountMinor: { gt: 0n },
        wallet: { academyId },
      },
      include: { wallet: true, program: true },
    });

    let expiredCount = 0;
    let totalExpiredMinor = 0n;

    for (const lot of dueLots) {
      try {
        await this.prisma.$transaction(async (tx) => {
          const lockedLots: any[] = await tx.$queryRawUnsafe(
            `SELECT id, remaining_amount_minor, status FROM wallet_funding_lots WHERE id = $1::uuid FOR UPDATE`,
            lot.id,
          );
          if (!lockedLots.length || lockedLots[0].status !== 'ACTIVE') return;
          const rem = BigInt(lockedLots[0].remaining_amount_minor);
          if (rem <= 0n) return;

          const lockedWallets: any[] = await tx.$queryRawUnsafe(
            `SELECT id, available_balance_minor, ledger_account_id FROM wallets WHERE id = $1::uuid FOR UPDATE`,
            lot.walletId,
          );
          if (!lockedWallets.length) return;
          const avail = BigInt(lockedWallets[0].available_balance_minor);
          if (avail < rem) {
            throw new BadRequestException('Wallet available balance lower than expiring lot balance.');
          }

          const targetAccount =
            lot.program.expiryPolicy === 'RETURN_TO_SPONSOR_POOL'
              ? { id: lot.program.poolLedgerAccountId }
              : await this.ledgerService.ensureSystemAccount(tx, academyId, 'EXPIRED_FUNDING', lot.currency);

          await this.ledgerService.postJournal(tx, {
            academyId,
            transactionType: 'FUNDING_EXPIRY',
            businessRefType: 'wallet_funding_lot',
            businessRefId: lot.id,
            description: `Funding lot expired (${lot.program.code}) — policy ${lot.program.expiryPolicy}`,
            currency: lot.currency,
            idempotencyKey: `expiry-${lot.id}-${rem.toString()}`,
            actorId: actorId || null,
            entries: [
              { accountId: lot.wallet.ledgerAccountId, entryType: 'DEBIT', amountMinor: rem, memo: 'Expired student credit' },
              { accountId: targetAccount.id, entryType: 'CREDIT', amountMinor: rem, memo: 'Expired lot settlement' },
            ],
          });

          await tx.walletFundingLot.update({
            where: { id: lot.id },
            data: { remainingAmountMinor: 0n, expiredAmountMinor: { increment: rem }, status: 'EXPIRED' },
          });
          await tx.wallet.update({
            where: { id: lot.walletId },
            data: { availableBalanceMinor: { decrement: rem }, version: { increment: 1 } },
          });
          await tx.sponsorshipProgram.update({
            where: { id: lot.programId },
            data: {
              expiredAmountMinor: { increment: rem },
              ...(lot.program.expiryPolicy === 'RETURN_TO_SPONSOR_POOL'
                ? { returnedAmountMinor: { increment: rem } }
                : {}),
            },
          });
          await tx.transactionalOutboxEvent.create({
            data: {
              academyId,
              eventType: 'FUNDS_EXPIRED',
              entityType: 'wallet_funding_lot',
              entityId: lot.id,
              payload: { walletId: lot.walletId, studentId: lot.wallet.studentId, amountMinor: rem.toString() },
            },
          });
          expiredCount++;
          totalExpiredMinor += rem;
        });
      } catch {
        // Leave lot untouched for retry; reconcile logs any structural discrepancy
      }
    }

    return serializeBigInt({ expiredCount, totalExpiredMinor });
  }

  /** Expire overdue wallet holds and restore available balances cleanly */
  async releaseExpiredHolds(academyId: string) {
    const overdue = await this.prisma.walletHold.findMany({
      where: { status: 'ACTIVE', expiresAt: { lte: new Date() }, wallet: { academyId } },
    });
    let released = 0;
    for (const h of overdue) {
      await this.prisma.$transaction(async (tx) => {
        const locked: any[] = await tx.$queryRawUnsafe(
          `SELECT id, status, amount_minor, wallet_id, lot_breakdown_json FROM wallet_holds WHERE id = $1::uuid FOR UPDATE`,
          h.id,
        );
        if (!locked.length || locked[0].status !== 'ACTIVE') return;
        const hold = locked[0];
        const amt = BigInt(hold.amount_minor);
        const wallet = await tx.wallet.findUnique({ where: { id: hold.wallet_id } });
        if (!wallet) return;

        const reservedAcct = await this.ledgerService.ensureSystemAccount(tx, academyId, 'STUDENT_RESERVED', wallet.currency);
        await this.ledgerService.postJournal(tx, {
          academyId,
          transactionType: 'HOLD_EXPIRED_RELEASE',
          businessRefType: 'wallet_hold',
          businessRefId: hold.id,
          description: `Expired reservation hold released`,
          currency: wallet.currency,
          idempotencyKey: `hold-expire-${hold.id}`,
          entries: [
            { accountId: reservedAcct.id, entryType: 'DEBIT', amountMinor: amt },
            { accountId: wallet.ledgerAccountId, entryType: 'CREDIT', amountMinor: amt },
          ],
        });

        await tx.wallet.update({
          where: { id: wallet.id },
          data: {
            availableBalanceMinor: { increment: amt },
            reservedBalanceMinor: { decrement: amt },
            version: { increment: 1 },
          },
        });
        const breakdown = Array.isArray(hold.lot_breakdown_json) ? hold.lot_breakdown_json : [];
        for (const b of breakdown) {
          await tx.walletFundingLot.update({
            where: { id: b.fundingLotId },
            data: {
              remainingAmountMinor: { increment: BigInt(b.amountMinor) },
              reservedAmountMinor: { decrement: BigInt(b.amountMinor) },
            },
          });
        }
        await tx.walletHold.update({ where: { id: hold.id }, data: { status: 'EXPIRED' } });
        released++;
      });
    }
    return { releasedCount: released };
  }
}
