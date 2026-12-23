import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { WalletService } from '../wallet/wallet.service';
import { serializeBigInt } from '../common/utils/money.util';

@Injectable()
export class SponsorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
    private readonly walletService: WalletService,
  ) {}

  async createSponsor(academyId: string, dto: any, actorId: string) {
    const code = String(dto.code || dto.name).toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 40);
    const sponsor = await this.prisma.sponsor.create({
      data: {
        academyId,
        name: dto.name,
        code,
        sponsorType: dto.sponsorType || 'corporate',
        registrationNo: dto.registrationNo || null,
        taxId: dto.taxId || null,
        contactPerson: dto.contactPerson || null,
        email: dto.email || null,
        phone: dto.phone || null,
        address: dto.address || null,
        partnershipStart: dto.partnershipStart ? new Date(dto.partnershipStart) : null,
        partnershipEnd: dto.partnershipEnd ? new Date(dto.partnershipEnd) : null,
        notes: dto.notes || null,
        status: 'ACTIVE',
      },
    });
    await this.prisma.auditLog.create({
      data: { academyId, actorId, action: 'SPONSOR_CREATED', entityType: 'sponsor', entityId: sponsor.id, changes: { name: sponsor.name, code } },
    });
    return sponsor;
  }

  async listSponsors(academyId: string) {
    return serializeBigInt(
      await this.prisma.sponsor.findMany({
        where: { academyId },
        include: { programs: { select: { id: true, name: true, code: true, committedAmountMinor: true, receivedAmountMinor: true, allocatedAmountMinor: true, utilizedAmountMinor: true, currency: true, status: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async createProgram(academyId: string, dto: any, actorId: string) {
    const sponsor = await this.prisma.sponsor.findFirst({ where: { id: dto.sponsorId, academyId } });
    if (!sponsor) throw new NotFoundException('Sponsor not found.');
    const currency = String(dto.currency || 'INR').toUpperCase();
    const code = String(dto.code || `PRG_${crypto.randomBytes(3).toString('hex')}`).toUpperCase();
    const committedMinor = BigInt(Math.round(Number(dto.committedAmountMinor || 0)));

    const result = await this.prisma.$transaction(async (tx) => {
      const poolAccount = await tx.ledgerAccount.create({
        data: {
          academyId,
          code: `SPONSOR_POOL_${code}_${currency}`,
          name: `Sponsor Pool: ${dto.name} (${currency})`,
          accountType: 'SPONSOR_POOL',
          normalBalance: 'CREDIT',
          currency,
          balanceMinor: 0n,
          referenceType: 'sponsorship_program',
        },
      });

      const program = await tx.sponsorshipProgram.create({
        data: {
          academyId,
          sponsorId: sponsor.id,
          poolLedgerAccountId: poolAccount.id,
          name: dto.name,
          code,
          description: dto.description || null,
          currency,
          committedAmountMinor: committedMinor,
          maxPerStudentMinor: dto.maxPerStudentMinor ? BigInt(Math.round(Number(dto.maxPerStudentMinor))) : null,
          startDate: dto.startDate ? new Date(dto.startDate) : new Date(),
          endDate: dto.endDate ? new Date(dto.endDate) : null,
          expiryPolicy: dto.expiryPolicy || 'RETURN_TO_SPONSOR_POOL',
          refundPolicy: dto.refundPolicy || 'RESTORE_TO_ORIGINAL_LOT',
          makerCheckerRequired: dto.makerCheckerRequired ?? true,
          status: 'ACTIVE',
          spendingPolicy: {
            create: {
              allowedCategories: dto.allowedCategories || [],
              allowedCourseIds: dto.allowedCourseIds || [],
              allowedProductIds: dto.allowedProductIds || [],
              excludedProductIds: dto.excludedProductIds || [],
              allowedProductTypes: dto.allowedProductTypes || [],
            },
          },
        },
        include: { spendingPolicy: true },
      });

      await tx.ledgerAccount.update({
        where: { id: poolAccount.id },
        data: { referenceId: program.id },
      });
      await tx.auditLog.create({
        data: { academyId, actorId, action: 'SPONSORSHIP_PROGRAM_CREATED', entityType: 'sponsorship_program', entityId: program.id, changes: { code, committedMinor: committedMinor.toString(), currency } },
      });
      return program;
    });

    return serializeBigInt(result);
  }

  async listPrograms(academyId: string) {
    const programs = await this.prisma.sponsorshipProgram.findMany({
      where: { academyId },
      include: {
        sponsor: { select: { id: true, name: true, code: true, sponsorType: true } },
        spendingPolicy: true,
        _count: { select: { receipts: true, allocations: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return serializeBigInt(
      programs.map((p) => ({
        ...p,
        unallocatedAmountMinor: p.receivedAmountMinor - p.allocatedAmountMinor,
      })),
    );
  }

  async getProgramUtilization(academyId: string, programId: string) {
    const p = await this.prisma.sponsorshipProgram.findFirst({
      where: { id: programId, academyId },
      include: {
        sponsor: true,
        spendingPolicy: true,
        receipts: { orderBy: { createdAt: 'desc' }, take: 50 },
        fundingLots: { select: { walletId: true, remainingAmountMinor: true, consumedAmountMinor: true, reservedAmountMinor: true, refundedAmountMinor: true, expiredAmountMinor: true } },
      },
    });
    if (!p) throw new NotFoundException('Sponsorship program not found.');

    const uniqueStudents = new Set(p.fundingLots.map((l) => l.walletId)).size;
    const unallocatedMinor = p.receivedAmountMinor - p.allocatedAmountMinor;
    const utilizationPct =
      p.allocatedAmountMinor > 0n
        ? Number((p.utilizedAmountMinor * 10000n) / p.allocatedAmountMinor) / 100
        : 0;

    return serializeBigInt({
      program: p,
      summary: {
        committedMinor: p.committedAmountMinor,
        verifiedReceivedMinor: p.receivedAmountMinor,
        unallocatedMinor,
        allocatedMinor: p.allocatedAmountMinor,
        utilizedMinor: p.utilizedAmountMinor,
        refundedMinor: p.refundedAmountMinor,
        expiredMinor: p.expiredAmountMinor,
        returnedMinor: p.returnedAmountMinor,
        beneficiaryCount: uniqueStudents,
        utilizationPct,
      },
    });
  }

  /** Record offline/bank/gateway sponsor fund receipt (PENDING_VERIFICATION — does NOT credit student wallets). */
  async recordFundReceipt(academyId: string, programId: string, dto: any, actorId: string) {
    const program = await this.prisma.sponsorshipProgram.findFirst({ where: { id: programId, academyId } });
    if (!program) throw new NotFoundException('Sponsorship program not found.');

    const amountMinor = BigInt(Math.round(Number(dto.amountMinor)));
    if (amountMinor <= 0n) throw new BadRequestException('Receipt amountMinor must be positive.');
    const bankRef = String(dto.bankReference || '').trim();
    if (!bankRef) throw new BadRequestException('bankReference is required to prevent duplicate receipts.');

    const idempKey = dto.idempotencyKey?.trim() || `receipt-${academyId}-${bankRef}`;
    const existing = await this.prisma.sponsorFundReceipt.findUnique({ where: { idempotencyKey: idempKey } });
    if (existing) return serializeBigInt(existing);

    const dupRef = await this.prisma.sponsorFundReceipt.findUnique({
      where: { uq_receipt_academy_bank_ref: { academyId, bankReference: bankRef } },
    });
    if (dupRef) throw new ConflictException(`Duplicate bank reference "${bankRef}" already recorded.`);

    const isDemo = process.env.APP_MODE !== 'production';
    const isSimulated = Boolean(dto.isSimulated);
    if (isSimulated && !isDemo) {
      throw new ForbiddenException('Simulated sponsor receipts are blocked in production mode.');
    }

    const receiptNumber = `RCPT-${new Date().getUTCFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const receipt = await this.prisma.$transaction(async (tx) => {
      const r = await tx.sponsorFundReceipt.create({
        data: {
          academyId,
          sponsorId: program.sponsorId,
          programId: program.id,
          receiptNumber,
          amountMinor,
          currency: program.currency,
          paymentMethod: dto.paymentMethod || 'BANK_TRANSFER',
          bankReference: bankRef,
          statementRef: dto.statementRef || null,
          transactionDate: dto.transactionDate ? new Date(dto.transactionDate) : new Date(),
          receivedDate: dto.receivedDate ? new Date(dto.receivedDate) : new Date(),
          remarks: dto.remarks || null,
          status: 'PENDING_VERIFICATION',
          createdById: actorId,
          isSimulated,
          idempotencyKey: idempKey,
        },
      });
      await tx.financialApproval.create({
        data: {
          academyId,
          entityType: 'sponsor_fund_receipt',
          entityId: r.id,
          actionType: 'VERIFY_RECEIPT',
          amountMinor,
          currency: program.currency,
          requestedById: actorId,
          status: 'PENDING',
        },
      });
      await tx.auditLog.create({
        data: { academyId, actorId, action: 'SPONSOR_RECEIPT_RECORDED', entityType: 'sponsor_fund_receipt', entityId: r.id, changes: { receiptNumber, amountMinor: amountMinor.toString(), bankRef } },
      });
      return r;
    });

    return serializeBigInt(receipt);
  }

  /**
   * Verify sponsor receipt (maker-checker enforced when program.makerCheckerRequired=true).
   * Posts balanced double-entry journal: DR Bank Clearing / CR Sponsor Pool.
   */
  async verifyFundReceipt(academyId: string, receiptId: string, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const locked: any[] = await tx.$queryRawUnsafe(
        `SELECT * FROM sponsor_fund_receipts WHERE id = $1::uuid AND academy_id = $2::uuid FOR UPDATE`,
        receiptId,
        academyId,
      );
      if (!locked.length) throw new NotFoundException('Fund receipt not found.');
      const r = locked[0];
      if (r.status === 'VERIFIED') return serializeBigInt({ receipt: r, idempotentReplay: true });
      if (r.status !== 'PENDING_VERIFICATION' && r.status !== 'DRAFT') {
        throw new BadRequestException(`Receipt cannot be verified from status ${r.status}.`);
      }

      const program = await tx.sponsorshipProgram.findUniqueOrThrow({ where: { id: r.program_id } });
      if (program.makerCheckerRequired && r.created_by_id === actorId) {
        throw new ForbiddenException(
          'Maker-checker policy violation: you cannot verify a sponsor receipt that you created.',
        );
      }

      const amt = BigInt(r.amount_minor);
      const bankClearing = await this.ledgerService.ensureSystemAccount(tx, academyId, 'BANK_CLEARING', r.currency);

      const { journal } = await this.ledgerService.postJournal(tx, {
        academyId,
        transactionType: 'SPONSOR_RECEIPT_VERIFIED',
        businessRefType: 'sponsor_fund_receipt',
        businessRefId: r.id,
        description: `Verified sponsor receipt ${r.receipt_number} (${r.payment_method} ref ${r.bank_reference})`,
        currency: r.currency,
        idempotencyKey: `verify-receipt-${r.id}`,
        actorId,
        isSimulated: Boolean(r.is_simulated),
        entries: [
          { accountId: bankClearing.id, entryType: 'DEBIT', amountMinor: amt, memo: `Verified receipt ${r.receipt_number}` },
          { accountId: program.poolLedgerAccountId, entryType: 'CREDIT', amountMinor: amt, memo: `Funding pool ${program.code}` },
        ],
      });

      const updated = await tx.sponsorFundReceipt.update({
        where: { id: receiptId },
        data: { status: 'VERIFIED', verifiedById: actorId, verifiedAt: new Date(), ledgerTransactionId: journal.id },
      });

      await tx.sponsorshipProgram.update({
        where: { id: program.id },
        data: { receivedAmountMinor: { increment: amt } },
      });

      await tx.financialApproval.updateMany({
        where: { entityType: 'sponsor_fund_receipt', entityId: receiptId, status: 'PENDING' },
        data: { status: 'APPROVED', reviewedById: actorId, reviewedAt: new Date() },
      });

      await tx.transactionalOutboxEvent.create({
        data: {
          academyId,
          eventType: 'SPONSOR_RECEIPT_VERIFIED',
          entityType: 'sponsor_fund_receipt',
          entityId: receiptId,
          payload: { programId: program.id, receiptNumber: r.receipt_number, amountMinor: amt.toString(), currency: r.currency },
        },
      });

      return serializeBigInt({ receipt: updated, journalId: journal.id, idempotentReplay: false });
    });
  }

  /** Reject sponsor receipt */
  async rejectFundReceipt(academyId: string, receiptId: string, reason: string, actorId: string) {
    const r = await this.prisma.sponsorFundReceipt.findFirst({ where: { id: receiptId, academyId } });
    if (!r) throw new NotFoundException('Fund receipt not found.');
    if (r.status === 'VERIFIED') throw new BadRequestException('Cannot reject an already verified receipt; use reversal.');
    const updated = await this.prisma.sponsorFundReceipt.update({
      where: { id: receiptId },
      data: { status: 'REJECTED', rejectionReason: reason || 'Rejected by finance', verifiedById: actorId, verifiedAt: new Date() },
    });
    await this.prisma.financialApproval.updateMany({
      where: { entityType: 'sponsor_fund_receipt', entityId: receiptId, status: 'PENDING' },
      data: { status: 'REJECTED', reviewedById: actorId, reviewedAt: new Date(), notes: reason },
    });
    return serializeBigInt(updated);
  }

  /**
   * Allocate verified sponsor funds to a single student wallet atomically.
   * DR Sponsor Pool / CR Student Wallet Entitlement.
   * Creates WalletFundingLot capturing the program's spending policy snapshot.
   */
  async allocateToStudent(
    academyId: string,
    programId: string,
    dto: { studentId: string; amountMinor: number | bigint; expiresAt?: string; reason?: string; idempotencyKey?: string; bulkJobId?: string },
    actorId: string,
    bypassApprovalCheck = false,
  ) {
    const amountMinor = typeof dto.amountMinor === 'bigint' ? dto.amountMinor : BigInt(Math.round(Number(dto.amountMinor)));
    if (amountMinor <= 0n) throw new BadRequestException('Allocation amountMinor must be positive.');

    const idempKey = dto.idempotencyKey?.trim() || `alloc-${programId}-${dto.studentId}-${crypto.randomUUID()}`;

    return this.prisma.$transaction(async (tx) => {
      // Idempotency guard
      const existing = await tx.sponsorAllocation.findUnique({ where: { idempotencyKey: idempKey } });
      if (existing) return serializeBigInt({ allocation: existing, idempotentReplay: true });

      // Lock program row first (deterministic lock order: program -> wallet -> ledger)
      const progRows: any[] = await tx.$queryRawUnsafe(
        `SELECT * FROM sponsorship_programs WHERE id = $1::uuid AND academy_id = $2::uuid FOR UPDATE`,
        programId,
        academyId,
      );
      if (!progRows.length) throw new NotFoundException('Sponsorship program not found.');
      const prog = progRows[0];
      if (prog.status !== 'ACTIVE') throw new BadRequestException(`Program status is ${prog.status}.`);

      const received = BigInt(prog.received_amount_minor);
      const allocated = BigInt(prog.allocated_amount_minor);
      const unallocated = received - allocated;
      if (amountMinor > unallocated) {
        throw new BadRequestException(
          `Insufficient verified unallocated sponsor funds: available=${unallocated.toString()}, requested=${amountMinor.toString()}.`,
        );
      }

      if (prog.max_per_student_minor && amountMinor > BigInt(prog.max_per_student_minor)) {
        throw new BadRequestException('Allocation exceeds program maximum funding per student.');
      }

      const student = await tx.student.findFirst({ where: { id: dto.studentId, academyId, deletedAt: null } });
      if (!student) throw new NotFoundException('Active student not found.');

      const policy = await tx.sponsorSpendingPolicy.findUnique({ where: { programId } });
      const { wallet } = await this.walletService.ensureWalletForStudentTx(tx, academyId, student.id, prog.currency, actorId);

      // Lock wallet row
      await tx.$queryRawUnsafe(`SELECT id FROM wallets WHERE id = $1::uuid FOR UPDATE`, wallet.id);

      const { journal } = await this.ledgerService.postJournal(tx, {
        academyId,
        transactionType: 'SPONSOR_ALLOCATION',
        businessRefType: 'sponsor_allocation',
        businessRefId: idempKey,
        description: `Sponsor allocation (${prog.code}) to student ${student.admissionNumber}`,
        currency: prog.currency,
        idempotencyKey: `jrn-${idempKey}`,
        actorId,
        entries: [
          { accountId: prog.pool_ledger_account_id, entryType: 'DEBIT', amountMinor, memo: `From pool ${prog.code}` },
          { accountId: wallet.ledgerAccountId, entryType: 'CREDIT', amountMinor, memo: `Credited to student wallet` },
        ],
      });

      const allocation = await tx.sponsorAllocation.create({
        data: {
          academyId,
          programId,
          studentId: student.id,
          bulkJobId: dto.bulkJobId || null,
          amountMinor,
          currency: prog.currency,
          expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : prog.end_date || null,
          reason: dto.reason || `Funded under ${prog.name}`,
          status: 'POSTED',
          createdById: actorId,
          approvedById: bypassApprovalCheck ? actorId : actorId,
          postedAt: new Date(),
          ledgerTransactionId: journal.id,
          idempotencyKey: idempKey,
        },
      });

      const lot = await tx.walletFundingLot.create({
        data: {
          walletId: wallet.id,
          programId,
          allocationId: allocation.id,
          currency: prog.currency,
          originalAmountMinor: amountMinor,
          remainingAmountMinor: amountMinor,
          expiresAt: allocation.expiresAt,
          policySnapshotJson: policy
            ? {
                allowedCategories: policy.allowedCategories,
                allowedCourseIds: policy.allowedCourseIds,
                allowedProductIds: policy.allowedProductIds,
                excludedProductIds: policy.excludedProductIds,
                allowedProductTypes: policy.allowedProductTypes,
              }
            : {},
          status: 'ACTIVE',
        },
      });

      await tx.wallet.update({
        where: { id: wallet.id },
        data: { availableBalanceMinor: { increment: amountMinor }, version: { increment: 1 } },
      });

      await tx.sponsorshipProgram.update({
        where: { id: programId },
        data: { allocatedAmountMinor: { increment: amountMinor } },
      });

      // Emit real-time outbox event + in-app notification
      await tx.transactionalOutboxEvent.create({
        data: {
          academyId,
          eventType: 'WALLET_CREDITED',
          entityType: 'wallet',
          entityId: wallet.id,
          audienceUserIds: [student.userId],
          payload: {
            walletId: wallet.id,
            studentId: student.id,
            programId,
            amountMinor: amountMinor.toString(),
            currency: prog.currency,
          },
        },
      });

      await tx.notification.create({
        data: {
          academyId,
          userId: student.userId,
          title: 'ScholarB Wallet Credited',
          message: `₹${(Number(amountMinor) / 100).toLocaleString('en-IN')} credited under ${prog.name}.`,
          type: 'wallet',
        },
      });

      return serializeBigInt({ allocation, lot, journalId: journal.id, idempotentReplay: false });
    });
  }

  /** Resumable, idempotent bulk allocation across N students (never duplicates on retry). */
  async bulkAllocate(
    academyId: string,
    programId: string,
    dto: { studentIds: string[]; amountPerStudentMinor: number; expiresAt?: string; idempotencyKey?: string; reason?: string },
    actorId: string,
  ) {
    const uniqueStudentIds = Array.from(new Set(dto.studentIds || []));
    if (uniqueStudentIds.length === 0) throw new BadRequestException('studentIds must be non-empty.');
    const rawAmt = Number(dto.amountPerStudentMinor);
    if (!Number.isFinite(rawAmt) || rawAmt <= 0) {
      throw new BadRequestException('amountPerStudentMinor must be a positive finite integer.');
    }
    const perStudentMinor = BigInt(Math.round(rawAmt));

    const program = await this.prisma.sponsorshipProgram.findFirst({ where: { id: programId, academyId } });
    if (!program) throw new NotFoundException('Sponsorship program not found.');

    const totalRequired = perStudentMinor * BigInt(uniqueStudentIds.length);
    const jobKey = dto.idempotencyKey?.trim() || `bulk-${programId}-${crypto.randomUUID()}`;

    let job = await this.prisma.bulkAllocationJob.findUnique({ where: { idempotencyKey: jobKey } });
    if (!job) {
      job = await this.prisma.bulkAllocationJob.create({
        data: {
          academyId,
          programId,
          batchCode: `BULK-${new Date().getUTCFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
          totalStudents: uniqueStudentIds.length,
          totalAmountMinor: totalRequired,
          currency: program.currency,
          status: 'PROCESSING',
          idempotencyKey: jobKey,
          createdById: actorId,
          approvedById: actorId,
        },
      });
    }

    let succeeded = 0;
    let failed = 0;
    const errors: Array<{ studentId: string; error: string }> = [];

    for (const studentId of uniqueStudentIds) {
      try {
        await this.allocateToStudent(
          academyId,
          programId,
          {
            studentId,
            amountMinor: perStudentMinor,
            expiresAt: dto.expiresAt,
            reason: dto.reason,
            bulkJobId: job.id,
            idempotencyKey: `${jobKey}:${studentId}`, // deterministic per-student key guarantees zero duplicates on retry!
          },
          actorId,
          true,
        );
        succeeded++;
      } catch (e: any) {
        failed++;
        errors.push({ studentId, error: e.message });
      }
    }

    const finalStatus =
      failed === 0 ? 'COMPLETED' : succeeded === 0 ? 'FAILED' : 'PARTIALLY_COMPLETED';

    const updatedJob = await this.prisma.bulkAllocationJob.update({
      where: { id: job.id },
      data: {
        succeededCount: succeeded,
        failedCount: failed,
        status: finalStatus,
        errorsJson: errors,
        completedAt: new Date(),
      },
    });

    return serializeBigInt(updatedJob);
  }

  async listReceipts(academyId: string) {
    return serializeBigInt(
      await this.prisma.sponsorFundReceipt.findMany({
        where: { academyId },
        include: { sponsor: { select: { name: true, code: true } }, program: { select: { name: true, code: true } } },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    );
  }

  async listAllocations(academyId: string, programId?: string) {
    return serializeBigInt(
      await this.prisma.sponsorAllocation.findMany({
        where: { academyId, ...(programId ? { programId } : {}) },
        include: {
          program: { select: { name: true, code: true } },
          student: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
    );
  }
}
