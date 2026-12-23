import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { TenantGuard } from '../common/guards/tenant.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RbacGuard } from '../common/guards/rbac.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { groupTotalsByCurrency } from '../common/utils/money.util';

@ApiTags('Executive Dashboard')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Academy-Subdomain', required: true })
@UseGuards(TenantGuard, JwtAuthGuard, RbacGuard)
@Controller('analytics/executive')
export class ExecutiveController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('settings:read')
  @ApiOperation({ summary: 'Real DB-backed executive dashboard KPIs across all 16 BRs (currency-separated)' })
  async getExecutiveSummary(@Req() req: any) {
    const academyId = req.tenant.id;
    const now = new Date();
    const soon = new Date(now.getTime() + 14 * 24 * 3600 * 1000);

    const [
      totalStudents,
      activeStudents,
      totalTutors,
      activeTutors,
      totalParents,
      totalLeads,
      pendingFollowUps,
      upcomingConsultations,
      upcomingDemos,
      completedDemos,
      convertedDemos,
      activeAllocations,
      activePackages,
      expiringPackages,
      sessionsTotal,
      sessionsCompleted,
      sessionsCancelled,
      openTickets,
      pendingTasks,
      invoices,
      earnings,
      refundsPending,
    ] = await Promise.all([
      this.prisma.student.count({ where: { academyId, deletedAt: null } }),
      this.prisma.student.count({ where: { academyId, studentStatus: 'active', deletedAt: null } }),
      this.prisma.teacher.count({ where: { academyId, deletedAt: null } }),
      this.prisma.teacher.count({ where: { academyId, status: 'active', deletedAt: null } }),
      this.prisma.parentProfile.count({ where: { academyId, deletedAt: null } }),
      this.prisma.lead.count({ where: { academyId, deletedAt: null } }),
      this.prisma.leadFollowUp.count({ where: { academyId, status: 'pending', deletedAt: null } }),
      this.prisma.consultationBooking.count({ where: { academyId, status: 'scheduled', scheduledStartAt: { gte: now }, deletedAt: null } }),
      this.prisma.demoBooking.count({ where: { academyId, status: { in: ['requested', 'scheduled', 'confirmed'] }, deletedAt: null } }),
      this.prisma.demoBooking.count({ where: { academyId, status: 'completed', deletedAt: null } }),
      this.prisma.demoBooking.count({ where: { academyId, status: 'converted', deletedAt: null } }),
      this.prisma.tutorAllocation.count({ where: { academyId, status: 'active', deletedAt: null } }),
      this.prisma.studentPackage.count({ where: { academyId, status: 'active', deletedAt: null } }),
      this.prisma.studentPackage.count({ where: { academyId, status: 'active', expiresAt: { lte: soon }, deletedAt: null } }),
      this.prisma.tutoringSession.count({ where: { academyId, deletedAt: null } }),
      this.prisma.tutoringSession.count({ where: { academyId, status: 'completed', deletedAt: null } }),
      this.prisma.tutoringSession.count({ where: { academyId, status: 'cancelled', deletedAt: null } }),
      this.prisma.supportTicket.count({ where: { academyId, status: { in: ['open', 'assigned', 'in_progress', 'awaiting_response'] } } }),
      this.prisma.scheduledTask.count({ where: { academyId, status: 'pending' } }),
      this.prisma.invoice.findMany({ where: { academyId }, select: { currency: true, totalMinor: true, paidMinor: true, status: true } }),
      this.prisma.tutorEarning.findMany({ where: { academyId }, select: { currency: true, amountMinor: true, status: true } }),
      this.prisma.refund.count({ where: { academyId, status: 'requested' } }),
    ]);

    const demoDenominator = completedDemos + convertedDemos;
    return {
      generatedAt: now.toISOString(),
      businessOverview: {
        totalStudents,
        activeStudents,
        totalTutors,
        activeTutors,
        totalParents,
        totalLeads,
        pendingFollowUps,
        upcomingConsultations,
        upcomingDemos,
        activeAllocations,
        activePackages,
        expiringPackages,
      },
      admissionsSales: {
        enquiriesReceived: totalLeads,
        demoConversionRatePct: demoDenominator > 0 ? Number(((convertedDemos / demoDenominator) * 100).toFixed(1)) : 0,
        completedDemos,
        convertedDemos,
      },
      academicOperations: {
        sessionsTotal,
        sessionsCompleted,
        sessionsCancelled,
        completionRatePct: sessionsTotal > 0 ? Number(((sessionsCompleted / sessionsTotal) * 100).toFixed(1)) : 0,
      },
      financialByCurrency: {
        invoicedMinor: groupTotalsByCurrency(invoices, (i) => i.totalMinor),
        collectedMinor: groupTotalsByCurrency(invoices, (i) => i.paidMinor),
        outstandingMinor: groupTotalsByCurrency(invoices, (i) => (i.totalMinor > i.paidMinor ? i.totalMinor - i.paidMinor : 0n)),
        tutorEarningsMinor: groupTotalsByCurrency(earnings, (e) => e.amountMinor),
        pendingRefunds: refundsPending,
      },
      customerExperience: {
        openSupportTickets: openTickets,
        pendingAutomationTasks: pendingTasks,
      },
    };
  }
}
