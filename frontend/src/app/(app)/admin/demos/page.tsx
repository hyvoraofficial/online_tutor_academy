'use client';

import * as React from 'react';
import { CalendarCheck, ArrowRight, RefreshCw } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { IANA_TIMEZONES, detectBrowserTimezone } from '@/lib/timezone-client';
import { useToast } from '@/providers/ToastProvider';

export default function AdminDemosPage() {
  const { showToast } = useToast();
  const [tz, setTz] = React.useState('UTC');
  const [demos, setDemos] = React.useState<any[]>([]);
  const [consultations, setConsultations] = React.useState<any[]>([]);
  const [analytics, setAnalytics] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => { setTz(detectBrowserTimezone()); }, []);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [d, c, a] = await Promise.all([
        scholarbApi.listDemos(tz),
        scholarbApi.listConsultations(tz),
        scholarbApi.getDemoAnalytics(),
      ]);
      setDemos(d || []);
      setConsultations(c || []);
      setAnalytics(a);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [tz, showToast]);

  React.useEffect(() => { load(); }, [load]);

  const handleConvert = async (id: string) => {
    try {
      await scholarbApi.convertDemoToAdmission(id);
      showToast('Demo converted to Admission Application!', 'success');
      load();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <CalendarCheck className="h-5 w-5 text-teal-600" /> Consultations &amp; Demo Bookings
          </h1>
          <p className="text-xs text-slate-500">15-minute match calls, live demos, conflict protection, and admission conversion (BR-03).</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={tz} onChange={(e) => setTz(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs">
            {IANA_TIMEZONES.map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
          <button onClick={load} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium cursor-pointer">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        {[
          { label: 'Total Demos', value: analytics?.total ?? '—' },
          { label: 'Completed', value: analytics?.completed ?? '—' },
          { label: 'Converted', value: analytics?.converted ?? '—' },
          { label: 'Conversion Rate', value: analytics ? `${analytics.conversionRatePct}%` : '—' },
        ].map((k) => (
          <div key={k.label} className="sb-card p-4">
            <div className="text-xs text-slate-500">{k.label}</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{k.value}</div>
          </div>
        ))}
      </div>

      <div className="sb-card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-900">Demo Class Bookings ({tz})</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Parent</th>
                <th className="px-4 py-3">Scheduled Time</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Loading demos...</td></tr>
              ) : demos.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">No demo bookings recorded.</td></tr>
              ) : demos.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{d.studentName} <span className="text-slate-400">({d.grade || '—'})</span></td>
                  <td className="px-4 py-3">{d.parentName}<div className="text-slate-500">{d.parentEmail}</div></td>
                  <td className="px-4 py-3">{d.displayTime?.formatted || d.scheduledStartAt}</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-medium text-teal-700 capitalize">{d.status}</span></td>
                  <td className="px-4 py-3 flex gap-2">
                    {d.status !== 'completed' && d.status !== 'converted' && (
                      <button onClick={async () => { await scholarbApi.updateDemoStatus(d.id, 'completed'); load(); }} className="rounded border border-slate-200 px-2 py-1 hover:bg-slate-100 cursor-pointer">
                        Complete
                      </button>
                    )}
                    {d.status !== 'converted' && (
                      <button onClick={() => handleConvert(d.id)} className="inline-flex items-center gap-1 rounded bg-teal-600 px-2.5 py-1 font-medium text-white hover:bg-teal-700 cursor-pointer">
                        To Admission <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="sb-card p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">15-Min Match Consultations ({consultations.length})</h2>
        {consultations.length === 0 ? (
          <p className="text-xs text-slate-400">No consultations scheduled yet.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {consultations.map((c) => (
              <div key={c.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                <div className="font-semibold text-slate-900">{c.lead?.contactName || 'Prospective Parent'}</div>
                <div className="text-slate-500">{c.displayTime?.formatted} &bull; {c.durationMinutes} min</div>
                <div className="mt-1 text-slate-600">{c.parentExpectation || c.notes || 'Requirements call'}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
