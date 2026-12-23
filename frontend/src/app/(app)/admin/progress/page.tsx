'use client';

import * as React from 'react';
import { TrendingUp } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { useToast } from '@/providers/ToastProvider';

export default function AdminProgressPage() {
  const { showToast } = useToast();
  const [plans, setPlans] = React.useState<any[]>([]);
  const [reports, setReports] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    Promise.all([scholarbApi.listLearningPlans(), scholarbApi.listProgressReports()])
      .then(([p, r]) => { setPlans(p || []); setReports(r || []); })
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <TrendingUp className="h-5 w-5 text-teal-600" /> Personalized Learning &amp; Student Progress
        </h1>
        <p className="text-xs text-slate-500">Learning plans, objectives, milestones, and database-backed progress reports (BR-13).</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          <div className="sb-card p-6 text-xs text-slate-400">Loading learning plans...</div>
        ) : plans.length === 0 ? (
          <div className="sb-card p-6 text-xs text-slate-400">No learning plans created yet.</div>
        ) : plans.map((lp) => (
          <div key={lp.id} className="sb-card p-5 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="rounded bg-teal-50 px-2 py-0.5 font-semibold text-teal-700">{lp.subject?.name}</span>
              <span className="capitalize text-slate-500">{lp.status}</span>
            </div>
            <h3 className="text-sm font-bold text-slate-900">{lp.title}</h3>
            <p className="text-xs text-slate-500">{lp.student?.user?.firstName} {lp.student?.user?.lastName}</p>
            <div className="space-y-1 pt-2">
              {(lp.objectives || []).map((o: any) => (
                <div key={o.id} className="text-xs">
                  <div className="flex justify-between text-slate-700"><span>{o.title}</span><span className="font-semibold">{o.progressPercent}%</span></div>
                  <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100">
                    <div className="h-1.5 rounded-full bg-teal-600" style={{ width: `${o.progressPercent}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="sb-card p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">Generated Progress Reports ({reports.length})</h2>
        {reports.length === 0 ? (
          <p className="text-xs text-slate-400">No progress reports generated yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {reports.map((r) => (
              <div key={r.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                <div className="font-semibold text-slate-900">{r.student?.user?.firstName} {r.student?.user?.lastName}</div>
                <div className="text-slate-500 capitalize">{r.periodType}: {String(r.periodStart).slice(0, 10)} → {String(r.periodEnd).slice(0, 10)}</div>
                <div className="mt-1 text-slate-700">
                  Completed: {r.summaryData?.sessionsCompleted ?? 0} sessions ({r.summaryData?.totalTutoringMinutes ?? 0} min) &bull; Progress: {r.summaryData?.averageObjectiveProgressPct ?? 0}%
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
