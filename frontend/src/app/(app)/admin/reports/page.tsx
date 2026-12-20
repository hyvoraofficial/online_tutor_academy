'use client';

import * as React from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FileSpreadsheet, Download } from 'lucide-react';
import { useToast } from '@/providers/ToastProvider';
import { useBranchContext } from '@/providers/BranchProvider';
import { API_BASE_URL, getAuthHeaders, getApiErrorMessage } from '@/config/api.config';
import { studentService } from '@/services/student.service';
import { teacherService } from '@/services/teacher.service';
import { financeService } from '@/services/finance.service';

function safeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [
    headers.map(safeCsvCell).join(','),
    ...rows.map((r) => r.map(safeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const { toast } = useToast();
  const { selectedBranchId } = useBranchContext();
  const [exportingKey, setExportingKey] = React.useState<string | null>(null);

  const handleExport = async (key: string, reportName: string) => {
    setExportingKey(key);
    try {
      const dateTag = new Date().toISOString().split('T')[0];
      if (key === 'students') {
        const res = await studentService.findAll(
          selectedBranchId || undefined,
          undefined,
          undefined,
          1,
          100,
        );
        const rows = (res.students || []).map((s: any) => [
          s.admissionNumber,
          `${s.firstName || ''} ${s.lastName || ''}`.trim(),
          s.email || '',
          s.phone || '',
          s.branch?.name || '',
          s.course?.name || '',
          s.batch?.name || '',
          s.status || '',
        ]);
        downloadCsv(
          `student-enrollment-${dateTag}.csv`,
          ['Admission No', 'Student Name', 'Email', 'Phone', 'Branch', 'Course', 'Batch', 'Status'],
          rows,
        );
      } else if (key === 'fees') {
        const allocations = await financeService.findAllAllocations();
        const rows = (allocations || []).map((a: any) => {
          const sName = `${a.student?.user?.firstName || a.student?.firstName || ''} ${a.student?.user?.lastName || a.student?.lastName || ''}`.trim();
          const remaining = Math.max(0, Number(a.totalAmount) - Number(a.discountAmount || 0) - Number(a.paidAmount));
          return [
            a.student?.admissionNumber || '',
            sName,
            a.feeStructure?.name || '',
            a.totalAmount,
            a.discountAmount || 0,
            a.paidAmount,
            remaining,
            a.dueDate ? new Date(a.dueDate).toISOString().split('T')[0] : '',
            a.status,
          ];
        });
        downloadCsv(
          `fee-collection-ledger-${dateTag}.csv`,
          ['Admission No', 'Student Name', 'Fee Structure', 'Total Amount', 'Discount', 'Paid Amount', 'Balance', 'Due Date', 'Status'],
          rows,
        );
      } else if (key === 'attendance') {
        const res = await fetch(`${API_BASE_URL}/analytics/attendance`, {
          headers: getAuthHeaders(),
          credentials: 'include',
        });
        const body = await res.json();
        if (!res.ok || !body.success) {
          throw new Error(getApiErrorMessage(body, 'Failed to fetch attendance report.'));
        }
        const rows = (body.data?.batchRankings || []).map((b: any) => [
          b.rank,
          b.batchName,
          `${b.attendanceRate}%`,
        ]);
        downloadCsv(
          `attendance-breakdown-${dateTag}.csv`,
          ['Rank', 'Batch Name', 'Attendance Rate'],
          rows,
        );
      } else if (key === 'teachers') {
        const res = await teacherService.findAll(undefined, undefined, 1, 100);
        const rows = (res.teachers || []).map((t: any) => [
          t.employeeNumber || '',
          `${t.firstName || t.user?.firstName || ''} ${t.lastName || t.user?.lastName || ''}`.trim(),
          t.email || t.user?.email || '',
          t.designation || '',
          t.qualification || '',
          t.status || '',
        ]);
        downloadCsv(
          `teacher-roster-${dateTag}.csv`,
          ['Employee No', 'Name', 'Email', 'Designation', 'Qualification', 'Status'],
          rows,
        );
      }

      toast('Export Ready', `${reportName} downloaded as CSV.`, 'success');
    } catch (err: any) {
      toast('Export Failed', err.message || 'Unable to generate report.', 'error');
    } finally {
      setExportingKey(null);
    }
  };

  const reports = [
    { key: 'students', title: 'Student Enrollment Master Register', desc: 'Full student demographic data, batch assignments, and contact details.' },
    { key: 'fees', title: 'Monthly Fee Collection Ledger', desc: 'Detailed breakdown of fee allocations, discounts, paid totals, and balances.' },
    { key: 'attendance', title: 'Subject-wise Attendance Breakdown', desc: 'Attendance percentage rankings across active cohorts (last 30 days).' },
    { key: 'teachers', title: 'Teacher Workload & Class Schedules', desc: 'Active faculty roster, designations, qualifications, and statuses.' },
  ];

  return (
    <div className="space-y-6 animate-fade-in select-none">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">Reports & Data Export</h1>
        <p className="text-xs text-slate-500 font-semibold mt-0.5">Generate and download CSV reports directly from live database records.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {reports.map((rep) => (
          <Card key={rep.key} className="p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">{rep.title}</h3>
              </div>
              <p className="text-xs text-slate-500">{rep.desc}</p>
            </div>
            <Button
              variant="secondary"
              disabled={exportingKey === rep.key}
              onClick={() => handleExport(rep.key, rep.title)}
              className="gap-2 h-9 text-xs w-fit"
            >
              <Download className="w-3.5 h-3.5" />
              {exportingKey === rep.key ? 'Generating...' : 'Download Export (.CSV)'}
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
