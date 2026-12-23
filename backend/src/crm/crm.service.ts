import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeTimezone } from '../common/utils/timezone.util';

@Injectable()
export class CrmService {
  constructor(private readonly prisma: PrismaService) {}

  private async generateLeadNumber(academyId: string): Promise<string> {
    const count = await this.prisma.lead.count({ where: { academyId } });
    const year = new Date().getUTCFullYear();
    return `LD-${year}-${String(count + 1).padStart(4, '0')}`;
  }

  async createLead(academyId: string, dto: any, actorId?: string) {
    const email = String(dto.email || '').trim().toLowerCase();
    const tz = normalizeTimezone(dto.timezone);

    // Duplicate detection by email within the institution
    const existingLead = await this.prisma.lead.findFirst({
      where: {
        academyId,
        email: { equals: email, mode: 'insensitive' },
        deletedAt: null,
        status: { notIn: ['lost', 'duplicate'] },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Link existing parent profile automatically to prevent duplicate parents
    const existingParent = await this.prisma.parentProfile.findFirst({
      where: {
        academyId,
        email: { equals: email, mode: 'insensitive' },
        deletedAt: null,
      },
    });

    let leadSourceId: string | undefined;
    if (dto.sourceCode) {
      const src = await this.prisma.leadSource.findFirst({
        where: { academyId, code: dto.sourceCode, deletedAt: null },
      });
      leadSourceId = src?.id;
    }

    const leadNumber = await this.generateLeadNumber(academyId);

    const lead = await this.prisma.lead.create({
      data: {
        academyId,
        leadSourceId,
        assignedToId: dto.assignedToId || null,
        leadNumber,
        enquiryType: dto.enquiryType || 'parent_admission',
        status: existingLead ? 'new_enquiry' : dto.status || 'new_enquiry',
        priority: dto.priority || 'normal',
        parentName: dto.parentName || dto.contactName,
        contactName: dto.contactName || dto.parentName || 'Prospective Family',
        email,
        phone: dto.phone || null,
        preferredChannel: dto.preferredChannel || 'email',
        studentName: dto.studentName || null,
        studentGrade: dto.studentGrade || null,
        curriculum: dto.curriculum || null,
        country: dto.country || null,
        timezone: tz,
        requiredSubjects: Array.isArray(dto.requiredSubjects) ? dto.requiredSubjects : [],
        academicConcerns: dto.academicConcerns || null,
        preferredTimings: dto.preferredTimings || null,
        tutorPreferences: dto.tutorPreferences || null,
        notes: dto.notes || null,
        nextFollowUpAt: dto.nextFollowUpAt ? new Date(dto.nextFollowUpAt) : null,
        duplicateOfLeadId: existingLead?.id || null,
        parentProfileId: existingParent?.id || null,
      },
      include: { leadSource: true, assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } } },
    });

    await this.prisma.leadActivity.create({
      data: {
        academyId,
        leadId: lead.id,
        actorId: actorId || null,
        type: existingLead ? 'duplicate_detected' : 'lead_created',
        summary: existingLead
          ? `Lead ${leadNumber} created (flagged possible match to ${existingLead.leadNumber}).`
          : `Lead ${leadNumber} created (${lead.enquiryType}).`,
        metadata: { source: dto.sourceCode || 'direct', existingParentId: existingParent?.id || null },
      },
    });

    return { lead, duplicateDetected: Boolean(existingLead), existingParentLinked: Boolean(existingParent) };
  }

  async listLeads(
    academyId: string,
    query: { status?: string; enquiryType?: string; priority?: string; search?: string; page?: number; limit?: number },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
    const where: any = { academyId, deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.enquiryType) where.enquiryType = query.enquiryType;
    if (query.priority) where.priority = query.priority;
    if (query.search) {
      where.OR = [
        { leadNumber: { contains: query.search, mode: 'insensitive' } },
        { contactName: { contains: query.search, mode: 'insensitive' } },
        { parentName: { contains: query.search, mode: 'insensitive' } },
        { studentName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.lead.findMany({
        where,
        include: {
          leadSource: true,
          assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } },
          followUps: { where: { deletedAt: null }, orderBy: { dueAt: 'asc' }, take: 3 },
          _count: { select: { consultations: true, demos: true, activities: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.lead.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async getLead(academyId: string, id: string) {
    const lead = await this.prisma.lead.findFirst({
      where: { id, academyId, deletedAt: null },
      include: {
        leadSource: true,
        assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } },
        activities: { orderBy: { createdAt: 'desc' } },
        followUps: { where: { deletedAt: null }, orderBy: { dueAt: 'asc' } },
        consultations: { where: { deletedAt: null }, orderBy: { scheduledStartAt: 'desc' } },
        demos: { where: { deletedAt: null }, orderBy: { scheduledStartAt: 'desc' } },
        admissionApp: true,
      },
    });
    if (!lead) throw new NotFoundException('Lead not found.');
    return lead;
  }

  async updateLead(academyId: string, id: string, dto: any, actorId?: string) {
    const existing = await this.prisma.lead.findFirst({ where: { id, academyId, deletedAt: null } });
    if (!existing) throw new NotFoundException('Lead not found.');

    const updated = await this.prisma.lead.update({
      where: { id },
      data: {
        status: dto.status ?? existing.status,
        priority: dto.priority ?? existing.priority,
        assignedToId: dto.assignedToId !== undefined ? dto.assignedToId : existing.assignedToId,
        notes: dto.notes !== undefined ? dto.notes : existing.notes,
        lostReason: dto.lostReason !== undefined ? dto.lostReason : existing.lostReason,
        nextFollowUpAt: dto.nextFollowUpAt ? new Date(dto.nextFollowUpAt) : existing.nextFollowUpAt,
        convertedAt: dto.status === 'enrolled' ? new Date() : existing.convertedAt,
      },
    });

    if (dto.status && dto.status !== existing.status) {
      await this.prisma.leadActivity.create({
        data: {
          academyId,
          leadId: id,
          actorId: actorId || null,
          type: 'status_changed',
          summary: `Status changed from ${existing.status} to ${dto.status}.`,
        },
      });
    }

    return updated;
  }

  async addFollowUp(academyId: string, leadId: string, dto: any, actorId?: string) {
    const lead = await this.prisma.lead.findFirst({ where: { id: leadId, academyId, deletedAt: null } });
    if (!lead) throw new NotFoundException('Lead not found.');

    const followUp = await this.prisma.leadFollowUp.create({
      data: {
        academyId,
        leadId,
        assignedToId: dto.assignedToId || actorId || null,
        dueAt: new Date(dto.dueAt),
        channel: dto.channel || 'phone',
        note: dto.note,
      },
    });

    await this.prisma.lead.update({
      where: { id: leadId },
      data: { nextFollowUpAt: new Date(dto.dueAt) },
    });

    await this.prisma.leadActivity.create({
      data: {
        academyId,
        leadId,
        actorId: actorId || null,
        type: 'follow_up_scheduled',
        summary: `Follow-up scheduled via ${followUp.channel} for ${followUp.dueAt.toISOString()}.`,
      },
    });

    return followUp;
  }

  async completeFollowUp(academyId: string, followUpId: string, dto: any, actorId?: string) {
    const fu = await this.prisma.leadFollowUp.findFirst({
      where: { id: followUpId, academyId, deletedAt: null },
    });
    if (!fu) throw new NotFoundException('Follow-up not found.');

    const updated = await this.prisma.leadFollowUp.update({
      where: { id: followUpId },
      data: {
        status: 'completed',
        outcome: dto.outcome || 'Completed',
        completedAt: new Date(),
      },
    });

    await this.prisma.leadActivity.create({
      data: {
        academyId,
        leadId: fu.leadId,
        actorId: actorId || null,
        type: 'follow_up_completed',
        summary: `Follow-up completed: ${updated.outcome}`,
      },
    });

    return updated;
  }

  async listFollowUps(academyId: string, status?: string) {
    return this.prisma.leadFollowUp.findMany({
      where: { academyId, deletedAt: null, ...(status ? { status } : {}) },
      include: { lead: { select: { id: true, leadNumber: true, contactName: true, studentName: true, email: true, status: true } } },
      orderBy: { dueAt: 'asc' },
      take: 100,
    });
  }

  async getPipelineSummary(academyId: string) {
    const [byStatus, byType, overdueFollowUps, totalLeads] = await Promise.all([
      this.prisma.lead.groupBy({
        by: ['status'],
        where: { academyId, deletedAt: null },
        _count: { id: true },
      }),
      this.prisma.lead.groupBy({
        by: ['enquiryType'],
        where: { academyId, deletedAt: null },
        _count: { id: true },
      }),
      this.prisma.leadFollowUp.count({
        where: { academyId, deletedAt: null, status: 'pending', dueAt: { lt: new Date() } },
      }),
      this.prisma.lead.count({ where: { academyId, deletedAt: null } }),
    ]);

    const enrolledCount = byStatus.find((s) => s.status === 'enrolled')?._count.id || 0;
    return {
      totalLeads,
      enrolledCount,
      conversionRatePct: totalLeads > 0 ? Number(((enrolledCount / totalLeads) * 100).toFixed(1)) : 0,
      overdueFollowUps,
      byStatus: byStatus.map((s) => ({ status: s.status, count: s._count.id })),
      byType: byType.map((t) => ({ enquiryType: t.enquiryType, count: t._count.id })),
    };
  }
}
