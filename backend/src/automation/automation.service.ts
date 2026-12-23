import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeTimezone } from '../common/utils/timezone.util';

const SENSITIVE_AUTO_ACTIONS = ['execute_refund', 'pay_payroll', 'delete_account'];

@Injectable()
export class AutomationService {
  constructor(private readonly prisma: PrismaService) {}

  async listRules(academyId: string) {
    return this.prisma.automationRule.findMany({
      where: { academyId, deletedAt: null },
      include: { _count: { select: { executions: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRule(academyId: string, dto: any) {
    if (SENSITIVE_AUTO_ACTIONS.includes(dto.actionType) && !dto.requiresApproval) {
      throw new BadRequestException(
        `Sensitive action "${dto.actionType}" cannot run autonomously without requiresApproval=true.`,
      );
    }
    return this.prisma.automationRule.create({
      data: {
        academyId,
        name: dto.name,
        category: dto.category || 'operations',
        triggerType: dto.triggerType,
        conditions: dto.conditions || {},
        actionType: dto.actionType,
        actionConfig: dto.actionConfig || {},
        scheduleCron: dto.scheduleCron || null,
        timezone: normalizeTimezone(dto.timezone),
        requiresApproval: Boolean(dto.requiresApproval),
        isEnabled: dto.isEnabled ?? true,
      },
    });
  }

  async toggleRule(academyId: string, ruleId: string, isEnabled: boolean) {
    const rule = await this.prisma.automationRule.findFirst({ where: { id: ruleId, academyId, deletedAt: null } });
    if (!rule) throw new NotFoundException('Automation rule not found.');
    return this.prisma.automationRule.update({ where: { id: ruleId }, data: { isEnabled } });
  }

  /**
   * Idempotent rule execution sweep: creates follow-up/renewal/overdue tasks deterministically
   * with zero external AI dependency. Never executes irreversible financial payouts.
   */
  async runRule(academyId: string, ruleId: string, windowKey?: string) {
    const rule = await this.prisma.automationRule.findFirst({ where: { id: ruleId, academyId, deletedAt: null } });
    if (!rule) throw new NotFoundException('Automation rule not found.');
    const key = `rule-${rule.id}-${windowKey || new Date().toISOString().slice(0, 10)}`;

    const existing = await this.prisma.automationExecution.findUnique({ where: { idempotencyKey: key } });
    if (existing) {
      return { idempotentReplay: true, execution: existing };
    }

    const execution = await this.prisma.automationExecution.create({
      data: { academyId, ruleId: rule.id, idempotencyKey: key, status: 'running', attempts: 1, startedAt: new Date() },
    });

    try {
      let tasksCreated = 0;

      if (rule.triggerType === 'low_credit_packages') {
        const threshold = Number((rule.conditions as any)?.thresholdMinutes ?? 120);
        const lowPkgs = await this.prisma.studentPackage.findMany({
          where: { academyId, status: 'active', remainingMinutes: { lte: threshold }, deletedAt: null },
        });
        for (const p of lowPkgs) {
          const tKey = `auto-low-${rule.id}-${p.id}-${key}`;
          await this.prisma.scheduledTask.upsert({
            where: { idempotencyKey: tKey },
            update: {},
            create: {
              academyId,
              taskType: 'renewal_follow_up',
              entityType: 'student_package',
              entityId: p.id,
              title: `Renewal follow-up: ${p.remainingMinutes} min remaining`,
              dueAt: new Date(),
              idempotencyKey: tKey,
            },
          });
          tasksCreated++;
        }
      } else if (rule.triggerType === 'overdue_follow_ups') {
        const overdue = await this.prisma.leadFollowUp.findMany({
          where: { academyId, status: 'pending', dueAt: { lt: new Date() }, deletedAt: null },
        });
        for (const fu of overdue) {
          const tKey = `auto-fu-${rule.id}-${fu.id}-${key}`;
          await this.prisma.scheduledTask.upsert({
            where: { idempotencyKey: tKey },
            update: {},
            create: {
              academyId,
              taskType: 'overdue_lead_follow_up',
              entityType: 'lead_follow_up',
              entityId: fu.id,
              title: `Overdue follow-up reminder`,
              dueAt: new Date(),
              idempotencyKey: tKey,
            },
          });
          tasksCreated++;
        }
      } else if (rule.triggerType === 'overdue_invoices') {
        const overdueInvs = await this.prisma.invoice.findMany({
          where: { academyId, status: { in: ['issued', 'partial'] }, dueDate: { lt: new Date() } },
        });
        for (const inv of overdueInvs) {
          const tKey = `auto-inv-${rule.id}-${inv.id}-${key}`;
          await this.prisma.scheduledTask.upsert({
            where: { idempotencyKey: tKey },
            update: {},
            create: {
              academyId,
              taskType: 'payment_reminder_task',
              entityType: 'invoice',
              entityId: inv.id,
              title: `Payment reminder: ${inv.invoiceNumber}`,
              dueAt: new Date(),
              idempotencyKey: tKey,
            },
          });
          tasksCreated++;
        }
      }

      const done = await this.prisma.automationExecution.update({
        where: { id: execution.id },
        data: { status: 'succeeded', finishedAt: new Date(), result: { tasksCreated } },
      });
      await this.prisma.automationRule.update({ where: { id: rule.id }, data: { lastRunAt: new Date() } });
      return { idempotentReplay: false, execution: done };
    } catch (err: any) {
      await this.prisma.automationExecution.update({
        where: { id: execution.id },
        data: { status: 'failed', finishedAt: new Date(), error: err.message },
      });
      throw err;
    }
  }

  async listTasks(academyId: string, status?: string) {
    return this.prisma.scheduledTask.findMany({
      where: { academyId, ...(status ? { status } : {}) },
      orderBy: { dueAt: 'asc' },
      take: 100,
    });
  }

  async completeTask(academyId: string, id: string) {
    return this.prisma.scheduledTask.update({
      where: { id },
      data: { status: 'completed', completedAt: new Date() },
    });
  }

  async listExecutions(academyId: string) {
    return this.prisma.automationExecution.findMany({
      where: { academyId },
      include: { rule: { select: { name: true, triggerType: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
