'use client';

import * as React from 'react';
import { CalendarDays, CheckCircle2, RefreshCw } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { IANA_TIMEZONES, detectBrowserTimezone } from '@/lib/timezone-client';
import { useToast } from '@/providers/ToastProvider';

export default function AdminSchedulingPage() {
  const { showToast } = useToast();
  const [tz, setTz] = React.useState('UTC');
  const [sessions, setSessions] = React.useState<any[]>([]);
  const [reschedules, setReschedules] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => { setTz(detectBrowserTimezone()); }, []);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [s, r] = await Promise.all([
        scholarbApi.getCalendar(tz),
        scholarbApi.listRescheduleRequests(),
      ]);
      setSessions(s || []);
      setReschedules(r || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [tz, showToast]);

  React.useEffect(() => { load(); }, [load]);

  const handleComplete = async (session: any) => {
    try {
      const res = await scholarbApi.completeSession(session.id, {
        actualDurationMinutes: session.scheduledDurationMinutes || 60,
        attendanceStatus: 'present',
        topicsCovered: 'Completed via operations desk',
      });
      showToast(res.idempotentReplay ? 'Already completed (idempotent replay safe)' : 'Session completed — credits & earnings updated atomically', 'success');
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
            <CalendarDays className="h-5 w-5 text-teal-600" /> International Scheduling &amp; Sessions
          </h1>
          <p className="text-xs text-slate-500">UTC-stored sessions converted into your selected IANA timezone (DST-safe, BR-07 &amp; BR-08).</p>
        </div>
        <div className="flex gap-2">
          <select value={tz} onChange={(e) => setTz(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs">
            {IANA_TIMEZONES.map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
          <button onClick={load} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs cursor-pointer">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      <div className="sb-card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-900">Tutoring Sessions ({tz})</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Session</th>
                <th className="px-4 py-3">Tutor</th>
                <th className="px-4 py-3">Local Time ({tz})</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Loading schedule...</td></tr>
              ) : sessions.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No tutoring sessions scheduled.</td></tr>
              ) : sessions.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{s.title}<div className="text-slate-500">{s.subject?.name} &bull; {s.sessionType}</div></td>
                  <td className="px-4 py-3">{s.teacher?.user?.firstName} {s.teacher?.user?.lastName}</td>
                  <td className="px-4 py-3 font-medium">{s.displayStart?.formatted}</td>
                  <td className="px-4 py-3">{s.actualDurationMinutes || s.scheduledDurationMinutes} min</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-teal-50 px-2 py-0.5 font-medium text-teal-700 capitalize">{s.status}</span></td>
                  <td className="px-4 py-3">
                    {s.status !== 'completed' && s.status !== 'cancelled' && (
                      <button onClick={() => handleComplete(s)} className="inline-flex items-center gap-1 rounded bg-teal-600 px-2.5 py-1 font-medium text-white hover:bg-teal-700 cursor-pointer">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {reschedules.length > 0 && (
        <div className="sb-card p-5 space-y-2">
          <h2 className="text-sm font-semibold text-slate-900">Rescheduling Requests ({reschedules.length})</h2>
          {reschedules.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs">
              <div><span className="font-semibold">{r.session?.title}</span> &bull; Proposed: {new Date(r.proposedStartAt).toISOString()} ({r.status})</div>
              {r.status === 'pending' && (
                <div className="flex gap-2">
                  <button onClick={async () => { await scholarbApi.reviewReschedule(r.id, true); load(); }} className="rounded bg-emerald-600 px-2.5 py-1 text-white cursor-pointer">Approve</button>
                  <button onClick={async () => { await scholarbApi.reviewReschedule(r.id, false); load(); }} className="rounded border border-slate-200 px-2.5 py-1 cursor-pointer">Reject</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
