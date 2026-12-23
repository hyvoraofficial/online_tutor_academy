import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const VALID_APP_STATUSES = [
  'APPLIED',
  'SHORTLISTED',
  'INTERVIEW_SCHEDULED',
  'OFFERED',
  'ACCEPTED',
  'JOINED',
  'REJECTED',
];

@Injectable()
export class CareerService {
  constructor(private readonly prisma: PrismaService) {}

  async listPartners(academyId: string) {
    return this.prisma.hiringPartner.findMany({
      where: { academyId },
      include: { _count: { select: { opportunities: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createPartner(academyId: string, dto: any, actorId: string) {
    if (!dto.companyName?.trim()) throw new BadRequestException('Company name is required.');
    const partner = await this.prisma.hiringPartner.create({
      data: {
        academyId,
        companyName: dto.companyName.trim(),
        industry: dto.industry || null,
        contactPerson: dto.contactPerson || null,
        email: dto.email || null,
        phone: dto.phone || null,
        requiredSkills: Array.isArray(dto.requiredSkills) ? dto.requiredSkills : [],
        status: 'ACTIVE',
      },
    });
    await this.prisma.auditLog.create({
      data: {
        academyId,
        actorId,
        action: 'HIRING_PARTNER_CREATED',
        entityType: 'hiring_partner',
        entityId: partner.id,
        changes: { companyName: partner.companyName },
      },
    });
    return partner;
  }

  async listOpportunities(academyId: string, status?: string, type?: string) {
    const where: any = { academyId };
    if (status) where.status = status;
    if (type) where.opportunityType = type;
    return this.prisma.careerOpportunity.findMany({
      where,
      include: {
        partner: { select: { id: true, companyName: true, industry: true } },
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createOpportunity(academyId: string, dto: any, actorId: string) {
    const partner = await this.prisma.hiringPartner.findFirst({
      where: { id: dto.partnerId, academyId },
    });
    if (!partner) throw new NotFoundException('Hiring partner not found.');
    if (!dto.title?.trim()) throw new BadRequestException('Opportunity title is required.');

    const opp = await this.prisma.careerOpportunity.create({
      data: {
        academyId,
        partnerId: partner.id,
        title: dto.title.trim(),
        opportunityType: dto.opportunityType || 'JOB',
        description: dto.description || null,
        location: dto.location || 'Remote / Hybrid',
        requiredSkills: Array.isArray(dto.requiredSkills) ? dto.requiredSkills : [],
        requiredCourseIds: Array.isArray(dto.requiredCourseIds) ? dto.requiredCourseIds : [],
        stipendOrSalary: dto.stipendOrSalary || null,
        deadlineAt: dto.deadlineAt ? new Date(dto.deadlineAt) : null,
        status: 'OPEN',
      },
      include: { partner: { select: { id: true, companyName: true, industry: true } } },
    });
    await this.prisma.auditLog.create({
      data: {
        academyId,
        actorId,
        action: 'CAREER_OPPORTUNITY_CREATED',
        entityType: 'career_opportunity',
        entityId: opp.id,
        changes: { title: opp.title, partnerId: partner.id },
      },
    });
    return opp;
  }

  /** Deterministic skill & certification matching score (0..100). */
  async computeStudentSkillProfile(academyId: string, studentId: string) {
    const [enrollments, certificates] = await Promise.all([
      this.prisma.courseEnrollment.findMany({
        where: { academyId, studentId, status: { in: ['ACTIVE', 'COMPLETED'] } },
        include: { course: { select: { id: true, name: true, category: true, skillTags: true } } },
      }),
      this.prisma.certificate.findMany({
        where: { academyId, studentId, status: 'ISSUED' },
        select: { courseId: true, skillsAchieved: true, certificateCode: true, title: true },
      }),
    ]);

    const skillSet = new Set<string>();
    const courseIds = new Set<string>();
    const certifiedCourseIds = new Set<string>();

    for (const e of enrollments) {
      courseIds.add(e.courseId);
      const tags = Array.isArray(e.course.skillTags) ? (e.course.skillTags as string[]) : [];
      tags.forEach((t) => skillSet.add(String(t).trim().toLowerCase()));
      if (e.course.category) skillSet.add(String(e.course.category).trim().toLowerCase());
    }
    for (const c of certificates) {
      certifiedCourseIds.add(c.courseId);
      const tags = Array.isArray(c.skillsAchieved) ? (c.skillsAchieved as string[]) : [];
      tags.forEach((t) => skillSet.add(String(t).trim().toLowerCase()));
    }

    return { skillSet, courseIds, certifiedCourseIds, enrollments, certificates };
  }

  private scoreOpportunity(
    opp: { requiredSkills: any; requiredCourseIds: any },
    profile: { skillSet: Set<string>; courseIds: Set<string>; certifiedCourseIds: Set<string> },
  ) {
    const reqSkills = Array.isArray(opp.requiredSkills)
      ? opp.requiredSkills.map((s: any) => String(s).trim().toLowerCase()).filter(Boolean)
      : [];
    const reqCourses = Array.isArray(opp.requiredCourseIds)
      ? opp.requiredCourseIds.map((id: any) => String(id)).filter(Boolean)
      : [];

    const matchedSkills = reqSkills.filter((s) => profile.skillSet.has(s));
    const missingSkills = reqSkills.filter((s) => !profile.skillSet.has(s));
    const matchedCourses = reqCourses.filter((c) => profile.courseIds.has(c) || profile.certifiedCourseIds.has(c));

    let totalWeight = 0;
    let earned = 0;
    if (reqSkills.length > 0) {
      totalWeight += 70;
      earned += (matchedSkills.length / reqSkills.length) * 70;
    }
    if (reqCourses.length > 0) {
      totalWeight += 30;
      earned += (matchedCourses.length / reqCourses.length) * 30;
    }
    const score = totalWeight === 0 ? 100 : Math.round((earned / totalWeight) * 100);
    return { score, matchedSkills, missingSkills };
  }

  async listMatchedOpportunitiesForStudent(academyId: string, userId: string) {
    const student = await this.prisma.student.findFirst({
      where: { academyId, userId, deletedAt: null },
    });
    if (!student) throw new NotFoundException('Student profile not found.');

    const [opps, profile, apps] = await Promise.all([
      this.listOpportunities(academyId, 'OPEN'),
      this.computeStudentSkillProfile(academyId, student.id),
      this.prisma.careerApplication.findMany({
        where: { academyId, studentId: student.id },
      }),
    ]);
    const appByOpp = new Map(apps.map((a) => [a.opportunityId, a]));

    return {
      skills: Array.from(profile.skillSet),
      certificatesCount: profile.certificates.length,
      opportunities: opps.map((o) => {
        const match = this.scoreOpportunity(o, profile);
        return {
          ...o,
          matchScore: match.score,
          matchedSkills: match.matchedSkills,
          missingSkills: match.missingSkills,
          myApplication: appByOpp.get(o.id) || null,
        };
      }),
    };
  }

  async apply(
    academyId: string,
    opportunityId: string,
    userId: string,
    dto: { resumeShared?: boolean; resumeUrl?: string; portfolioUrl?: string; coverNote?: string },
  ) {
    const student = await this.prisma.student.findFirst({
      where: { academyId, userId, deletedAt: null },
    });
    if (!student) throw new NotFoundException('Student profile not found.');

    const opp = await this.prisma.careerOpportunity.findFirst({
      where: { id: opportunityId, academyId, status: 'OPEN' },
    });
    if (!opp) throw new NotFoundException('Open opportunity not found.');

    const existing = await this.prisma.careerApplication.findUnique({
      where: { uq_career_app_unique: { opportunityId, studentId: student.id } },
    });
    if (existing) throw new ConflictException('You have already applied to this opportunity.');

    const profile = await this.computeStudentSkillProfile(academyId, student.id);
    const match = this.scoreOpportunity(opp, profile);

    const resumeShared = Boolean(dto.resumeShared);
    // Explicitly strip resume/portfolio URL if student did NOT consent to share
    const app = await this.prisma.careerApplication.create({
      data: {
        academyId,
        opportunityId,
        studentId: student.id,
        matchScore: match.score,
        resumeShared,
        resumeUrl: resumeShared ? dto.resumeUrl || null : null,
        portfolioUrl: resumeShared ? dto.portfolioUrl || null : null,
        coverNote: dto.coverNote || null,
        status: 'APPLIED',
      },
      include: {
        opportunity: { select: { id: true, title: true, partner: { select: { companyName: true } } } },
      },
    });
    return app;
  }

  /** Admin view: NEVER returns student wallet balance, sponsor funding, or financial data to partners. */
  async listApplications(academyId: string, opportunityId?: string) {
    const where: any = { academyId };
    if (opportunityId) where.opportunityId = opportunityId;
    return this.prisma.careerApplication.findMany({
      where,
      select: {
        id: true,
        opportunityId: true,
        studentId: true,
        matchScore: true,
        resumeShared: true,
        resumeUrl: true,
        portfolioUrl: true,
        coverNote: true,
        status: true,
        interviewAt: true,
        feedback: true,
        appliedAt: true,
        updatedAt: true,
        opportunity: {
          select: {
            id: true,
            title: true,
            opportunityType: true,
            partner: { select: { id: true, companyName: true, industry: true } },
          },
        },
        student: {
          select: {
            id: true,
            admissionNumber: true,
            grade: true,
            user: { select: { firstName: true, lastName: true } },
            certificates: { where: { status: 'ISSUED' }, select: { certificateCode: true, title: true } },
          },
        },
      },
      orderBy: { appliedAt: 'desc' },
    });
  }

  async updateApplicationStatus(
    academyId: string,
    id: string,
    dto: { status: string; interviewAt?: string; feedback?: string },
    actorId: string,
  ) {
    if (!VALID_APP_STATUSES.includes(dto.status)) {
      throw new BadRequestException(`Invalid application status: ${dto.status}`);
    }
    const existing = await this.prisma.careerApplication.findFirst({ where: { id, academyId } });
    if (!existing) throw new NotFoundException('Application not found.');

    const updated = await this.prisma.careerApplication.update({
      where: { id },
      data: {
        status: dto.status,
        interviewAt: dto.interviewAt ? new Date(dto.interviewAt) : existing.interviewAt,
        feedback: dto.feedback ?? existing.feedback,
        updatedAt: new Date(),
      },
    });
    await this.prisma.auditLog.create({
      data: {
        academyId,
        actorId,
        action: 'CAREER_APPLICATION_UPDATED',
        entityType: 'career_application',
        entityId: id,
        changes: { from: existing.status, to: dto.status },
      },
    });
    return updated;
  }

  async getPlacementAnalytics(academyId: string) {
    const [partners, opportunities, apps] = await Promise.all([
      this.prisma.hiringPartner.count({ where: { academyId, status: 'ACTIVE' } }),
      this.prisma.careerOpportunity.count({ where: { academyId, status: 'OPEN' } }),
      this.prisma.careerApplication.groupBy({
        by: ['status'],
        where: { academyId },
        _count: { status: true },
      }),
    ]);
    const byStatus: Record<string, number> = {};
    let totalApplications = 0;
    for (const row of apps) {
      byStatus[row.status] = row._count.status;
      totalApplications += row._count.status;
    }
    return {
      activePartners: partners,
      openOpportunities: opportunities,
      totalApplications,
      shortlisted: byStatus.SHORTLISTED || 0,
      interviewsScheduled: byStatus.INTERVIEW_SCHEDULED || 0,
      offersExtended: (byStatus.OFFERED || 0) + (byStatus.ACCEPTED || 0) + (byStatus.JOINED || 0),
      placedStudents: (byStatus.ACCEPTED || 0) + (byStatus.JOINED || 0),
      byStatus,
    };
  }
}
