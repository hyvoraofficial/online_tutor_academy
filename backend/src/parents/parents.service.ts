import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { serializeBigInt } from '../common/utils/money.util';
import { formatInTimezone } from '../common/utils/timezone.util';

@Injectable()
export class ParentsService {
  constructor(private readonly prisma: PrismaService) {}

  async listParents(academyId: string, search?: string) {
    const where: any = { academyId, deletedAt: null };
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }
    return this.prisma.parentProfile.findMany({
      where,
      include: {
        studentLinks: {
          where: { deletedAt: null },
          include: {
            student: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
            permissions: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async linkChild(academyId: string, dto: { parentProfileId: string; studentId: string; relationship?: string; isPrimary?: boolean }, actorId?: string) {
    const [parent, student] = await Promise.all([
      this.prisma.parentProfile.findFirst({ where: { id: dto.parentProfileId, academyId, deletedAt: null } }),
      this.prisma.student.findFirst({ where: { id: dto.studentId, academyId, deletedAt: null } }),
    ]);
    if (!parent || !student) throw new NotFoundException('Parent or student not found in this institution.');

    const link = await this.prisma.parentStudentLink.upsert({
      where: { uq_parent_student_link: { parentProfileId: parent.id, studentId: student.id } },
      update: { status: 'active', isVerified: true, verifiedById: actorId || null, verifiedAt: new Date(), revokedAt: null },
      create: {
        academyId,
        parentProfileId: parent.id,
        studentId: student.id,
        relationship: dto.relationship || 'parent',
        isPrimary: dto.isPrimary ?? false,
        isVerified: true,
        verifiedById: actorId || null,
        verifiedAt: new Date(),
        status: 'active',
      },
    });
    for (const code of ['view_academics', 'view_attendance', 'view_schedule', 'manage_billing', 'message_tutor']) {
      await this.prisma.guardianPermission.upsert({
        where: { uq_guardian_permission: { linkId: link.id, permissionCode: code } },
        update: { allowed: true },
        create: { linkId: link.id, permissionCode: code, allowed: true },
      });
    }
    return link;
  }

  async revokeLink(academyId: string, linkId: string) {
    const link = await this.prisma.parentStudentLink.findFirst({ where: { id: linkId, academyId, deletedAt: null } });
    if (!link) throw new NotFoundException('Link not found.');
    return this.prisma.parentStudentLink.update({
      where: { id: linkId },
      data: { status: 'revoked', revokedAt: new Date() },
    });
  }

  /** Strict parent-self portal: returns ONLY verified, active linked children. */
  async getMyChildren(academyId: string, userId: string) {
    const parent = await this.prisma.parentProfile.findFirst({
      where: { academyId, userId, deletedAt: null },
      include: {
        studentLinks: {
          where: { status: 'active', isVerified: true, deletedAt: null },
          include: {
            student: {
              include: {
                user: { select: { firstName: true, lastName: true, email: true, timezone: true } },
                tutorAllocations: {
                  where: { status: 'active', deletedAt: null },
                  include: {
                    subject: { select: { id: true, name: true } },
                    teacher: { include: { user: { select: { firstName: true, lastName: true } } } },
                  },
                },
                studentPackages: {
                  where: { status: 'active', deletedAt: null },
                  include: { package: { select: { name: true } }, creditAccount: true },
                },
              },
            },
            permissions: true,
          },
        },
      },
    });
    if (!parent) {
      return { parent: null, children: [] };
    }
    return serializeBigInt({
      parent: {
        id: parent.id,
        fullName: parent.fullName,
        email: parent.email,
        phone: parent.phone,
        timezone: parent.timezone,
        country: parent.country,
      },
      children: parent.studentLinks.map((l) => ({
        linkId: l.id,
        relationship: l.relationship,
        permissions: l.permissions,
        student: l.student,
      })),
    });
  }

  /**
   * Read-only Guardian Information summary for the Student portal (three-portal architecture).
   * Never exposes passwords, session tokens, or private parent communications.
   */
  async getGuardiansForStudentUser(academyId: string, userId: string) {
    const student = await this.prisma.student.findFirst({
      where: { academyId, userId, deletedAt: null },
      select: {
        id: true,
        parentName: true,
        parentPhone: true,
        parentEmail: true,
        fatherName: true,
        motherName: true,
      },
    });
    if (!student) return { emergencySummary: null, guardians: [] };

    const links = await this.prisma.parentStudentLink.findMany({
      where: { academyId, studentId: student.id, status: 'active', deletedAt: null },
      include: {
        parent: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            country: true,
            timezone: true,
            preferredChannel: true,
          },
        },
        permissions: { select: { permissionCode: true, allowed: true } },
      },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });

    return {
      emergencySummary: {
        primaryName: student.parentName,
        phone: student.parentPhone,
        email: student.parentEmail,
      },
      guardians: links.map((l) => ({
        linkId: l.id,
        relationship: l.relationship,
        isPrimary: l.isPrimary,
        isVerified: l.isVerified,
        fullName: l.parent.fullName,
        email: l.parent.email,
        phone: l.parent.phone,
        preferredChannel: l.parent.preferredChannel,
        country: l.parent.country,
        timezone: l.parent.timezone,
        consents: l.permissions,
      })),
    };
  }

  async verifyParentChildAccess(academyId: string, userId: string, studentId: string) {
    const link = await this.prisma.parentStudentLink.findFirst({
      where: {
        academyId,
        studentId,
        status: 'active',
        isVerified: true,
        deletedAt: null,
        parent: { userId, deletedAt: null },
      },
    });
    if (!link) {
      throw new ForbiddenException('You are not authorized to access records for this student.');
    }
    return link;
  }

  async getChildDashboard(academyId: string, userId: string, studentId: string, viewerTz = 'UTC') {
    await this.verifyParentChildAccess(academyId, userId, studentId);
    const parent = await this.prisma.parentProfile.findFirst({ where: { academyId, userId, deletedAt: null } });
    const tz = parent?.timezone || viewerTz || 'UTC';

    const [sessions, packages, invoices, progress, examAttempts, notes] = await Promise.all([
      this.prisma.tutoringSession.findMany({
        where: { academyId, deletedAt: null, participants: { some: { studentId } } },
        include: {
          subject: { select: { name: true } },
          teacher: { include: { user: { select: { firstName: true, lastName: true } } } },
          academicNote: true,
        },
        orderBy: { scheduledStartAt: 'desc' },
        take: 20,
      }),
      this.prisma.studentPackage.findMany({
        where: { academyId, studentId, deletedAt: null },
        include: { package: true, creditAccount: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.invoice.findMany({
        where: { academyId, studentId },
        include: { items: true },
        orderBy: { issuedAt: 'desc' },
        take: 20,
      }),
      this.prisma.progressReport.findMany({
        where: { academyId, studentId },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      this.prisma.liveExamAttempt.findMany({
        where: { academyId, studentId, status: { in: ['SUBMITTED', 'EVALUATED'] } },
        include: { liveExam: { select: { title: true, totalMarks: true } } },
        orderBy: { submittedAt: 'desc' },
        take: 10,
      }),
      this.prisma.learningPlan.findMany({
        where: { academyId, studentId, deletedAt: null },
        include: { subject: { select: { name: true } }, objectives: true, milestones: true },
      }),
    ]);

    return serializeBigInt({
      studentId,
      timezone: tz,
      sessions: sessions.map((s) => ({ ...s, displayTime: formatInTimezone(s.scheduledStartAt, tz) })),
      packages,
      invoices,
      progressReports: progress,
      assessments: examAttempts,
      learningPlans: notes,
    });
  }
}
