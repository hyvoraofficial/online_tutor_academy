import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsService } from '../admissions/admissions.service';
import { normalizeTimezone, formatInTimezone } from '../common/utils/timezone.util';

@Injectable()
export class DemosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly admissionsService: AdmissionsService,
  ) {}

  async createConsultation(academyId: string, dto: any) {
    const startAt = new Date(dto.scheduledStartAt);
    const duration = Number(dto.durationMinutes) || 15;
    const tz = normalizeTimezone(dto.originTimezone);
    return this.prisma.consultationBooking.create({
      data: {
        academyId,
        leadId: dto.leadId || null,
        coordinatorId: dto.coordinatorId || null,
        scheduledStartAt: startAt,
        durationMinutes: duration,
        originTimezone: tz,
        status: 'scheduled',
        parentExpectation: dto.parentExpectation || null,
        notes: dto.notes || null,
      },
    });
  }

  async listConsultations(academyId: string, viewerTz = 'UTC') {
    const rows = await this.prisma.consultationBooking.findMany({
      where: { academyId, deletedAt: null },
      include: { lead: { select: { id: true, leadNumber: true, contactName: true, parentName: true, email: true, studentName: true } } },
      orderBy: { scheduledStartAt: 'asc' },
      take: 100,
    });
    return rows.map((r) => ({ ...r, displayTime: formatInTimezone(r.scheduledStartAt, viewerTz) }));
  }

  async createDemo(academyId: string, dto: any) {
    const startAt = new Date(dto.scheduledStartAt);
    const duration = Number(dto.durationMinutes) || 30;
    const endAt = new Date(startAt.getTime() + duration * 60 * 1000);
    const tz = normalizeTimezone(dto.originTimezone);

    // Prevent tutor double-booking across demos & regular tutoring sessions
    if (dto.tutorId) {
      const [demoConflict, sessionConflict] = await Promise.all([
        this.prisma.demoBooking.findFirst({
          where: {
            academyId,
            tutorId: dto.tutorId,
            deletedAt: null,
            status: { in: ['scheduled', 'confirmed', 'in_progress'] },
            scheduledStartAt: { lt: endAt },
            scheduledEndAt: { gt: startAt },
          },
        }),
        this.prisma.tutoringSession.findFirst({
          where: {
            academyId,
            teacherId: dto.tutorId,
            deletedAt: null,
            status: { in: ['scheduled', 'confirmed', 'in_progress'] },
            scheduledStartAt: { lt: endAt },
            scheduledEndAt: { gt: startAt },
          },
        }),
      ]);
      if (demoConflict || sessionConflict) {
        throw new ConflictException(
          'Selected tutor already has a conflicting demo or tutoring session in that time window.',
        );
      }
    }

    const demo = await this.prisma.demoBooking.create({
      data: {
        academyId,
        leadId: dto.leadId || null,
        studentId: dto.studentId || null,
        subjectId: dto.subjectId || null,
        tutorId: dto.tutorId || null,
        studentName: dto.studentName,
        parentName: dto.parentName,
        parentEmail: String(dto.parentEmail).trim().toLowerCase(),
        parentPhone: dto.parentPhone || null,
        grade: dto.grade || null,
        curriculum: dto.curriculum || null,
        scheduledStartAt: startAt,
        scheduledEndAt: endAt,
        durationMinutes: duration,
        originTimezone: tz,
        status: dto.tutorId ? 'scheduled' : 'requested',
      },
    });

    if (demo.leadId) {
      await this.prisma.lead.update({
        where: { id: demo.leadId },
        data: { status: 'demo_scheduled' },
      });
    }

    return demo;
  }

  async listDemos(academyId: string, filters: { status?: string; tutorId?: string; viewerTz?: string }) {
    const where: any = { academyId, deletedAt: null };
    if (filters.status) where.status = filters.status;
    if (filters.tutorId) where.tutorId = filters.tutorId;

    const rows = await this.prisma.demoBooking.findMany({
      where,
      include: {
        subject: { select: { id: true, name: true } },
        tutor: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        feedbacks: true,
        lead: { select: { id: true, leadNumber: true } },
      },
      orderBy: { scheduledStartAt: 'desc' },
      take: 100,
    });
    const tz = normalizeTimezone(filters.viewerTz);
    return rows.map((r) => ({ ...r, displayTime: formatInTimezone(r.scheduledStartAt, tz) }));
  }

  async updateDemoStatus(academyId: string, id: string, dto: { status: string; cancelReason?: string; attendanceStatus?: string }) {
    const demo = await this.prisma.demoBooking.findFirst({ where: { id, academyId, deletedAt: null } });
    if (!demo) throw new NotFoundException('Demo booking not found.');
    const updated = await this.prisma.demoBooking.update({
      where: { id },
      data: {
        status: dto.status,
        cancelReason: dto.cancelReason ?? demo.cancelReason,
        attendanceStatus: dto.attendanceStatus ?? demo.attendanceStatus,
      },
    });
    if (dto.status === 'completed' && demo.leadId) {
      await this.prisma.lead.update({ where: { id: demo.leadId }, data: { status: 'demo_completed' } });
    }
    return updated;
  }

  async addFeedback(academyId: string, demoId: string, dto: any, user: any) {
    const demo = await this.prisma.demoBooking.findFirst({ where: { id: demoId, academyId, deletedAt: null } });
    if (!demo) throw new NotFoundException('Demo booking not found.');
    return this.prisma.demoFeedback.create({
      data: {
        demoBookingId: demoId,
        authorRole: dto.authorRole || user?.role || 'tutor',
        authorUserId: user?.id || null,
        rating: dto.rating ? Number(dto.rating) : null,
        comments: dto.comments || null,
        recommendedPlan: dto.recommendedPlan || null,
      },
    });
  }

  async convertToAdmission(academyId: string, demoId: string, actorId?: string) {
    const demo = await this.prisma.demoBooking.findFirst({ where: { id: demoId, academyId, deletedAt: null } });
    if (!demo) throw new NotFoundException('Demo booking not found.');
    const nameParts = demo.studentName.trim().split(/\s+/);
    const app = await this.admissionsService.createApplication(
      academyId,
      {
        leadId: demo.leadId,
        studentFirstName: nameParts[0] || demo.studentName,
        studentLastName: nameParts.slice(1).join(' ') || 'Student',
        grade: demo.grade,
        curriculum: demo.curriculum,
        timezone: demo.originTimezone,
        parentName: demo.parentName,
        parentEmail: demo.parentEmail,
        parentPhone: demo.parentPhone || '',
        subjectRequirements: demo.subjectId ? [demo.subjectId] : [],
      },
      actorId,
    );
    await this.prisma.demoBooking.update({
      where: { id: demoId },
      data: { status: 'converted', convertedAppId: app.id },
    });
    return app;
  }

  async getAnalytics(academyId: string) {
    const rows = await this.prisma.demoBooking.groupBy({
      by: ['status'],
      where: { academyId, deletedAt: null },
      _count: { id: true },
    });
    const total = rows.reduce((acc, r) => acc + r._count.id, 0);
    const completed = rows.find((r) => r.status === 'completed')?._count.id || 0;
    const converted = rows.find((r) => r.status === 'converted')?._count.id || 0;
    return {
      total,
      completed,
      converted,
      conversionRatePct: total > 0 ? Number(((converted / total) * 100).toFixed(1)) : 0,
      byStatus: rows.map((r) => ({ status: r.status, count: r._count.id })),
    };
  }
}
