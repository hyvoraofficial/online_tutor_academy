import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SupportService {
  constructor(private readonly prisma: PrismaService) {}

  async createTicket(academyId: string, userId: string, dto: any) {
    const ticketNumber = `TKT-${new Date().getUTCFullYear()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
    const ticket = await this.prisma.supportTicket.create({
      data: {
        academyId,
        ticketNumber,
        raisedById: userId,
        studentId: dto.studentId || null,
        category: dto.category || 'general',
        priority: dto.priority || 'normal',
        status: 'open',
        subject: dto.subject,
        description: dto.description,
      },
    });
    await this.prisma.ticketActivity.create({
      data: { ticketId: ticket.id, actorId: userId, action: 'ticket_created', detail: ticket.subject },
    });
    return ticket;
  }

  async listTickets(academyId: string, user: any, status?: string) {
    const where: any = { academyId, ...(status ? { status } : {}) };
    if (user.role !== 'ACADEMY_ADMIN') {
      where.raisedById = user.id;
    }
    return this.prisma.supportTicket.findMany({
      where,
      include: {
        raisedBy: { select: { firstName: true, lastName: true, email: true } },
        assignedTo: { select: { firstName: true, lastName: true } },
        _count: { select: { messages: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async addMessage(academyId: string, ticketId: string, body: string, isInternal: boolean, user: any) {
    const ticket = await this.prisma.supportTicket.findFirst({ where: { id: ticketId, academyId } });
    if (!ticket) throw new NotFoundException('Support ticket not found.');
    if (user.role !== 'ACADEMY_ADMIN' && ticket.raisedById !== user.id) {
      throw new ForbiddenException('Not authorized to reply to this ticket.');
    }
    return this.prisma.ticketMessage.create({
      data: { ticketId, senderId: user.id, isInternal: user.role === 'ACADEMY_ADMIN' ? Boolean(isInternal) : false, body },
    });
  }

  async updateStatus(academyId: string, ticketId: string, status: string, actorId: string) {
    const ticket = await this.prisma.supportTicket.findFirst({ where: { id: ticketId, academyId } });
    if (!ticket) throw new NotFoundException('Support ticket not found.');
    const updated = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: {
        status,
        resolvedAt: status === 'resolved' ? new Date() : ticket.resolvedAt,
        closedAt: status === 'closed' ? new Date() : ticket.closedAt,
      },
    });
    await this.prisma.ticketActivity.create({
      data: { ticketId, actorId, action: 'status_changed', detail: `${ticket.status} -> ${status}` },
    });
    return updated;
  }
}
