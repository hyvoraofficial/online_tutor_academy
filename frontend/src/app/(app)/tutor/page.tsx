'use client';

import * as React from 'react';
import Link from 'next/link';
import { CalendarDays, CalendarCheck, Wallet, TrendingUp, CheckCircle2 } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { detectBrowserTimezone, formatMinorMoney } from '@/lib/timezone-client';
import { useToast } from '@/providers/ToastProvider';
import { broadcastLiveUpdate, useLiveRefresh } from '@/hooks/useLiveRefresh';

export default function TutorDashboardPage() {
  const { showToast } = useToast();
  const [tz, setTz] = React.useState('UTC');
  const [sessions, setSessions] = React.useState<any[]>([]);
  const [demos, setDemos] = React.useState<any[]>([]);
  const [earnings, setEarnings] = React.useState<any>({ items: [], totalsByCurrency: {} });

  React.useEffect(() => { setTz(detectBrowserTimezone()); }, []);

  const load = React.useCallback(() => {
    Promise.all([scholarbApi.getCalendar(tz), scholarbApi.listDemos(tz), scholarbApi.listEarnings()])
      .then(([s, d, e]) => { setSessions(s || []); setDemos(d || []); setEarnings(e || { items: [], totalsByCurrency: {} }); })
      .catch((err) => showToast(err.message, 'error'));
  }, [tz, showToast]);

  React.useEffect(() => { load(); }, [load]);
  useLiveRefresh(load, { intervalMs: 6000, topics: ['sessions', 'classes', 'earnings', 'all'] });

  const upcoming = sessions.filter((s) => s.status !== 'completed' && s.status !== 'cancelled');
  const completedCount = sessions.filter((s) => s.status === 'completed').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Tutor Workspace</h1>
        <p className="text-xs text-slate-500">All session times shown in your local timezone ({tz}).</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sb-card p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500"><CalendarDays className="h-4 w-4 text-teal-600" /> Upcoming Classes</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{upcoming.length}</div>
        </div>
        <div className="sb-card p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Completed</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{completedCount}</div>
        </div>
        <div className="sb-card p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500"><CalendarCheck className="h-4 w-4 text-teal-600" /> Demo Sessions</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{demos.length}</div>
        </div>
        <div className="sb-card p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500"><Wallet className="h-4 w-4 text-teal-600" /> My Earnings</div>
          <div className="mt-1 text-lg font-bold text-slate-900">
            {Object.entries(earnings.totalsByCurrency || {}).length === 0
              ? '—'
              : Object.entries(earnings.totalsByCurrency).map(([c, v]: any) => formatMinorMoney(v, c)).join(' • ')}
          </div>
        </div>
      </div>

      <div className="sb-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <span className="text-sm font-semibold text-slate-900">My Upcoming Sessions</span>
          <Link href="/tutor/calendar" className="text-xs font-semibold text-teal-700 hover:text-teal-800">Full Calendar &rarr;</Link>
        </div>
        <div className="divide-y divide-slate-100">
          {upcoming.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-slate-400">No upcoming tutoring sessions.</div>
          ) : upcoming.slice(0, 8).map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
              <div>
                <div className="font-semibold text-slate-900">{s.title}</div>
                <div className="text-slate-500">{s.subject?.name} &bull; {s.displayStart?.formatted}</div>
              </div>
              <button
                onClick={async () => {
                  try {
                    await scholarbApi.completeSession(s.id, { actualDurationMinutes: s.scheduledDurationMinutes || 60 });
                    broadcastLiveUpdate('sessions');
                    broadcastLiveUpdate('packages');
                    broadcastLiveUpdate('earnings');
                    showToast('Session completed & earnings recorded', 'success');
                    load();
                  } catch (e: any) { showToast(e.message, 'error'); }
                }}
                className="rounded-lg bg-teal-600 px-3 py-1.5 font-semibold text-white hover:bg-teal-700 cursor-pointer"
              >
                Complete Session
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Update Availability', href: '/tutor/availability', icon: CalendarDays },
          { label: 'View Student Progress', href: '/tutor/progress', icon: TrendingUp },
          { label: 'View My Earnings', href: '/tutor/earnings', icon: Wallet },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <Link key={q.href} href={q.href} className="sb-card flex items-center gap-3 p-4 hover:border-teal-500 transition-colors">
              <Icon className="h-5 w-5 text-teal-600" />
              <span className="text-sm font-semibold text-slate-900">{q.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
