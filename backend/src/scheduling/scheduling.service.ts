import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CompensationService } from '../compensation/compensation.service';
import {
  normalizeTimezone,
  formatInTimezone,
  expandRecurringOccurrences,
} from '../common/utils/timezone.util';
import { serializeBigInt } from '../common/utils/money.util';

@Injectable()
export class SchedulingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly compensationService: CompensationService,
  ) {}

  async createSession(academyId: string, dto: any) {
    const startAt = new Date(dto.scheduledStartAt);
    const durationMins = Math.round(Number(dto.durationMinutes) || 60);
    if (durationMins <= 0) throw new BadRequestException('durationMinutes must be positive.');
    const endAt = new Date(startAt.getTime() + durationMins * 60 * 1000);
    const originTz = normalizeTimezone(dto.originTimezone);

    // Overlap check for tutor (across tutoring sessions & demos)
    const [tutorConflict, demoConflict] = await Promise.all([
      this.prisma.tutoringSession.findFirst({
        where: {
          academyId,
          teacherId: dto.teacherId,
          deletedAt: null,
          status: { in: ['scheduled', 'confirmed', 'in_progress'] },
          scheduledStartAt: { lt: endAt },
          scheduledEndAt: { gt: startAt },
        },
      }),
      this.prisma.demoBooking.findFirst({
        where: {
          academyId,
          tutorId: dto.teacherId,
          deletedAt: null,
          status: { in: ['scheduled', 'confirmed', 'in_progress'] },
          scheduledStartAt: { lt: endAt },
          scheduledEndAt: { gt: startAt },
        },
      }),
    ]);

    if (tutorConflict || demoConflict) {
      throw new ConflictException(
        'Tutor has a conflicting session or demo booking during this UTC time range.',
      );
    }

    const roomId = `ScholarB_${academyId.replace(/-/g, '').slice(0, 8)}_${crypto.randomBytes(5).toString('hex')}`;
    const jitsiDomain = process.env.JITSI_DOMAIN?.trim() || 'meet.jit.si';

    const studentIds: string[] = Array.isArray(dto.studentIds) ? dto.studentIds : [];
    const session = await this.prisma.tutoringSession.create({
      data: {
        academyId,
        teacherId: dto.teacherId,
        subjectId: dto.subjectId,
        title: dto.title,
        sessionType: dto.sessionType || 'regular',
        scheduledStartAt: startAt,
        scheduledEndAt: endAt,
        scheduledDurationMinutes: durationMins,
        originTimezone: originTz,
        status: 'scheduled',
        meetingProvider: dto.meetingProvider || 'jitsi',
        meetingRoomId: roomId,
        meetingUrl: `https://${jitsiDomain}/${roomId}`,
        participants: studentIds.length
          ? {
              create: studentIds.map((studentId) => ({
                studentId,
                studentPackageId: dto.studentPackageId || null,
              })),
            }
          : undefined,
      },
      include: { participants: true, subject: { select: { name: true } } },
    });

    return { ...session, displayTime: formatInTimezone(session.scheduledStartAt, originTz) };
  }

  async createRecurringSchedule(academyId: string, dto: any) {
    const originTz = normalizeTimezone(dto.originTimezone);
    const startsOn = new Date(dto.startsOn);
    const endsOn = dto.endsOn ? new Date(dto.endsOn) : null;
    const durationMinutes = Math.round(Number(dto.durationMinutes) || 60);
    const maxOccurrences = Math.min(24, Number(dto.generateCount) || 8);

    const schedule = await this.prisma.recurringSchedule.create({
      data: {
        academyId,
        teacherId: dto.teacherId,
        subjectId: dto.subjectId,
        studentIds: Array.isArray(dto.studentIds) ? dto.studentIds : [],
        title: dto.title,
        sessionType: dto.sessionType || 'regular',
        dayOfWeek: Number(dto.dayOfWeek),
        localStartTime: dto.localStartTime,
        durationMinutes,
        originTimezone: originTz,
        startsOn,
        endsOn,
        status: 'active',
      },
    });

    const occurrences = expandRecurringOccurrences({
      dayOfWeek: schedule.dayOfWeek,
      localStartTime: schedule.localStartTime,
      durationMinutes,
      originTimezone: originTz,
      startsOn,
      endsOn,
      maxOccurrences,
    });

    const createdSessions = [];
    const warnings: string[] = [];
    for (const occ of occurrences) {
      if (occ.dstWarning) warnings.push(occ.dstWarning);
      try {
        const s = await this.createSession(academyId, {
          teacherId: dto.teacherId,
          subjectId: dto.subjectId,
          title: dto.title,
          sessionType: dto.sessionType || 'regular',
          scheduledStartAt: occ.startAt.toISOString(),
          durationMinutes,
          originTimezone: originTz,
          studentIds: dto.studentIds || [],
          studentPackageId: dto.studentPackageId,
        });
        await this.prisma.tutoringSession.update({
          where: { id: s.id },
          data: { recurringScheduleId: schedule.id },
        });
        createdSessions.push(s);
      } catch (err: any) {
        warnings.push(`Skipped ${occ.startAt.toISOString()}: ${err.message}`);
      }
    }

    return { schedule, createdCount: createdSessions.length, warnings, sessions: createdSessions };
  }

  async listCalendar(
    academyId: string,
    query: { from?: string; to?: string; teacherId?: string; studentId?: string; viewerTz?: string },
    user: any,
  ) {
    const where: any = { academyId, deletedAt: null };
    if (query.from || query.to) {
      where.scheduledStartAt = {};
      if (query.from) where.scheduledStartAt.gte = new Date(query.from);
      if (query.to) where.scheduledStartAt.lte = new Date(query.to);
    }

    if (user.role === 'TEACHER') {
      const tutor = await this.prisma.teacher.findFirst({ where: { academyId, userId: user.id, deletedAt: null } });
      if (!tutor) return [];
      where.teacherId = tutor.id;
    } else if (user.role === 'STUDENT') {
      const std = await this.prisma.student.findFirst({ where: { academyId, userId: user.id, deletedAt: null } });
      if (!std) return [];
      where.participants = { some: { studentId: std.id } };
    } else if (user.role === 'PARENT') {
      const links = await this.prisma.parentStudentLink.findMany({
        where: { academyId, status: 'active', isVerified: true, deletedAt: null, parent: { userId: user.id } },
        select: { studentId: true },
      });
      if (links.length === 0) return [];
      where.participants = { some: { studentId: { in: links.map((l) => l.studentId) } } };
    } else {
      if (query.teacherId) where.teacherId = query.teacherId;
      if (query.studentId) where.participants = { some: { studentId: query.studentId } };
    }

    const tz = normalizeTimezone((query as any).tz || query.viewerTz);
    const sessions = await this.prisma.tutoringSession.findMany({
      where,
      include: {
        subject: { select: { id: true, name: true } },
        teacher: { include: { user: { select: { firstName: true, lastName: true } } } },
        participants: { include: { student: { include: { user: { select: { firstName: true, lastName: true } } } } } },
        academicNote: true,
      },
      orderBy: { scheduledStartAt: 'asc' },
      take: 200,
    });

    return sessions.map((s) => ({
      ...s,
      viewerTimezone: tz,
      displayStart: formatInTimezone(s.scheduledStartAt, tz),
      displayEnd: formatInTimezone(s.scheduledEndAt, tz),
    }));
  }

  /**
   * CRITICAL ATOMIC BUSINESS TRANSACTION (Section 34)
   * Completing an eligible tutoring session atomically performs:
   * 1. Authz & ownership verification
   * 2. Idempotency guard (never double-completes, double-deducts, or double-pays)
   * 3. Attendance & actual duration recording
   * 4. Integer-minute credit deduction + CreditTransaction ledger entry
   * 5. Tutor rate snapshot + immutable TutorEarning creation
   * 6. Session academic note persistence
   * 7. Audit log + notification/outbox scheduled task
   */
  async completeSession(
    academyId: string,
    sessionId: string,
    dto: {
      idempotencyKey?: string;
      actualDurationMinutes: number;
      attendanceStatus?: string;
      topicsCovered?: string;
      objectivesMet?: string;
      participation?: string;
      understanding?: string;
      strengths?: string;
      improvements?: string;
      homeworkAssigned?: string;
      nextSteps?: string;
      notes?: string;
    },
    user: any,
  ) {
    const idempKey =
      dto.idempotencyKey?.trim() || `session-complete-${sessionId}`;
    const actualMins = Math.round(Number(dto.actualDurationMinutes));
    if (!Number.isInteger(actualMins) || actualMins <= 0 || actualMins > 600) {
      throw new BadRequestException('actualDurationMinutes must be an integer between 1 and 600.');
    }

    const session = await this.prisma.tutoringSession.findFirst({
      where: { id: sessionId, academyId, deletedAt: null },
      include: { participants: true, teacher: true },
    });
    if (!session) throw new NotFoundException('Tutoring session not found.');

    // Validate ownership: only assigned Tutor or Admin
    if (user.role === 'TEACHER') {
      if (session.teacher.userId !== user.id) {
        throw new ForbiddenException('Only the assigned tutor or an administrator can complete this session.');
      }
    } else if (user.role !== 'ACADEMY_ADMIN') {
      throw new ForbiddenException('Not authorized to complete sessions.');
    }

    // Idempotent short-circuit if already completed
    if (session.status === 'completed') {
      const existingEarning = await this.prisma.tutorEarning.findUnique({
        where: { uq_tutor_earning_session: { sessionId, teacherId: session.teacherId } },
      });
      return serializeBigInt({
        idempotentReplay: true,
        session,
        tutorEarning: existingEarning,
      });
    }

    if (['cancelled', 'rescheduled'].includes(session.status)) {
      throw new BadRequestException(`Cannot complete a session with status "${session.status}".`);
    }

    // Resolve applicable tutor compensation rate snapshot BEFORE tx
    const rate = await this.compensationService.findApplicableRate(
      academyId,
      session.teacherId,
      session.subjectId,
      session.sessionType,
      new Date(),
    );

    const txResult = await this.prisma.$transaction(async (tx) => {
      // Atomic conditional update to prevent concurrent double completion
      const updatedCount = await tx.tutoringSession.updateMany({
        where: {
          id: sessionId,
          academyId,
          status: { notIn: ['completed', 'cancelled'] },
        },
        data: {
          status: 'completed',
          actualDurationMinutes: actualMins,
          actualEndAt: new Date(),
          completedById: user.id,
          completedAt: new Date(),
          completionIdempotencyKey: idempKey,
          notes: dto.notes ?? session.notes,
        },
      });
      if (updatedCount.count === 0) {
        throw new ConflictException('Session was already completed concurrently.');
      }

      // Record attendance for participants & tutor
      await tx.sessionAttendance.upsert({
        where: { uq_session_attendance: { sessionId, userId: session.teacher.userId } },
        update: { status: 'present', durationMinutes: actualMins },
        create: {
          sessionId,
          userId: session.teacher.userId,
          participantRole: 'tutor',
          status: 'present',
          durationMinutes: actualMins,
        },
      });

      const creditResults: any[] = [];

      // Deduct integer-minute tutoring credits per participating student
      for (const participant of session.participants) {
        const studentRow = await tx.student.findUnique({ where: { id: participant.studentId } });
        if (studentRow) {
          await tx.sessionAttendance.upsert({
            where: { uq_session_attendance: { sessionId, userId: studentRow.userId } },
            update: { status: dto.attendanceStatus || 'present', durationMinutes: actualMins },
            create: {
              sessionId,
              userId: studentRow.userId,
              participantRole: 'student',
              status: dto.attendanceStatus || 'present',
              durationMinutes: actualMins,
            },
          });
        }

        // Skip credit deduction for free demo sessions
        if (session.sessionType === 'demo') continue;

        const targetPackage = participant.studentPackageId
          ? await tx.studentPackage.findFirst({
              where: { id: participant.studentPackageId, academyId, status: 'active' },
              include: { creditAccount: true },
            })
          : await tx.studentPackage.findFirst({
              where: { academyId, studentId: participant.studentId, status: 'active', expiresAt: { gte: new Date() } },
              include: { creditAccount: true },
              orderBy: { expiresAt: 'asc' },
            });

        if (targetPackage?.creditAccount) {
          const acct = targetPackage.creditAccount;
          const nextBal = acct.balanceMinutes - actualMins;
          if (nextBal < 0 && !acct.allowOverdraft) {
            throw new BadRequestException(
              `Insufficient tutoring credits for student (${acct.balanceMinutes} min remaining, ${actualMins} min required).`,
            );
          }

          await tx.creditAccount.update({
            where: { id: acct.id },
            data: { balanceMinutes: nextBal },
          });
          await tx.studentPackage.update({
            where: { id: targetPackage.id },
            data: {
              remainingMinutes: nextBal,
              consumedMinutes: { increment: actualMins },
            },
          });

          const ledgerTx = await tx.creditTransaction.create({
            data: {
              academyId,
              creditAccountId: acct.id,
              sessionId,
              transactionType: 'SESSION_DEDUCTION',
              minutesDelta: -actualMins,
              balanceAfter: nextBal,
              idempotencyKey: `sess-deduct-${sessionId}-${participant.studentId}`,
              reason: `Completed session: ${session.title} (${actualMins} min)`,
              createdById: user.id,
            },
          });
          creditResults.push(ledgerTx);

          // Emit low-credit automation task if <= 120 minutes remain
          if (nextBal <= 120) {
            await tx.scheduledTask.upsert({
              where: { idempotencyKey: `low-credit-${acct.id}-${nextBal}` },
              update: {},
              create: {
                academyId,
                taskType: 'low_credit_alert',
                entityType: 'student_package',
                entityId: targetPackage.id,
                title: `Low tutoring credit alert (${nextBal} min left)`,
                dueAt: new Date(),
                status: 'pending',
                idempotencyKey: `low-credit-${acct.id}-${nextBal}`,
                payload: { studentId: participant.studentId, remainingMinutes: nextBal },
              },
            });
          }
        }
      }

      // Create immutable rate-snapshot tutor earning record (if rate configured)
      let tutorEarning: any = null;
      if (rate) {
        const earnedMinor = this.compensationService.calculateEarningAmount(
          rate.rateModel,
          rate.rateMinor,
          actualMins,
        );
        tutorEarning = await tx.tutorEarning.create({
          data: {
            academyId,
            teacherId: session.teacherId,
            sessionId,
            appliedRateId: rate.id,
            appliedRateModel: rate.rateModel,
            appliedRateMinor: rate.rateMinor,
            billableMinutes: actualMins,
            amountMinor: earnedMinor,
            currency: rate.currency,
            status: 'pending',
          },
        });
      }

      // Save academic session notes
      if (dto.topicsCovered || dto.homeworkAssigned || dto.strengths || dto.nextSteps) {
        await tx.sessionAcademicNote.upsert({
          where: { sessionId },
          update: {
            topicsCovered: dto.topicsCovered,
            objectivesMet: dto.objectivesMet,
            participation: dto.participation,
            understanding: dto.understanding,
            strengths: dto.strengths,
            improvements: dto.improvements,
            homeworkAssigned: dto.homeworkAssigned,
            nextSteps: dto.nextSteps,
          },
          create: {
            sessionId,
            topicsCovered: dto.topicsCovered,
            objectivesMet: dto.objectivesMet,
            participation: dto.participation,
            understanding: dto.understanding,
            strengths: dto.strengths,
            improvements: dto.improvements,
            homeworkAssigned: dto.homeworkAssigned,
            nextSteps: dto.nextSteps,
          },
        });
      }

      // Audit log
      await tx.auditLog.create({
        data: {
          academyId,
          actorId: user.id,
          action: 'SESSION_COMPLETED',
          entityType: 'tutoring_session',
          entityId: sessionId,
          changes: {
            actualDurationMinutes: actualMins,
            creditDeductions: creditResults.length,
            earningCreated: Boolean(tutorEarning),
          },
        },
      });

      const refreshed = await tx.tutoringSession.findUnique({ where: { id: sessionId } });
      return {
        idempotentReplay: false,
        session: refreshed,
        creditTransactions: creditResults,
        tutorEarning,
      };
    });

    return serializeBigInt(txResult);
  }

  async requestReschedule(academyId: string, sessionId: string, dto: { proposedStartAt: string; proposedTimezone?: string; reason?: string }, userId: string) {
    const session = await this.prisma.tutoringSession.findFirst({ where: { id: sessionId, academyId, deletedAt: null } });
    if (!session) throw new NotFoundException('Session not found.');
    return this.prisma.rescheduleRequest.create({
      data: {
        academyId,
        sessionId,
        requestedById: userId,
        proposedStartAt: new Date(dto.proposedStartAt),
        proposedTimezone: normalizeTimezone(dto.proposedTimezone),
        reason: dto.reason || null,
        status: 'pending',
      },
    });
  }

  async listRescheduleRequests(academyId: string) {
    return this.prisma.rescheduleRequest.findMany({
      where: { academyId },
      include: { session: { select: { id: true, title: true, scheduledStartAt: true, status: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async reviewReschedule(academyId: string, reqId: string, approve: boolean, actorId: string) {
    const req = await this.prisma.rescheduleRequest.findFirst({
      where: { id: reqId, academyId },
      include: { session: true },
    });
    if (!req) throw new NotFoundException('Reschedule request not found.');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.rescheduleRequest.update({
        where: { id: reqId },
        data: { status: approve ? 'approved' : 'rejected', reviewedById: actorId, reviewedAt: new Date() },
      });
      if (approve) {
        const endAt = new Date(req.proposedStartAt.getTime() + req.session.scheduledDurationMinutes * 60 * 1000);
        await tx.tutoringSession.update({
          where: { id: req.sessionId },
          data: {
            scheduledStartAt: req.proposedStartAt,
            scheduledEndAt: endAt,
            originTimezone: req.proposedTimezone,
            status: 'rescheduled',
          },
        });
      }
      return updated;
    });
  }
}
