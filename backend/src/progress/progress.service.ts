import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProgressService {
  constructor(private readonly prisma: PrismaService) {}

  async listLearningPlans(academyId: string, studentId: string | undefined, user: any) {
    let scopedStudentId = studentId;
    if (user.role === 'STUDENT') {
      const s = await this.prisma.student.findFirst({ where: { academyId, userId: user.id, deletedAt: null } });
      if (!s) return [];
      scopedStudentId = s.id;
    } else if (user.role === 'PARENT') {
      if (!scopedStudentId) return [];
      const link = await this.prisma.parentStudentLink.findFirst({
        where: { academyId, studentId: scopedStudentId, status: 'active', isVerified: true, deletedAt: null, parent: { userId: user.id } },
      });
      if (!link) throw new ForbiddenException('Not authorized to access this student learning plan.');
    }
    return this.prisma.learningPlan.findMany({
      where: { academyId, deletedAt: null, ...(scopedStudentId ? { studentId: scopedStudentId } : {}) },
      include: {
        subject: { select: { id: true, name: true } },
        student: { include: { user: { select: { firstName: true, lastName: true } } } },
        objectives: true,
        milestones: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createLearningPlan(academyId: string, dto: any) {
    return this.prisma.learningPlan.create({
      data: {
        academyId,
        studentId: dto.studentId,
        subjectId: dto.subjectId,
        title: dto.title,
        baselineLevel: dto.baselineLevel || null,
        targetLevel: dto.targetLevel || null,
        reviewDate: dto.reviewDate ? new Date(dto.reviewDate) : null,
        objectives: dto.objectives?.length
          ? { create: dto.objectives.map((o: any) => ({ title: o.title, description: o.description || null })) }
          : undefined,
        milestones: dto.milestones?.length
          ? {
              create: dto.milestones.map((m: any) => ({
                title: m.title,
                targetDate: m.targetDate ? new Date(m.targetDate) : null,
              })),
            }
          : undefined,
      },
      include: { objectives: true, milestones: true },
    });
  }

  async updateObjective(objectiveId: string, dto: { progressPercent: number; status?: string }) {
    const pct = Math.max(0, Math.min(100, Math.round(Number(dto.progressPercent))));
    return this.prisma.learningObjective.update({
      where: { id: objectiveId },
      data: { progressPercent: pct, status: dto.status || (pct === 100 ? 'completed' : 'in_progress') },
    });
  }

  async generateProgressReport(academyId: string, studentId: string, dto: { periodType?: string; periodStart: string; periodEnd: string; tutorNotes?: string }, actorId: string) {
    const start = new Date(dto.periodStart);
    const end = new Date(dto.periodEnd);

    const [student, sessions, attempts, plans] = await Promise.all([
      this.prisma.student.findFirst({ where: { id: studentId, academyId, deletedAt: null } }),
      this.prisma.tutoringSession.findMany({
        where: {
          academyId,
          deletedAt: null,
          participants: { some: { studentId } },
          scheduledStartAt: { gte: start, lte: new Date(end.getTime() + 86400000 - 1) },
        },
        include: { subject: { select: { name: true } }, academicNote: true },
      }),
      this.prisma.liveExamAttempt.findMany({
        where: { academyId, studentId, submittedAt: { gte: start, lte: new Date(end.getTime() + 86400000 - 1) } },
        include: { liveExam: { select: { title: true, totalMarks: true } } },
      }),
      this.prisma.learningPlan.findMany({
        where: { academyId, studentId, deletedAt: null },
        include: { objectives: true, milestones: true },
      }),
    ]);
    if (!student) throw new NotFoundException('Student not found.');

    const completedSessions = sessions.filter((s) => s.status === 'completed');
    const totalMinutes = completedSessions.reduce((acc, s) => acc + (s.actualDurationMinutes || 0), 0);
    const allObjectives = plans.flatMap((p) => p.objectives);
    const avgObjectiveProgress = allObjectives.length
      ? Math.round(allObjectives.reduce((acc, o) => acc + o.progressPercent, 0) / allObjectives.length)
      : 0;

    return this.prisma.progressReport.create({
      data: {
        academyId,
        studentId,
        periodType: dto.periodType || 'monthly',
        periodStart: start,
        periodEnd: end,
        tutorNotes: dto.tutorNotes || null,
        createdById: actorId,
        sharedAt: new Date(),
        summaryData: {
          sessionsScheduled: sessions.length,
          sessionsCompleted: completedSessions.length,
          totalTutoringMinutes: totalMinutes,
          assessmentsCompleted: attempts.length,
          averageAssessmentScore: attempts.length
            ? Number(
                (
                  attempts.reduce((a, r) => a + Number(r.score || 0), 0) /
                  attempts.length
                ).toFixed(2),
              )
            : null,
          averageObjectiveProgressPct: avgObjectiveProgress,
          topicsCovered: completedSessions
            .map((s) => s.academicNote?.topicsCovered)
            .filter((t): t is string => Boolean(t)),
        },
      },
    });
  }

  async listReports(academyId: string, studentId?: string, user?: any) {
    let scopedStudentId = studentId;
    if (user?.role === 'STUDENT') {
      const s = await this.prisma.student.findFirst({ where: { academyId, userId: user.id, deletedAt: null } });
      if (!s) return [];
      scopedStudentId = s.id;
    }
    return this.prisma.progressReport.findMany({
      where: { academyId, ...(scopedStudentId ? { studentId: scopedStudentId } : {}) },
      include: { student: { include: { user: { select: { firstName: true, lastName: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
