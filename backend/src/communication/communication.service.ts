import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CommunicationService {
  constructor(private readonly prisma: PrismaService) {}

  async listConversations(academyId: string, userId: string, role: string) {
    const all = await this.prisma.conversation.findMany({
      where: { academyId },
      include: {
        messages: { orderBy: { createdAt: 'desc' }, take: 1, include: { sender: { select: { firstName: true, lastName: true } } } },
        _count: { select: { messages: true } },
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 100,
    });
    if (role === 'ACADEMY_ADMIN') return all;
    return all.filter((c) => Array.isArray(c.participantIds) && (c.participantIds as string[]).includes(userId));
  }

  async createConversation(academyId: string, dto: { subject?: string; category?: string; participantIds: string[]; studentId?: string; initialMessage?: string }, senderId: string) {
    const uniqueParticipants = Array.from(new Set([senderId, ...(dto.participantIds || [])]));
    const conv = await this.prisma.conversation.create({
      data: {
        academyId,
        subject: dto.subject || 'ScholarB Conversation',
        category: dto.category || 'general',
        participantIds: uniqueParticipants,
        studentId: dto.studentId || null,
        lastMessageAt: new Date(),
      },
    });
    if (dto.initialMessage) {
      await this.sendMessage(academyId, conv.id, dto.initialMessage, senderId, 'ACADEMY_ADMIN');
    }
    return conv;
  }

  async getMessages(academyId: string, conversationId: string, userId: string, role: string) {
    const conv = await this.prisma.conversation.findFirst({ where: { id: conversationId, academyId } });
    if (!conv) throw new NotFoundException('Conversation not found.');
    const participants = Array.isArray(conv.participantIds) ? (conv.participantIds as string[]) : [];
    if (role !== 'ACADEMY_ADMIN' && !participants.includes(userId)) {
      throw new ForbiddenException('You are not a participant in this conversation.');
    }
    return this.prisma.message.findMany({
      where: { conversationId },
      include: { sender: { select: { id: true, firstName: true, lastName: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async sendMessage(academyId: string, conversationId: string, body: string, senderId: string, role: string) {
    const conv = await this.prisma.conversation.findFirst({ where: { id: conversationId, academyId } });
    if (!conv) throw new NotFoundException('Conversation not found.');
    const participants = Array.isArray(conv.participantIds) ? (conv.participantIds as string[]) : [];
    if (role !== 'ACADEMY_ADMIN' && !participants.includes(senderId)) {
      throw new ForbiddenException('You are not authorized to post to this conversation.');
    }
    const msg = await this.prisma.message.create({
      data: { conversationId, senderId, body, readByIds: [senderId] },
    });
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date() },
    });
    return msg;
  }

  async queueOutboundNotification(
    academyId: string,
    dto: { recipientId?: string; recipient: string; channel: 'in_app' | 'email' | 'sms' | 'whatsapp'; category?: string; subject?: string; body: string },
  ) {
    const isExternal = dto.channel !== 'in_app';
    const isDemo = process.env.APP_MODE !== 'production';
    // Never falsely claim simulated external messages were actually delivered!
    const status = isExternal ? (isDemo ? 'simulated' : 'provider_config_required') : 'delivered_in_app';

    const log = await this.prisma.communicationLog.create({
      data: {
        academyId,
        recipientId: dto.recipientId || null,
        recipient: dto.recipient,
        channel: dto.channel,
        category: dto.category || 'general',
        subject: dto.subject || null,
        bodyPreview: dto.body.slice(0, 500),
        status,
        isSimulated: isExternal && isDemo,
      },
    });
    return log;
  }

  async listLogs(academyId: string) {
    return this.prisma.communicationLog.findMany({
      where: { academyId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
