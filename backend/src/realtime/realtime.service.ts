import { Injectable, Logger } from '@nestjs/common';
import { Observable, Subject, interval, merge, map, filter } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';

export interface OutboxStreamEvent {
  id: string;
  academyId: string;
  eventType: string;
  entityType: string;
  entityId: string;
  audienceUserIds: string[];
  payload: any;
  createdAt: string;
}

@Injectable()
export class RealtimeService {
  private readonly logger = new Logger(RealtimeService.name);
  private readonly stream$ = new Subject<OutboxStreamEvent>();
  private lastChecked = new Date(Date.now() - 10_000);
  private pollHandle: NodeJS.Timeout | null = null;
  private isPolling = false;

  constructor(private readonly prisma: PrismaService) {
    // Poll transactional outbox table for pending events reliably across workers/processes
    this.pollHandle = setInterval(() => {
      this.dispatchPendingEvents().catch((err) => {
        this.logger.warn(`Outbox dispatch tick failed: ${err?.message}`);
      });
    }, 2500);
    if (this.pollHandle.unref) this.pollHandle.unref();
  }

  async dispatchPendingEvents() {
    if (this.isPolling) return;
    this.isPolling = true;
    try {
      const pending = await this.prisma.transactionalOutboxEvent.findMany({
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'asc' },
        take: 50,
      });

      for (const evt of pending) {
        try {
          const audience = Array.isArray(evt.audienceUserIds)
            ? (evt.audienceUserIds as string[])
            : [];
          this.stream$.next({
            id: evt.id,
            academyId: evt.academyId,
            eventType: evt.eventType,
            entityType: evt.entityType,
            entityId: evt.entityId,
            audienceUserIds: audience,
            payload: evt.payload,
            createdAt: evt.createdAt.toISOString(),
          });
          await this.prisma.transactionalOutboxEvent.update({
            where: { id: evt.id },
            data: { status: 'PUBLISHED', publishedAt: new Date(), error: null },
          });
        } catch (err: any) {
          await this.prisma.transactionalOutboxEvent.update({
            where: { id: evt.id },
            data: {
              retryCount: { increment: 1 },
              status: evt.retryCount >= 4 ? 'FAILED' : 'PENDING',
              error: String(err?.message || 'Dispatch failed').slice(0, 400),
            },
          });
        }
      }
      this.lastChecked = new Date();
    } finally {
      this.isPolling = false;
    }
  }

  subscribeForUser(academyId: string, userId: string, role: string): Observable<{ id?: string; type?: string; data: any }> {
    const events$ = this.stream$.pipe(
      filter((evt) => {
        if (evt.academyId !== academyId) return false;
        // Admins receive institutional outbox events
        if (role === 'ACADEMY_ADMIN') return true;
        // Never leak private financial events globally: require explicit user audience inclusion
        if (evt.audienceUserIds.length === 0) return false;
        return evt.audienceUserIds.includes(userId);
      }),
      map(
        (evt) =>
          ({
            id: evt.id,
            type: evt.eventType,
            data: {
              id: evt.id,
              eventType: evt.eventType,
              entityType: evt.entityType,
              entityId: evt.entityId,
              createdAt: evt.createdAt,
            },
          }),
      ),
    );

    const heartbeat$ = interval(25000).pipe(
      map(
        () =>
          ({
            type: 'heartbeat',
            data: { ts: new Date().toISOString() },
          }),
      ),
    );

    return merge(events$, heartbeat$);
  }

  async getRecentEventsForUser(academyId: string, userId: string, role: string, limit = 30) {
    const rows = await this.prisma.transactionalOutboxEvent.findMany({
      where: { academyId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit * 3, 150),
    });

    const filtered =
      role === 'ACADEMY_ADMIN'
        ? rows
        : rows.filter(
            (r) =>
              Array.isArray(r.audienceUserIds) &&
              (r.audienceUserIds as string[]).includes(userId),
          );

    return filtered.slice(0, limit).map((r) => ({
      id: r.id,
      eventType: r.eventType,
      entityType: r.entityType,
      entityId: r.entityId,
      status: r.status,
      createdAt: r.createdAt,
    }));
  }

  async getOutboxStats(academyId: string) {
    const [pending, published, failed] = await Promise.all([
      this.prisma.transactionalOutboxEvent.count({ where: { academyId, status: 'PENDING' } }),
      this.prisma.transactionalOutboxEvent.count({ where: { academyId, status: 'PUBLISHED' } }),
      this.prisma.transactionalOutboxEvent.count({ where: { academyId, status: 'FAILED' } }),
    ]);
    return { pending, published, failed, lastChecked: this.lastChecked.toISOString() };
  }
}
