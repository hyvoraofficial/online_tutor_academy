import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeTimezone } from '../common/utils/timezone.util';

@Injectable()
export class TutorMatchingService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Deterministic, explainable rule-based tutor matching engine (BR-04).
   * Works 100% without any external AI provider.
   */
  async recommendTutors(
    academyId: string,
    query: {
      subjectId: string;
      gradeLevel?: string;
      curriculum?: string;
      language?: string;
      studentTimezone?: string;
      preferredDayOfWeek?: number;
    },
  ) {
    const tutors = await this.prisma.teacher.findMany({
      where: { academyId, status: 'active', deletedAt: null },
      include: {
        user: { select: { firstName: true, lastName: true, email: true } },
        tutorProfile: true,
        tutorExpertise: { where: { deletedAt: null } },
        tutorAvailabilities: { where: { deletedAt: null, isBlocked: false } },
        tutorAllocations: { where: { status: 'active', deletedAt: null } },
      },
    });

    const studentTz = normalizeTimezone(query.studentTimezone);

    const scored = tutors.map((t) => {
      let score = 0;
      const reasons: string[] = [];
      const conflicts: string[] = [];

      // 1. Subject expertise (40 pts)
      const subjectMatch = t.tutorExpertise.find((e) => e.subjectId === query.subjectId);
      if (subjectMatch) {
        score += 40;
        reasons.push(`Subject expert (${subjectMatch.proficiency})`);
      } else {
        conflicts.push('No verified expertise record for requested subject');
      }

      // 2. Grade level match (15 pts)
      if (query.gradeLevel) {
        const grades: string[] = Array.isArray(t.tutorProfile?.gradeLevels) ? (t.tutorProfile.gradeLevels as any) : [];
        const expGrade = t.tutorExpertise.some(
          (e) => e.subjectId === query.subjectId && (e.gradeLevel === 'all' || e.gradeLevel.toLowerCase() === query.gradeLevel!.toLowerCase()),
        );
        if (expGrade || grades.some((g) => String(g).toLowerCase() === query.gradeLevel!.toLowerCase())) {
          score += 15;
          reasons.push(`Covers ${query.gradeLevel}`);
        }
      }

      // 3. Curriculum match (15 pts)
      if (query.curriculum) {
        const curr: string[] = Array.isArray(t.tutorProfile?.curricula) ? (t.tutorProfile.curricula as any) : [];
        if (curr.some((c) => String(c).toLowerCase() === query.curriculum!.toLowerCase())) {
          score += 15;
          reasons.push(`Experienced in ${query.curriculum} curriculum`);
        }
      }

      // 4. Language match (10 pts)
      if (query.language) {
        const langs: string[] = Array.isArray(t.tutorProfile?.languages) ? (t.tutorProfile.languages as any) : [];
        if (langs.some((l) => String(l).toLowerCase() === query.language!.toLowerCase())) {
          score += 10;
          reasons.push(`Speaks ${query.language}`);
        }
      }

      // 5. Availability & workload (10 pts)
      const activeStudents = t.tutorAllocations.length;
      const maxLoad = Math.max(1, Math.floor((t.tutorProfile?.maxWeeklyMinutes || 1800) / 60));
      if (activeStudents < maxLoad) {
        score += 10;
        reasons.push(`Available capacity (${activeStudents}/${maxLoad} active allocations)`);
      } else {
        conflicts.push('Tutor is near or at maximum weekly workload');
      }

      // 6. Day-of-week availability + feedback rating (10 pts)
      if (query.preferredDayOfWeek !== undefined) {
        const hasSlot = t.tutorAvailabilities.some((a) => a.dayOfWeek === Number(query.preferredDayOfWeek));
        if (hasSlot) {
          score += 5;
          reasons.push('Has recurring availability on preferred day');
        } else {
          conflicts.push('No published availability slot on preferred day');
        }
      }
      const rating = Number(t.tutorProfile?.ratingAverage || 0);
      if (rating >= 4) {
        score += 5;
        reasons.push(`Strong feedback rating (${rating.toFixed(1)}/5)`);
      }

      // Verification transparency (never auto-claimed)
      const verification = {
        backgroundVerified: Boolean(t.tutorProfile?.backgroundVerified),
        assessmentPassed: Boolean(t.tutorProfile?.assessmentPassed),
        mockDemoPassed: Boolean(t.tutorProfile?.mockDemoPassed),
        status: t.verificationStatus,
      };

      return {
        tutorId: t.id,
        name: `${t.user.firstName} ${t.user.lastName}`.trim(),
        email: t.user.email,
        timezone: t.tutorProfile?.timezone || t.timezone || 'UTC',
        studentTimezone: studentTz,
        matchScore: Math.min(100, score),
        reasons,
        conflicts,
        activeAllocations: activeStudents,
        verification,
      };
    });

    return scored.sort((a, b) => b.matchScore - a.matchScore);
  }

  async assignTutor(
    academyId: string,
    dto: {
      studentId: string;
      teacherId: string;
      subjectId: string;
      allocationType?: string;
      matchScore?: number;
      matchReasons?: string[];
      reason?: string;
    },
    actorId?: string,
  ) {
    const [student, tutor, subject] = await Promise.all([
      this.prisma.student.findFirst({ where: { id: dto.studentId, academyId, deletedAt: null } }),
      this.prisma.teacher.findFirst({ where: { id: dto.teacherId, academyId, deletedAt: null } }),
      this.prisma.subject.findFirst({ where: { id: dto.subjectId, academyId, deletedAt: null } }),
    ]);
    if (!student || !tutor || !subject) {
      throw new NotFoundException('Student, tutor, or subject not found.');
    }

    return this.prisma.$transaction(async (tx) => {
      const allocation = await tx.tutorAllocation.create({
        data: {
          academyId,
          studentId: dto.studentId,
          teacherId: dto.teacherId,
          subjectId: dto.subjectId,
          allocationType: dto.allocationType || 'primary',
          status: 'active',
          matchScore: dto.matchScore ?? null,
          matchReasons: dto.matchReasons ?? [],
          reason: dto.reason || 'Assigned by academic coordinator',
          assignedById: actorId || null,
        },
        include: {
          student: { include: { user: { select: { firstName: true, lastName: true } } } },
          teacher: { include: { user: { select: { firstName: true, lastName: true } } } },
          subject: { select: { id: true, name: true } },
        },
      });

      await tx.tutorAllocationHistory.create({
        data: {
          allocationId: allocation.id,
          action: 'assigned',
          toTeacherId: dto.teacherId,
          changedById: actorId || null,
          reason: dto.reason || null,
        },
      });

      return allocation;
    });
  }

  async reassignTutor(
    academyId: string,
    allocationId: string,
    dto: { newTeacherId: string; reason: string },
    actorId?: string,
  ) {
    const existing = await this.prisma.tutorAllocation.findFirst({
      where: { id: allocationId, academyId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Allocation not found.');
    if (!dto.newTeacherId || dto.newTeacherId === existing.teacherId) {
      throw new BadRequestException('Select a different tutor for reassignment.');
    }
    const newTutor = await this.prisma.teacher.findFirst({
      where: { id: dto.newTeacherId, academyId, deletedAt: null },
    });
    if (!newTutor) throw new NotFoundException('Target tutor not found.');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.tutorAllocation.update({
        where: { id: allocationId },
        data: { teacherId: dto.newTeacherId, reason: dto.reason },
      });
      await tx.tutorAllocationHistory.create({
        data: {
          allocationId,
          action: 'reassigned',
          fromTeacherId: existing.teacherId,
          toTeacherId: dto.newTeacherId,
          changedById: actorId || null,
          reason: dto.reason,
        },
      });
      return updated;
    });
  }

  async listAllocations(academyId: string, studentId?: string, teacherId?: string) {
    return this.prisma.tutorAllocation.findMany({
      where: {
        academyId,
        deletedAt: null,
        ...(studentId ? { studentId } : {}),
        ...(teacherId ? { teacherId } : {}),
      },
      include: {
        student: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        teacher: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        subject: { select: { id: true, name: true, code: true } },
        history: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });
  }

  async assertTeacherOwnsId(academyId: string, userId: string, teacherId: string) {
    const owned = await this.prisma.teacher.findFirst({
      where: { id: teacherId, academyId, userId, deletedAt: null },
    });
    if (!owned) {
      throw new NotFoundException('Tutor can only modify their own availability.');
    }
  }

  async setAvailability(academyId: string, teacherId: string, slots: any[]) {
    const tutor = await this.prisma.teacher.findFirst({ where: { id: teacherId, academyId, deletedAt: null } });
    if (!tutor) throw new NotFoundException('Tutor not found.');
    return this.prisma.$transaction(async (tx) => {
      await tx.tutorAvailability.updateMany({
        where: { academyId, teacherId, isRecurring: true, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      const created = [];
      for (const s of slots) {
        created.push(
          await tx.tutorAvailability.create({
            data: {
              academyId,
              teacherId,
              dayOfWeek: Number(s.dayOfWeek),
              startTime: s.startTime,
              endTime: s.endTime,
              timezone: normalizeTimezone(s.timezone || tutor.timezone),
              isRecurring: s.isRecurring ?? true,
              specificDate: s.specificDate ? new Date(s.specificDate) : null,
              isBlocked: Boolean(s.isBlocked),
              note: s.note || null,
            },
          }),
        );
      }
      return created;
    });
  }

  async getAvailability(academyId: string, teacherId: string) {
    return this.prisma.tutorAvailability.findMany({
      where: { academyId, teacherId, deletedAt: null },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async verifyTutor(
    academyId: string,
    teacherId: string,
    dto: { backgroundVerified?: boolean; assessmentPassed?: boolean; mockDemoPassed?: boolean; verificationStatus?: string },
    actorId: string,
  ) {
    const tutor = await this.prisma.teacher.findFirst({ where: { id: teacherId, academyId, deletedAt: null } });
    if (!tutor) throw new NotFoundException('Tutor not found.');
    return this.prisma.$transaction(async (tx) => {
      const profile = await tx.tutorProfile.upsert({
        where: { teacherId },
        update: {
          backgroundVerified: dto.backgroundVerified ?? undefined,
          assessmentPassed: dto.assessmentPassed ?? undefined,
          mockDemoPassed: dto.mockDemoPassed ?? undefined,
        },
        create: {
          academyId,
          teacherId,
          backgroundVerified: Boolean(dto.backgroundVerified),
          assessmentPassed: Boolean(dto.assessmentPassed),
          mockDemoPassed: Boolean(dto.mockDemoPassed),
        },
      });
      const allPassed = profile.backgroundVerified && profile.assessmentPassed && profile.mockDemoPassed;
      await tx.teacher.update({
        where: { id: teacherId },
        data: {
          verificationStatus: dto.verificationStatus || (allPassed ? 'verified' : 'in_review'),
          verifiedById: actorId,
          verifiedAt: new Date(),
        },
      });
      return profile;
    });
  }
}
