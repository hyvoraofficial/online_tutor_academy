import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsQueryDto } from './dto/analytics-query.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // HELPER CACHE CHECKER
  // ==========================================

  private async getCachedMetric(
    academyId: string,
    key: string,
    dimension = 'overall',
    dimensionId: string | null = null,
  ) {
    const cached = await this.prisma.dashboardCache.findFirst({
      where: {
        academyId,
        metricKey: key,
        dimension,
        dimensionId: dimensionId || '00000000-0000-0000-0000-000000000000',
        cachedUntil: { gte: new Date() },
        deletedAt: null,
      },
    });
    return cached
      ? {
          value: parseFloat(cached.metricValue.toString()),
          rawData: cached.rawData,
        }
      : null;
  }

  async invalidateAcademyCache(academyId: string): Promise<void> {
    await this.prisma.dashboardCache.updateMany({
      where: { academyId, deletedAt: null },
      data: { cachedUntil: new Date(0) },
    });
  }

  private async setCachedMetric(
    academyId: string,
    key: string,
    value: number,
    rawData: any = {},
    dimension = 'overall',
    dimensionId: string | null = null,
  ) {
    const expiry = new Date();
    expiry.setHours(expiry.getHours() + 1); // Cache for 1 hour

    await this.prisma.dashboardCache.upsert({
      where: {
        uq_academy_metric_dimension: {
          academyId,
          metricKey: key,
          dimension,
          dimensionId: dimensionId || '00000000-0000-0000-0000-000000000000', // Unique mapping fallback
        },
      },
      update: {
        metricValue: new Prisma.Decimal(value.toString()),
        rawData,
        cachedUntil: expiry,
        deletedAt: null,
      },
      create: {
        academyId,
        metricKey: key,
        metricValue: new Prisma.Decimal(value.toString()),
        dimension,
        dimensionId: dimensionId || '00000000-0000-0000-0000-000000000000',
        rawData,
        cachedUntil: expiry,
      },
    });
  }

  // ==========================================
  // DASHBOARD STATISTICS (OPTIMIZED METRICS)
  // ==========================================

  async getDashboardStats(academyId: string, query: AnalyticsQueryDto) {
    const refresh = query.refreshCache || false;
    const cacheKey = 'dashboard_stats';

    if (!refresh) {
      const cached = await this.getCachedMetric(academyId, cacheKey);
      if (cached) return cached.rawData;
    }

    // Run optimized database counts & aggregation queries
    const [
      studentsCount,
      teachersCount,
      batchesCount,
      revenueResult,
      attendanceRateResult,
    ] = await Promise.all([
      this.prisma.student.count({ where: { academyId, deletedAt: null } }),
      this.prisma.teacher.count({ where: { academyId, deletedAt: null } }),
      this.prisma.batch.count({
        where: { academyId, status: 'active', deletedAt: null },
      }),
      // Optimized query: Sum of paid fees transactions
      this.prisma.payment.aggregate({
        where: { academyId, deletedAt: null },
        _sum: { amountPaid: true },
      }),
      // Attendance rates percentages (exclude soft-deleted sessions & records)
      this.prisma.attendanceRecord.aggregate({
        where: {
          academyId,
          deletedAt: null,
          attendance: { deletedAt: null },
        },
        _count: { id: true },
      }),
    ]);

    // Average attendance percentage
    const presentRecords = await this.prisma.attendanceRecord.count({
      where: {
        academyId,
        status: 'present',
        deletedAt: null,
        attendance: { deletedAt: null },
      },
    });
    const totalRecordsCount = attendanceRateResult._count.id;
    const avgAttendanceRate =
      totalRecordsCount > 0 ? (presentRecords / totalRecordsCount) * 100 : 0;

    const revenue = revenueResult._sum?.amountPaid
      ? parseFloat(revenueResult._sum.amountPaid.toString())
      : 0;

    const statsPayload = {
      overall: {
        totalStudents: studentsCount,
        totalTeachers: teachersCount,
        activeBatches: batchesCount,
        totalRevenue: revenue,
        averageAttendanceRate: parseFloat(avgAttendanceRate.toFixed(2)),
      },
    };

    await this.setCachedMetric(academyId, cacheKey, revenue, statsPayload);

    return statsPayload;
  }

  // ==========================================
  // STUDENT ANALYTICS TRENDS
  // ==========================================

  async getStudentAnalytics(academyId: string) {
    // 1. Gender breakdown using Prisma GroupBy
    const genderGroups = await this.prisma.student.groupBy({
      by: ['gender'],
      where: { academyId, deletedAt: null },
      _count: { id: true },
    });

    const genderSplits = genderGroups.map((g) => ({
      name: g.gender || 'Other',
      count: g._count.id,
    }));

    // 2. Real admission trends over the last 6 months
    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const recentStudents = await this.prisma.student.findMany({
      where: {
        academyId,
        deletedAt: null,
        createdAt: { gte: sixMonthsAgo },
      },
      select: { createdAt: true },
    });

    const monthLabels = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    const monthlyCounts = new Map<string, number>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      monthlyCounts.set(key, 0);
    }
    for (const s of recentStudents) {
      const key = `${s.createdAt.getFullYear()}-${s.createdAt.getMonth()}`;
      if (monthlyCounts.has(key)) {
        monthlyCounts.set(key, (monthlyCounts.get(key) || 0) + 1);
      }
    }

    const admissionGrowthTrend = Array.from(monthlyCounts.entries()).map(
      ([key, admissions]) => {
        const monthIndex = Number(key.split('-')[1]);
        return { month: monthLabels[monthIndex], admissions };
      },
    );

    return {
      genderDistribution: genderSplits,
      admissionGrowthTrend,
    };
  }

  // ==========================================
  // TEACHER ANALYTICS DISTRIBUTION
  // ==========================================

  async getTeacherAnalytics(academyId: string) {
    const [totalTeachers, pendingLeavesCount, statusGroups] = await Promise.all(
      [
        this.prisma.teacher.count({
          where: { academyId, deletedAt: null },
        }),
        this.prisma.teacherLeave.count({
          where: { academyId, status: 'pending', deletedAt: null },
        }),
        this.prisma.teacher.groupBy({
          by: ['status'],
          where: { academyId, deletedAt: null },
          _count: { id: true },
        }),
      ],
    );

    return {
      totalTeachersCount: totalTeachers,
      pendingLeaveRequests: pendingLeavesCount,
      statusDistribution: statusGroups.map((s) => ({
        status: s.status || 'active',
        count: s._count.id,
      })),
    };
  }

  // ==========================================
  // REVENUE ANALYTICS AGGREGATES
  // ==========================================

  async getRevenueAnalytics(academyId: string) {
    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [modeCollections, recentPayments] = await Promise.all([
      this.prisma.payment.groupBy({
        by: ['paymentMode'],
        where: { academyId, deletedAt: null },
        _sum: { amountPaid: true },
      }),
      this.prisma.payment.findMany({
        where: {
          academyId,
          deletedAt: null,
          paymentDate: { gte: sixMonthsAgo },
        },
        select: { paymentDate: true, amountPaid: true },
      }),
    ]);

    const collectionsSummary = modeCollections.map((m) => ({
      method: m.paymentMode,
      totalAmount: m._sum?.amountPaid
        ? parseFloat(m._sum.amountPaid.toString())
        : 0,
    }));

    const monthLabels = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Dec',
    ];
    const fullMonthLabels = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    void monthLabels;
    const monthlyTotals = new Map<string, number>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthlyTotals.set(`${d.getFullYear()}-${d.getMonth()}`, 0);
    }
    for (const p of recentPayments) {
      const key = `${p.paymentDate.getFullYear()}-${p.paymentDate.getMonth()}`;
      if (monthlyTotals.has(key)) {
        monthlyTotals.set(
          key,
          (monthlyTotals.get(key) || 0) + parseFloat(p.amountPaid.toString()),
        );
      }
    }

    const monthlyRevenueTrend = Array.from(monthlyTotals.entries()).map(
      ([key, collections]) => {
        const monthIndex = Number(key.split('-')[1]);
        return {
          month: fullMonthLabels[monthIndex],
          collections: parseFloat(collections.toFixed(2)),
        };
      },
    );

    return {
      collectionsSummary,
      monthlyRevenueTrend,
    };
  }

  // ==========================================
  // ATTENDANCE ANALYTICS RANKS
  // ==========================================

  async getAttendanceAnalytics(academyId: string) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const records = await this.prisma.attendanceRecord.findMany({
      where: {
        academyId,
        deletedAt: null,
        attendance: {
          deletedAt: null,
          date: { gte: thirtyDaysAgo },
        },
      },
      select: {
        status: true,
        attendance: {
          select: {
            date: true,
            batchId: true,
            batch: { select: { name: true } },
          },
        },
      },
    });

    const dailyMap = new Map<string, { present: number; total: number }>();
    const batchMap = new Map<
      string,
      { batchName: string; present: number; total: number }
    >();

    for (const r of records) {
      const dateStr = r.attendance.date.toISOString().split('T')[0];
      const dayEntry = dailyMap.get(dateStr) || { present: 0, total: 0 };
      dayEntry.total += 1;
      if (r.status === 'present' || r.status === 'late') {
        dayEntry.present += 1;
      }
      dailyMap.set(dateStr, dayEntry);

      const bId = r.attendance.batchId;
      const batchEntry = batchMap.get(bId) || {
        batchName: r.attendance.batch?.name || 'Batch',
        present: 0,
        total: 0,
      };
      batchEntry.total += 1;
      if (r.status === 'present' || r.status === 'late') {
        batchEntry.present += 1;
      }
      batchMap.set(bId, batchEntry);
    }

    const attendanceTrends = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, stats]) => ({
        date,
        presencePercentage:
          stats.total > 0
            ? parseFloat(((stats.present / stats.total) * 100).toFixed(1))
            : 0,
      }));

    const batchRankings = Array.from(batchMap.values())
      .map((stats) => ({
        batchName: stats.batchName,
        attendanceRate:
          stats.total > 0
            ? parseFloat(((stats.present / stats.total) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.attendanceRate - a.attendanceRate)
      .slice(0, 10)
      .map((item, idx) => ({ rank: idx + 1, ...item }));

    return {
      attendanceTrends,
      batchRankings,
    };
  }
}
