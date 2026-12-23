'use client';

import * as React from 'react';
import Link from 'next/link';
import { RefreshCw, Download, ArrowRight } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { formatMinorMoney, downloadSafeCsv } from '@/lib/timezone-client';
import { useToast } from '@/providers/ToastProvider';

export default function ExecutiveOverviewPage() {
  const { showToast } = useToast();
  const [data, setData] = React.useState<any>(null);
  const [integrations, setIntegrations] = React.useState<any>(null);

  const load = React.useCallback(() => {
    Promise.all([scholarbApi.getExecutive(), scholarbApi.listIntegrations()])
      .then(([ex, ig]) => { setData(ex); setIntegrations(ig); })
      .catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  React.useEffect(() => { load(); }, [load]);

  const exportCsv = () => {
    if (!data) return;
    downloadSafeCsv(
      'scholarb-executive-summary.csv',
      ['Category', 'Metric', 'Value'],
      [
        ['Business', 'Total Students', data.businessOverview.totalStudents],
        ['Business', 'Active Students', data.businessOverview.activeStudents],
        ['Business', 'Active Tutors', data.businessOverview.activeTutors],
        ['Business', 'Total Parents', data.businessOverview.totalParents],
        ['Sales', 'Enquiries Received', data.admissionsSales.enquiriesReceived],
        ['Sales', 'Demo Conversion Rate %', data.admissionsSales.demoConversionRatePct],
        ['Ops', 'Sessions Completed', data.academicOperations.sessionsCompleted],
        ['Support', 'Open Tickets', data.customerExperience.openSupportTickets],
        ['Automation', 'Pending Tasks', data.customerExperience.pendingAutomationTasks],
      ],
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Executive Business Dashboard</h1>
          <p className="text-xs text-slate-500">Live database metrics across all 16 business requirements (currency-separated).</p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium cursor-pointer"><Download className="h-3.5 w-3.5" /> Export CSV</button>
          <button onClick={load} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium cursor-pointer"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
        </div>
      </div>

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Active Students', value: data.businessOverview.activeStudents, href: '/admin/students' },
              { label: 'Active Tutors', value: data.businessOverview.activeTutors, href: '/admin/tutors' },
              { label: 'Linked Parents', value: data.businessOverview.totalParents, href: '/admin/parents' },
              { label: 'Total Leads', value: data.businessOverview.totalLeads, href: '/admin/crm' },
              { label: 'Pending Follow-Ups', value: data.businessOverview.pendingFollowUps, href: '/admin/crm' },
              { label: 'Upcoming Demos', value: data.businessOverview.upcomingDemos, href: '/admin/demos' },
              { label: 'Demo Conversion %', value: `${data.admissionsSales.demoConversionRatePct}%`, href: '/admin/demos' },
              { label: 'Active Packages', value: data.businessOverview.activePackages, href: '/admin/packages' },
              { label: 'Completed Sessions', value: data.academicOperations.sessionsCompleted, href: '/admin/scheduling' },
              { label: 'Expiring Packages (14d)', value: data.businessOverview.expiringPackages, href: '/admin/packages' },
              { label: 'Open Support Tickets', value: data.customerExperience.openSupportTickets, href: '/admin/support' },
              { label: 'Pending Auto Tasks', value: data.customerExperience.pendingAutomationTasks, href: '/admin/automation' },
            ].map((k) => (
              <Link key={k.label} href={k.href} className="sb-card p-4 hover:border-teal-500 transition-colors flex flex-col justify-between">
                <div className="text-xs text-slate-500">{k.label}</div>
                <div className="mt-1 flex items-end justify-between">
                  <span className="text-2xl font-bold text-slate-900">{k.value}</span>
                  <ArrowRight className="h-4 w-4 text-teal-600" />
                </div>
              </Link>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(data.financialByCurrency.invoicedMinor || {}).map(([cur, inv]: any) => (
              <div key={cur} className="sb-card p-5 space-y-1">
                <div className="text-xs font-semibold uppercase text-teal-700">Financials ({cur})</div>
                <div className="text-xs text-slate-600">Invoiced: <strong className="text-slate-900">{formatMinorMoney(inv, cur)}</strong></div>
                <div className="text-xs text-slate-600">Collected: <strong className="text-emerald-700">{formatMinorMoney(data.financialByCurrency.collectedMinor?.[cur] || 0, cur)}</strong></div>
                <div className="text-xs text-slate-600">Outstanding: <strong className="text-amber-700">{formatMinorMoney(data.financialByCurrency.outstandingMinor?.[cur] || 0, cur)}</strong></div>
                <div className="text-xs text-slate-600">Tutor Earnings: <strong className="text-slate-900">{formatMinorMoney(data.financialByCurrency.tutorEarningsMinor?.[cur] || 0, cur)}</strong></div>
              </div>
            ))}
          </div>
        </>
      )}

      {integrations && (
        <div className="sb-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">Integration Providers</h2>
            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-teal-700">
              APP_MODE: {integrations.appMode}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {(integrations.providers || []).map((p: any) => (
              <div key={p.providerType} className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold capitalize text-slate-900">{p.providerType} ({p.providerName})</span>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    p.status === 'connected' ? 'bg-emerald-50 text-emerald-700' :
                    p.status === 'simulated_demo' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'
                  }`}>{p.status.replace(/_/g, ' ')}</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">{p.note}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
