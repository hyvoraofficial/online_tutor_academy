'use client';

import * as React from 'react';
import { Card } from '@/components/ui/Card';
import { StatsCard } from '@/components/shared/StatsCard';
import { DataTable } from '@/components/shared/DataTable';
import { Badge } from '@/components/ui/Badge';
import { School, CreditCard, BarChart3, Activity, ArrowUpRight } from 'lucide-react';
import { API_BASE_URL, getAuthHeaders, getApiErrorMessage } from '@/config/api.config';
import { useToast } from '@/providers/ToastProvider';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';

interface PlatformAcademyRow {
  id: string;
  name: string;
  subdomain: string;
  tier: string;
  status: string;
  renewalDate: string;
}

export default function SuperAdminDashboard() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = React.useState(true);
  const [stats, setStats] = React.useState({
    totalAcademies: 0,
    activeAcademies: 0,
    suspendedAcademies: 0,
    totalUsers: 0,
    totalStudents: 0,
    totalTeachers: 0,
    activeSubscriptionsCount: 0,
    monthlySubscriptionRevenue: 0,
  });
  const [academiesData, setAcademiesData] = React.useState<PlatformAcademyRow[]>([]);

  React.useEffect(() => {
    const loadPlatformStats = async () => {
      setIsLoading(true);
      try {
        const res = await fetch(`${API_BASE_URL}/academy/platform/stats`, {
          headers: getAuthHeaders(),
          credentials: 'include',
        });
        const body = await res.json();
        if (!res.ok || !body.success) {
          throw new Error(getApiErrorMessage(body, 'Failed to load platform stats.'));
        }
        const d = body.data || {};
        setStats({
          totalAcademies: Number(d.totalAcademies || 0),
          activeAcademies: Number(d.activeAcademies || 0),
          suspendedAcademies: Number(d.suspendedAcademies || 0),
          totalUsers: Number(d.totalUsers || 0),
          totalStudents: Number(d.totalStudents || 0),
          totalTeachers: Number(d.totalTeachers || 0),
          activeSubscriptionsCount: Number(d.activeSubscriptionsCount || 0),
          monthlySubscriptionRevenue: Number(d.monthlySubscriptionRevenue || 0),
        });
        setAcademiesData(Array.isArray(d.academies) ? d.academies : []);
      } catch (err: any) {
        toast('Platform Stats Unavailable', err.message || 'Unable to load platform metrics.', 'error');
      } finally {
        setIsLoading(false);
      }
    };
    loadPlatformStats();
  }, [toast]);

  const columns = [
    {
      header: 'Academy Name',
      accessor: (row: PlatformAcademyRow) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center font-bold text-xs text-primary">
            {(row.name || 'A').substring(0, 1)}
          </div>
          <div className="flex flex-col">
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">{row.name}</span>
            <span className="text-xs text-zinc-400 font-mono">{row.subdomain}.hyvora.com</span>
          </div>
        </div>
      ),
    },
    {
      header: 'Subscription Tier',
      accessor: (row: PlatformAcademyRow) => (
        <span className="font-semibold text-xs text-zinc-600 dark:text-zinc-400 bg-zinc-50 border border-zinc-100 dark:bg-zinc-800/40 dark:border-zinc-800 px-2 py-0.5 rounded-lg">
          {row.tier}
        </span>
      ),
    },
    {
      header: 'Renewal Date',
      accessor: (row: PlatformAcademyRow) => (
        <span className="text-xs font-mono">{row.renewalDate}</span>
      ),
    },
    {
      header: 'Status',
      accessor: (row: PlatformAcademyRow) => (
        <Badge variant={row.status === 'active' ? 'success' : 'error'}>
          {row.status}
        </Badge>
      ),
    },
  ];

  const breakdownChart = [
    { label: 'Active Academies', count: stats.activeAcademies },
    { label: 'Suspended', count: stats.suspendedAcademies },
    { label: 'Subscriptions', count: stats.activeSubscriptionsCount },
    { label: 'Teachers', count: stats.totalTeachers },
  ];

  return (
    <div className="space-y-8 animate-fade-in select-none">
      {/* Header welcome */}
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          HYVORA Platform Control Center
        </h1>
        <p className="text-sm text-zinc-400 font-medium">
          {isLoading ? 'Loading live platform telemetry...' : 'Live SaaS tenant registrations, user counts, and active subscriptions.'}
        </p>
      </div>

      {/* Stats Cards Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard
          title="Active Academies"
          value={`${stats.activeAcademies} / ${stats.totalAcademies}`}
          description="Registered tenants"
          icon={<School className="w-5 h-5 text-primary" />}
        />
        <StatsCard
          title="Active Subscriptions"
          value={stats.activeSubscriptionsCount}
          description="Active billing plans"
          icon={<CreditCard className="w-5 h-5 text-primary" />}
        />
        <StatsCard
          title="Platform Revenue (MRR)"
          value={`₹${stats.monthlySubscriptionRevenue.toLocaleString()}`}
          description="Active plan MRR"
          icon={<BarChart3 className="w-5 h-5 text-primary" />}
        />
        <StatsCard
          title="Total Platform Users"
          value={stats.totalUsers}
          description={`${stats.totalStudents} students • ${stats.totalTeachers} teachers`}
          icon={<Activity className="w-5 h-5 text-primary" />}
        />
      </div>

      {/* Breakdown Chart and Platform Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <div className="flex flex-col gap-0.5">
              <h3 className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Platform Resource Overview</h3>
              <p className="text-xs text-zinc-400">Live counts across all registered academies.</p>
            </div>
            <ArrowUpRight className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="h-64 w-full text-xs font-semibold">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={breakdownChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="label" stroke="#94a3b8" tickLine={false} />
                <YAxis stroke="#94a3b8" tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" fill="var(--primary-color)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="flex flex-col justify-between">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h3 className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Live Database Totals</h3>
              <p className="text-xs text-zinc-400">Verified PostgreSQL record counts.</p>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-zinc-500">Total Academies:</span>
                <span>{stats.totalAcademies}</span>
              </div>
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-zinc-500">Active / Suspended:</span>
                <span>{stats.activeAcademies} / {stats.suspendedAcademies}</span>
              </div>
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-zinc-500">Total Students:</span>
                <span>{stats.totalStudents}</span>
              </div>
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-zinc-500">Total Teachers:</span>
                <span>{stats.totalTeachers}</span>
              </div>
            </div>
          </div>

          <div className="border-t border-border pt-4 text-xs font-semibold text-zinc-500 flex justify-between">
            <span>Source: PostgreSQL</span>
            <span className="text-emerald-500">{isLoading ? 'Syncing...' : 'Live'}</span>
          </div>
        </Card>
      </div>

      {/* SaaS Tenants grid */}
      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-sm font-bold text-zinc-800 dark:text-zinc-200">Registered SaaS Academy Tenants</h3>
          <p className="text-xs text-zinc-400">List of educational academies utilizing the HYVORA platform.</p>
        </div>
        <DataTable
          columns={columns}
          data={academiesData}
          searchPlaceholder="Search academies..."
          searchKey="name"
        />
      </Card>
    </div>
  );
}
