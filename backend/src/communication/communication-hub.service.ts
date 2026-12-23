import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CommunicationHubService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolvePrimaryRole(academyId: string, userId: string): Promise<string> {
    const ur = await this.prisma.userRole.findFirst({
      where: { academyId, userId, deletedAt: null, role: { deletedAt: null } },
      include: { role: { select: { code: true } } },
    });
    return ur?.role?.code || 'STUDENT';
  }

  /**
   * Return the allowed recipient directory for the authenticated user.
   * Safeguarding rule: students cannot message arbitrary other students.
   */
  async getAllowedRecipients(academyId: string, userId: string, role: string) {
    const users = await this.prisma.user.findMany({
      where: { academyId, deletedAt: null, id: { not: userId } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        userRoles: { where: { deletedAt: null }, include: { role: { select: { code: true } } } },
      },
      orderBy: { firstName: 'asc' },
      take: 300,
    });

    const enriched = users.map((u) => ({
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      role: u.userRoles[0]?.role?.code || 'USER',
    }));

    if (role === 'ACADEMY_ADMIN') return enriched;

    if (role === 'TEACHER') {
      // Tutors can message admins, tutors, and assigned students (three-portal architecture)
      const teacher = await this.prisma.teacher.findFirst({ where: { academyId, userId, deletedAt: null } });
      const allocs = teacher
        ? await this.prisma.tutorAllocation.findMany({
            where: { academyId, teacherId: teacher.id, status: 'active' },
            include: { student: { select: { userId: true } } },
          })
        : [];
      const allowedIds = new Set<string>();
      for (const a of allocs) {
        if (a.student?.userId) allowedIds.add(a.student.userId);
      }
      return enriched.filter((u) => u.role === 'ACADEMY_ADMIN' || u.role === 'TEACHER' || allowedIds.has(u.id));
    }

    if (role === 'STUDENT') {
      // Students can message admins and assigned tutors (no arbitrary student-to-student DM)
      const student = await this.prisma.student.findFirst({ where: { academyId, userId, deletedAt: null } });
      const allocs = student
        ? await this.prisma.tutorAllocation.findMany({
            where: { academyId, studentId: student.id, status: 'active' },
            include: { teacher: { select: { userId: true } } },
          })
        : [];
      const tutorUserIds = new Set(allocs.map((a) => a.teacher?.userId).filter(Boolean) as string[]);
      return enriched.filter((u) => u.role === 'ACADEMY_ADMIN' || tutorUserIds.has(u.id));
    }

    return enriched.filter((u) => u.role === 'ACADEMY_ADMIN');
  }

  async composeOrSendMessage(
    academyId: string,
    senderId: string,
    senderRole: string,
    dto: {
      recipientIds: string[];
      subject: string;
      body: string;
      priority?: string;
      isDraft?: boolean;
      parentId?: string;
      attachments?: any[];
    },
  ) {
    if (!dto.subject?.trim()) throw new BadRequestException('Subject is required.');
    if (!dto.body?.trim()) throw new BadRequestException('Message body is required.');

    const uniqueRecipients = Array.from(new Set((dto.recipientIds || []).filter((id) => id && id !== senderId)));
    if (!dto.isDraft && uniqueRecipients.length === 0) {
      throw new BadRequestException('At least one recipient is required.');
    }

    if (!dto.isDraft && senderRole !== 'ACADEMY_ADMIN') {
      const allowed = await this.getAllowedRecipients(academyId, senderId, senderRole);
      const allowedSet = new Set(allowed.map((u) => u.id));
      for (const rid of uniqueRecipients) {
        if (!allowedSet.has(rid)) {
          throw new ForbiddenException('You are not authorized to message one or more selected recipients.');
        }
      }
    }

    let threadId: string = crypto.randomUUID();
    if (dto.parentId) {
      const parent = await this.prisma.internalMessage.findFirst({ where: { id: dto.parentId, academyId } });
      if (parent) threadId = parent.threadId;
    }

    const msg = await this.prisma.$transaction(async (tx) => {
      const created = await tx.internalMessage.create({
        data: {
          academyId,
          threadId,
          parentId: dto.parentId || null,
          senderId,
          subject: dto.subject.trim(),
          body: dto.body.trim(),
          priority: dto.priority || 'normal',
          isDraft: Boolean(dto.isDraft),
          attachments: Array.isArray(dto.attachments) ? dto.attachments : [],
          sentAt: dto.isDraft ? null : new Date(),
        },
      });

      if (!dto.isDraft && uniqueRecipients.length > 0) {
        await tx.internalMessageRecipient.createMany({
          data: uniqueRecipients.map((uid) => ({
            messageId: created.id,
            userId: uid,
            folder: 'inbox',
            isRead: false,
          })),
          skipDuplicates: true,
        });

        await tx.transactionalOutboxEvent.create({
          data: {
            academyId,
            eventType: 'MESSAGE_RECEIVED',
            entityType: 'internal_message',
            entityId: created.id,
            audienceUserIds: uniqueRecipients,
            payload: { subject: created.subject, senderId, priority: created.priority },
          },
        });
      }

      return created;
    });

    return msg;
  }

  async listFolder(academyId: string, userId: string, folder: string) {
    const normalized = String(folder || 'inbox').toLowerCase();

    if (normalized === 'sent') {
      const msgs = await this.prisma.internalMessage.findMany({
        where: { academyId, senderId: userId, isDraft: false },
        include: { recipients: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      return this.enrichMessagesWithUsers(academyId, msgs);
    }

    if (normalized === 'drafts') {
      const msgs = await this.prisma.internalMessage.findMany({
        where: { academyId, senderId: userId, isDraft: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      return this.enrichMessagesWithUsers(academyId, msgs);
    }

    const inboxRows = await this.prisma.internalMessageRecipient.findMany({
      where: {
        userId,
        folder: normalized,
        deletedAt: null,
        message: { academyId, isDraft: false },
      },
      include: {
        message: { include: { recipients: true } },
      },
      orderBy: { message: { createdAt: 'desc' } },
      take: 100,
    });

    const senderIds = Array.from(new Set(inboxRows.map((r) => r.message.senderId)));
    const senders = senderIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: senderIds } },
          select: { id: true, firstName: true, lastName: true, email: true },
        })
      : [];
    const senderMap = new Map(senders.map((u) => [u.id, u]));

    return inboxRows.map((r) => ({
      recipientRowId: r.id,
      folder: r.folder,
      isRead: r.isRead,
      readAt: r.readAt,
      ...r.message,
      sender: senderMap.get(r.message.senderId) || null,
    }));
  }

  private async enrichMessagesWithUsers(academyId: string, msgs: any[]) {
    const userIds = new Set<string>();
    msgs.forEach((m) => {
      userIds.add(m.senderId);
      (m.recipients || []).forEach((r: any) => userIds.add(r.userId));
    });
    const users = userIds.size
      ? await this.prisma.user.findMany({
          where: { academyId, id: { in: Array.from(userIds) } },
          select: { id: true, firstName: true, lastName: true, email: true },
        })
      : [];
    const userMap = new Map(users.map((u) => [u.id, u]));
    return msgs.map((m) => ({
      ...m,
      sender: userMap.get(m.senderId) || null,
      recipientUsers: (m.recipients || []).map((r: any) => userMap.get(r.userId)).filter(Boolean),
    }));
  }

  async markRead(academyId: string, messageId: string, userId: string) {
    const row = await this.prisma.internalMessageRecipient.findFirst({
      where: { messageId, userId, message: { academyId } },
    });
    if (!row) throw new NotFoundException('Message not found in your mailbox.');
    return this.prisma.internalMessageRecipient.update({
      where: { id: row.id },
      data: { isRead: true, readAt: row.readAt || new Date() },
    });
  }

  async moveFolder(academyId: string, messageId: string, userId: string, folder: 'inbox' | 'archive' | 'trash') {
    const row = await this.prisma.internalMessageRecipient.findFirst({
      where: { messageId, userId, message: { academyId } },
    });
    if (!row) throw new NotFoundException('Message not found in your mailbox.');
    return this.prisma.internalMessageRecipient.update({
      where: { id: row.id },
      data: { folder },
    });
  }

  /** Per-user soft delete so sender and other recipients retain their copy cleanly. */
  async deleteForMe(academyId: string, messageId: string, userId: string) {
    const row = await this.prisma.internalMessageRecipient.findFirst({
      where: { messageId, userId, message: { academyId } },
    });
    if (!row) throw new NotFoundException('Message not found in your mailbox.');
    return this.prisma.internalMessageRecipient.update({
      where: { id: row.id },
      data: { deletedAt: new Date(), folder: 'trash' },
    });
  }

  // --- Announcements ---

  async listAnnouncementsAdmin(academyId: string) {
    const rows = await this.prisma.announcement.findMany({
      where: { academyId },
      include: {
        recipients: { select: { isRead: true, acknowledgedAt: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((a) => ({
      id: a.id,
      title: a.title,
      body: a.body,
      priority: a.priority,
      audienceType: a.audienceType,
      audienceFilter: a.audienceFilter,
      requiresAck: a.requiresAck,
      status: a.status,
      publishedAt: a.publishedAt,
      expiresAt: a.expiresAt,
      createdAt: a.createdAt,
      totalRecipients: a.recipients.length,
      readCount: a.recipients.filter((r) => r.isRead).length,
      acknowledgedCount: a.recipients.filter((r) => Boolean(r.acknowledgedAt)).length,
    }));
  }

  private async resolveAudienceUserIds(
    academyId: string,
    audienceType: string,
    filter: any,
  ): Promise<string[]> {
    const type = String(audienceType || 'ALL_USERS').toUpperCase();
    if (type === 'SELECTED' && Array.isArray(filter?.userIds)) {
      return Array.from(new Set(filter.userIds.map(String)));
    }
    if (type === 'ALL_STUDENTS') {
      const s = await this.prisma.student.findMany({ where: { academyId, deletedAt: null }, select: { userId: true } });
      return s.map((x) => x.userId);
    }
    if (type === 'ALL_TUTORS') {
      const t = await this.prisma.teacher.findMany({ where: { academyId, deletedAt: null }, select: { userId: true } });
      return t.map((x) => x.userId);
    }
    if (type === 'TUTORS_AND_STUDENTS') {
      const [s, t] = await Promise.all([
        this.prisma.student.findMany({ where: { academyId, deletedAt: null }, select: { userId: true } }),
        this.prisma.teacher.findMany({ where: { academyId, deletedAt: null }, select: { userId: true } }),
      ]);
      return Array.from(new Set([...s.map((x) => x.userId), ...t.map((x) => x.userId)]));
    }
    if (type === 'ALL_STAFF') {
      const staff = await this.prisma.userRole.findMany({
        where: {
          academyId,
          deletedAt: null,
          role: { code: { in: ['ACADEMY_ADMIN', 'TEACHER'] }, deletedAt: null },
        },
        select: { userId: true },
      });
      return Array.from(new Set(staff.map((x) => x.userId)));
    }
    if (type === 'COURSE' && filter?.courseId) {
      const e = await this.prisma.courseEnrollment.findMany({
        where: { academyId, courseId: filter.courseId, status: { in: ['ACTIVE', 'COMPLETED'] } },
        include: { student: { select: { userId: true } } },
      });
      return Array.from(new Set(e.map((x) => x.student.userId)));
    }
    if (type === 'SPONSOR_PROGRAM' && filter?.programId) {
      const a = await this.prisma.sponsorAllocation.findMany({
        where: { academyId, programId: filter.programId },
        include: { student: { select: { userId: true } } },
      });
      return Array.from(new Set(a.map((x) => x.student.userId)));
    }
    // ALL_USERS: all active Admin, Tutor & Student portal users (excludes retired Parent accounts)
    const users = await this.prisma.userRole.findMany({
      where: {
        academyId,
        deletedAt: null,
        role: { code: { in: ['ACADEMY_ADMIN', 'TEACHER', 'STUDENT'] }, deletedAt: null },
      },
      select: { userId: true },
    });
    return Array.from(new Set(users.map((u) => u.userId)));
  }

  async listManagedAnnouncements(academyId: string, actorId: string, role: string) {
    const rows = await this.prisma.announcement.findMany({
      where: {
        academyId,
        ...(role === 'TEACHER' ? { publishedById: actorId } : {}),
      },
      include: {
        recipients: { select: { isRead: true, acknowledgedAt: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((a) => ({
      id: a.id,
      title: a.title,
      body: a.body,
      priority: a.priority,
      audienceType: a.audienceType,
      audienceFilter: a.audienceFilter,
      requiresAck: a.requiresAck,
      status: a.status,
      publishedById: a.publishedById,
      publishedAt: a.publishedAt,
      expiresAt: a.expiresAt,
      createdAt: a.createdAt,
      totalRecipients: a.recipients.length,
      readCount: a.recipients.filter((r) => r.isRead).length,
      acknowledgedCount: a.recipients.filter((r) => Boolean(r.acknowledgedAt)).length,
    }));
  }

  async createAndMaybePublishAnnouncement(
    academyId: string,
    dto: {
      title: string;
      body: string;
      priority?: string;
      audienceType?: string;
      audienceFilter?: any;
      requiresAck?: boolean;
      publishNow?: boolean;
      expiresAt?: string;
    },
    actorId: string,
  ) {
    if (!dto.title?.trim() || !dto.body?.trim()) {
      throw new BadRequestException('Title and body are required.');
    }
    const audienceType = String(dto.audienceType || 'ALL_USERS').toUpperCase();
    const publishNow = dto.publishNow !== false;

    const ann = await this.prisma.announcement.create({
      data: {
        academyId,
        title: dto.title.trim(),
        body: dto.body.trim(),
        priority: dto.priority || 'normal',
        audienceType,
        audienceFilter: dto.audienceFilter || {},
        requiresAck: Boolean(dto.requiresAck),
        status: publishNow ? 'PUBLISHED' : 'DRAFT',
        publishedById: publishNow ? actorId : null,
        publishedAt: publishNow ? new Date() : null,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
    });

    if (publishNow) {
      const audienceIds = await this.resolveAudienceUserIds(academyId, audienceType, dto.audienceFilter);
      if (audienceIds.length > 0) {
        await this.prisma.announcementRecipient.createMany({
          data: audienceIds.map((userId) => ({ announcementId: ann.id, userId, isRead: false })),
          skipDuplicates: true,
        });
        await this.prisma.transactionalOutboxEvent.create({
          data: {
            academyId,
            eventType: 'ANNOUNCEMENT_PUBLISHED',
            entityType: 'announcement',
            entityId: ann.id,
            audienceUserIds: audienceIds,
            payload: { title: ann.title, priority: ann.priority },
          },
        });
      }
      return { ...ann, recipientCount: audienceIds.length };
    }

    return { ...ann, recipientCount: 0 };
  }

  async publishAnnouncement(academyId: string, id: string, actorId: string) {
    const ann = await this.prisma.announcement.findFirst({ where: { id, academyId } });
    if (!ann) throw new NotFoundException('Announcement not found.');
    const audienceIds = await this.resolveAudienceUserIds(academyId, ann.audienceType, ann.audienceFilter);
    await this.prisma.$transaction(async (tx) => {
      await tx.announcement.update({
        where: { id },
        data: { status: 'PUBLISHED', publishedById: actorId, publishedAt: new Date() },
      });
      if (audienceIds.length > 0) {
        await tx.announcementRecipient.createMany({
          data: audienceIds.map((userId) => ({ announcementId: id, userId, isRead: false })),
          skipDuplicates: true,
        });
        await tx.transactionalOutboxEvent.create({
          data: {
            academyId,
            eventType: 'ANNOUNCEMENT_PUBLISHED',
            entityType: 'announcement',
            entityId: id,
            audienceUserIds: audienceIds,
            payload: { title: ann.title, priority: ann.priority },
          },
        });
      }
    });
    return { published: true, recipientCount: audienceIds.length };
  }

  async listMyAnnouncements(academyId: string, userId: string) {
    const rows = await this.prisma.announcementRecipient.findMany({
      where: { userId, announcement: { academyId, status: 'PUBLISHED' } },
      include: { announcement: true },
      orderBy: { announcement: { publishedAt: 'desc' } },
      take: 50,
    });
    return rows.map((r) => ({
      recipientId: r.id,
      isRead: r.isRead,
      readAt: r.readAt,
      acknowledgedAt: r.acknowledgedAt,
      ...r.announcement,
    }));
  }

  async acknowledgeAnnouncement(academyId: string, announcementId: string, userId: string) {
    const row = await this.prisma.announcementRecipient.findFirst({
      where: { announcementId, userId, announcement: { academyId } },
    });
    if (!row) throw new NotFoundException('Announcement not found for this user.');
    const now = new Date();
    return this.prisma.announcementRecipient.update({
      where: { id: row.id },
      data: { isRead: true, readAt: row.readAt || now, acknowledgedAt: row.acknowledgedAt || now },
    });
  }
}
