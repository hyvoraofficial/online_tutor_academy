'use client';

import * as React from 'react';
import { StatsCard } from '@/components/shared/StatsCard';
import { DataTable } from '@/components/shared/DataTable';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { GraduationCap, Users, Calendar, BarChart3, TrendingUp } from 'lucide-react';
import { API_BASE_URL, getAuthHeaders, getApiErrorMessage } from '@/config/api.config';
import { studentService } from '@/services/student.service';
import { useToast } from '@/providers/ToastProvider';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';

interface StudentRow {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  admissionNumber: string;
  parentName: string;
  parentPhone: string;
  status: string;
}

export default function AnalyticsPage() {
  const { toast } = useToast();
  const [stats, setStats] = React.useState({
    totalStudents: 0,
    totalTeachers: 0,
    activeBatches: 0,
    totalRevenue: 0,
    averageAttendanceRate: 0,
  });
  const [revenueHistory, setRevenueHistory] = React.useState<Array<{ name: string; amount: number }>>([]);
  const [students, setStudents] = React.useState<StudentRow[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    const loadAnalytics = async () => {
      setIsLoading(true);
      try {
        const headers = getAuthHeaders();
        const [dashRes, revRes, studentsRes] = await Promise.all([
          fetch(`${API_BASE_URL}/analytics/dashboard`, { headers }),
          fetch(`${API_BASE_URL}/analytics/revenue`, { headers }),
          studentService.findAll(undefined, undefined, undefined, 1, 50),
        ]);

        const dashBody = await dashRes.json();
        if (!dashRes.ok || !dashBody.success) {
          throw new Error(getApiErrorMessage(dashBody, 'Failed to load dashboard metrics.'));
        }
        if (dashBody.data?.overall) {
          setStats({
            totalStudents: Number(dashBody.data.overall.totalStudents || 0),
            totalTeachers: Number(dashBody.data.overall.totalTeachers || 0),
            activeBatches: Number(dashBody.data.overall.activeBatches || 0),
            totalRevenue: Number(dashBody.data.overall.totalRevenue || 0),
            averageAttendanceRate: Number(dashBody.data.overall.averageAttendanceRate || 0),
          });
        }

        const revBody = await revRes.json();
        if (revRes.ok && revBody.success && Array.isArray(revBody.data?.monthlyRevenueTrend)) {
          setRevenueHistory(
            revBody.data.monthlyRevenueTrend.map((item: any) => ({
              name: item.month,
              amount: Number(item.collections || 0),
            })),
          );
        }

        const list = studentsRes?.students || [];
        setStudents(
          list.map((s: any) => ({
            id: s.id,
            firstName: s.firstName || s.user?.firstName || '',
            lastName: s.lastName || s.user?.lastName || '',
            email: s.email || s.user?.email || '',
            admissionNumber: s.admissionNumber || 'N/A',
            parentName: s.parentName || s.fatherName || 'N/A',
            parentPhone: s.parentPhone || 'N/A',
            status: s.status || 'active',
          })),
        );
      } catch (err: any) {
        toast('Analytics Load Failed', err.message || 'Unable to load live metrics.', 'error');
      } finally {
        setIsLoading(false);
      }
    };
    loadAnalytics();
  }, [toast]);

  // Columns for student table
  const studentColumns = [
    {
      header: 'Student Name',
      accessor: (row: StudentRow) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center font-extrabold text-xs text-primary border border-primary/30 shrink-0">
            {(row.firstName || 'S').substring(0, 1)}
          </div>
          <div className="flex flex-col">
            <span className="font-extrabold text-slate-950 text-xs">{row.firstName} {row.lastName}</span>
            <span className="text-[11px] font-bold text-slate-600">{row.email}</span>
          </div>
        </div>
      ),
    },
    {
      header: 'Admission No',
      accessor: (row: StudentRow) => (
        <span className="font-mono text-xs font-extrabold text-slate-900">{row.admissionNumber}</span>
      ),
    },
    {
      header: 'Parent Contact',
      accessor: (row: StudentRow) => (
        <div className="flex flex-col text-xs font-bold text-slate-800">
          <span>{row.parentName}</span>
          <span className="text-[11px] text-slate-600 font-mono">{row.parentPhone}</span>
        </div>
      ),
    },
    {
      header: 'Status',
      accessor: (row: StudentRow) => (
        <Badge variant={row.status === 'active' ? 'success' : 'neutral'}>
          {row.status}
        </Badge>
      ),
    },
  ];

  const attendancePct = Math.min(100, Math.max(0, stats.averageAttendanceRate));

  return (
    <div className="space-y-8 animate-fade-in select-none p-8">
      {/* Welcome header */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-black tracking-tight text-slate-950">
          Academy Analytics & Metrics
        </h1>
        <p className="text-xs text-slate-600 font-extrabold">
          {isLoading ? 'Loading live academy metrics...' : 'Real-time metrics, revenue trends, and operational analytics from the database.'}
        </p>
      </div>

      {/* Stats Cards Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard
          title="Total Students"
          value={stats.totalStudents}
          description="Active admissions"
          icon={<GraduationCap className="w-5 h-5 text-primary" />}
        />
        <StatsCard
          title="Academic Faculty"
          value={stats.totalTeachers}
          description="Teachers & tutors"
          icon={<Users className="w-5 h-5 text-primary" />}
        />
        <StatsCard
          title="Active Batches"
          value={stats.activeBatches}
          description="Active cohorts"
          icon={<Calendar className="w-5 h-5 text-primary" />}
        />
        <StatsCard
          title="Total Collections"
          value={`₹${stats.totalRevenue.toLocaleString()}`}
          description="Realized fee ledger"
          icon={<BarChart3 className="w-5 h-5 text-primary" />}
        />
      </div>

      {/* Analytical Charts and Recent Items */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Collection Trends Graph */}
        <Card className="lg:col-span-2 flex flex-col gap-4 border border-slate-200 bg-white shadow-xs">
          <div className="flex justify-between items-center">
            <div className="flex flex-col gap-0.5">
              <h3 className="text-sm font-extrabold text-slate-950">Revenue Ledger Trends</h3>
              <p className="text-xs text-slate-600 font-bold">Monthly realized collections over the last 6 months.</p>
            </div>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="h-64 w-full text-xs font-bold">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueHistory}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ff006e" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#ff006e" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" vertical={false} />
                <XAxis dataKey="name" stroke="#1e293b" tickLine={false} />
                <YAxis stroke="#1e293b" tickLine={false} />
                <Tooltip />
                <Area type="monotone" dataKey="amount" stroke="#ff006e" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Attendance Statistics Summary */}
        <Card className="flex flex-col justify-between border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-col gap-0.5">
            <h3 className="text-sm font-extrabold text-slate-950">Attendance Statistics</h3>
            <p className="text-xs text-slate-600 font-bold">Average recorded attendance rate.</p>
          </div>
          <div className="flex flex-col items-center justify-center py-6">
            <div className="relative w-36 h-36 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90">
                <circle cx="72" cy="72" r="64" stroke="#cbd5e1" strokeWidth="8" fill="transparent" />
                <circle cx="72" cy="72" r="64" stroke="#ff006e" strokeWidth="8" fill="transparent"
                  strokeDasharray={402}
                  strokeDashoffset={402 - (402 * attendancePct) / 100}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-2xl font-black tracking-tight text-slate-950">{attendancePct}%</span>
                <span className="text-[10px] text-slate-600 uppercase font-black">Avg Rate</span>
              </div>
            </div>
          </div>
          <div className="border-t border-slate-200 pt-4 text-xs font-bold text-slate-800 flex justify-between">
            <span>Target Goal: 95.0%</span>
            <span className={attendancePct >= 75 ? 'text-emerald-700 font-extrabold' : 'text-amber-700 font-extrabold'}>
              {attendancePct === 0 ? 'No Data Yet' : attendancePct >= 75 ? 'Normal Range' : 'Needs Attention'}
            </span>
          </div>
        </Card>
      </div>

      {/* Recent Admissions list */}
      <Card className="flex flex-col gap-4 border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-sm font-extrabold text-slate-950">Recent Student Admissions</h3>
          <p className="text-xs text-slate-600 font-bold">Registered students from the live database.</p>
        </div>
        <DataTable
          columns={studentColumns}
          data={students}
          searchPlaceholder="Search students..."
          searchKey="firstName"
        />
      </Card>
    </div>
  );
}
