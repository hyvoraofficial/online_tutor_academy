import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { serializeBigInt, groupTotalsByCurrency, computeHourlyEarningMinor } from '../common/utils/money.util';

@Injectable()
export class CompensationService {
  constructor(private readonly prisma: PrismaService) {}

  async listRates(academyId: string, teacherId?: string) {
    const rows = await this.prisma.tutorRate.findMany({
      where: { academyId, deletedAt: null, ...(teacherId ? { teacherId } : {}) },
      include: {
        teacher: { include: { user: { select: { firstName: true, lastName: true } } } },
        subject: { select: { id: true, name: true } },
      },
      orderBy: { effectiveFrom: 'desc' },
    });
    return serializeBigInt(rows);
  }

  async createRate(academyId: string, dto: any, actorId: string) {
    const rateMinor = BigInt(Math.round(Number(dto.rateMinor)));
    if (rateMinor < 0n) throw new BadRequestException('rateMinor cannot be negative.');
    const rate = await this.prisma.tutorRate.create({
      data: {
        academyId,
        teacherId: dto.teacherId,
        subjectId: dto.subjectId || null,
        sessionType: dto.sessionType || 'regular',
        rateModel: dto.rateModel || 'hourly',
        rateMinor,
        currency: String(dto.currency || 'USD').toUpperCase(),
        effectiveFrom: new Date(dto.effectiveFrom),
        effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : null,
        approvalStatus: dto.approvalStatus || 'approved',
        approvedById: actorId,
      },
    });
    return serializeBigInt(rate);
  }

  /**
   * Resolve best effective rate for a session. Never mutates historical earnings.
   */
  async findApplicableRate(
    academyId: string,
    teacherId: string,
    subjectId: string,
    sessionType: string,
    onDate: Date,
  ) {
    const candidates = await this.prisma.tutorRate.findMany({
      where: {
        academyId,
        teacherId,
        deletedAt: null,
        approvalStatus: 'approved',
        effectiveFrom: { lte: onDate },
        OR: [{ effectiveTo: null }, { effectiveTo: { gte: onDate } }],
      },
      orderBy: { effectiveFrom: 'desc' },
    });
    return (
      candidates.find((c) => c.subjectId === subjectId && c.sessionType === sessionType) ||
      candidates.find((c) => !c.subjectId && c.sessionType === sessionType) ||
      candidates.find((c) => c.subjectId === subjectId && c.sessionType === 'regular') ||
      candidates[0] ||
      null
    );
  }

  async listEarnings(academyId: string, filters: { teacherId?: string; status?: string }, user: any) {
    let scopedTeacherId = filters.teacherId;
    if (user.role === 'TEACHER') {
      const tutor = await this.prisma.teacher.findFirst({ where: { academyId, userId: user.id, deletedAt: null } });
      if (!tutor) throw new ForbiddenException('Tutor profile not found.');
      if (scopedTeacherId && scopedTeacherId !== tutor.id) {
        throw new ForbiddenException('Tutors can only view their own earnings.');
      }
      scopedTeacherId = tutor.id;
    }

    const rows = await this.prisma.tutorEarning.findMany({
      where: {
        academyId,
        ...(scopedTeacherId ? { teacherId: scopedTeacherId } : {}),
        ...(filters.status ? { status: filters.status } : {}),
      },
      include: {
        teacher: { include: { user: { select: { firstName: true, lastName: true } } } },
        session: { select: { id: true, title: true, sessionType: true, scheduledStartAt: true, actualDurationMinutes: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    return serializeBigInt({
      items: rows,
      totalsByCurrency: groupTotalsByCurrency(rows, (r) => r.amountMinor),
    });
  }

  async createPayrollDraft(academyId: string, dto: { periodStart: string; periodEnd: string; currency: string }) {
    const start = new Date(dto.periodStart);
    const end = new Date(dto.periodEnd);
    const currency = String(dto.currency || 'USD').toUpperCase();

    const eligibleEarnings = await this.prisma.tutorEarning.findMany({
      where: {
        academyId,
        currency,
        status: { in: ['pending', 'approved'] },
        payrollItem: null,
        createdAt: { gte: start, lte: new Date(end.getTime() + 86400000 - 1) },
      },
    });
    if (eligibleEarnings.length === 0) {
      throw new BadRequestException('No unpaid earnings found for this period and currency.');
    }

    const totalMinor = eligibleEarnings.reduce((acc, e) => acc + e.amountMinor, 0n);
    const runNumber = `PR-${new Date().getUTCFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const run = await this.prisma.$transaction(async (tx) => {
      const pr = await tx.payrollRun.create({
        data: {
          academyId,
          runNumber,
          periodStart: start,
          periodEnd: end,
          currency,
          totalMinor,
          status: 'draft',
          items: {
            create: eligibleEarnings.map((e) => ({
              teacherId: e.teacherId,
              earningId: e.id,
              baseMinor: e.amountMinor,
              adjustmentMinor: 0n,
              netMinor: e.amountMinor,
              currency: e.currency,
            })),
          },
        },
        include: { items: true },
      });
      return pr;
    });

    return serializeBigInt(run);
  }

  async listPayrollRuns(academyId: string) {
    const rows = await this.prisma.payrollRun.findMany({
      where: { academyId },
      include: { _count: { select: { items: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return serializeBigInt(rows);
  }

  async advancePayrollStatus(
    academyId: string,
    runId: string,
    dto: { status: 'under_review' | 'approved' | 'paid'; paymentRef?: string },
    actorId: string,
  ) {
    const run = await this.prisma.payrollRun.findFirst({
      where: { id: runId, academyId },
      include: { items: true },
    });
    if (!run) throw new NotFoundException('Payroll run not found.');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.payrollRun.update({
        where: { id: runId },
        data: {
          status: dto.status,
          approvedById: dto.status === 'approved' ? actorId : run.approvedById,
          approvedAt: dto.status === 'approved' ? new Date() : run.approvedAt,
          paidAt: dto.status === 'paid' ? new Date() : run.paidAt,
          paymentRef: dto.paymentRef ?? run.paymentRef,
        },
      });
      const earningIds = run.items.map((i) => i.earningId).filter(Boolean) as string[];
      if (earningIds.length > 0 && (dto.status === 'approved' || dto.status === 'paid')) {
        await tx.tutorEarning.updateMany({
          where: { id: { in: earningIds } },
          data: {
            status: dto.status,
            approvedById: dto.status === 'approved' ? actorId : undefined,
            approvedAt: dto.status === 'approved' ? new Date() : undefined,
            paidAt: dto.status === 'paid' ? new Date() : undefined,
          },
        });
      }
      await tx.auditLog.create({
        data: {
          academyId,
          actorId,
          action: `PAYROLL_${dto.status.toUpperCase()}`,
          entityType: 'payroll_run',
          entityId: runId,
          changes: { runNumber: run.runNumber, totalMinor: run.totalMinor.toString(), currency: run.currency, paymentRef: dto.paymentRef || null },
        },
      });
      return serializeBigInt(updated);
    });
  }

  /** Helper exported for unit testing & session completion tx */
  calculateEarningAmount(rateModel: string, rateMinor: bigint, billableMinutes: number): bigint {
    if (rateModel === 'per_session') return rateMinor;
    return computeHourlyEarningMinor(rateMinor, billableMinutes);
  }
}
