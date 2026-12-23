'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { CalendarDays, Wallet, TrendingUp, MessageSquare, Clock } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { detectBrowserTimezone, formatMinorMoney } from '@/lib/timezone-client';

export default function TutorTabPage() {
  const { tab } = useParams<{ tab: string }>();
  const [data, setData] = React.useState<any>(null);
  const [tz, setTz] = React.useState('UTC');

  React.useEffect(() => { setTz(detectBrowserTimezone()); }, []);

  React.useEffect(() => {
    if (tab === 'calendar') scholarbApi.getCalendar(tz).then(setData).catch(() => {});
    else if (tab === 'demos') scholarbApi.listDemos(tz).then(setData).catch(() => {});
    else if (tab === 'earnings') scholarbApi.listEarnings().then(setData).catch(() => {});
    else if (tab === 'progress') scholarbApi.listLearningPlans().then(setData).catch(() => {});
    else if (tab === 'communication') scholarbApi.listConversations().then(setData).catch(() => {});
    else setData([]);
  }, [tab, tz]);

  if (tab === 'earnings') {
    const items = data?.items || [];
    return (
      <div className="space-y-4">
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900"><Wallet className="h-5 w-5 text-teal-600" /> My Earnings</h1>
        <p className="text-xs text-slate-500">Only your own session earnings are visible here (rate snapshot preserved).</p>
        <div className="sb-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase"><tr><th className="px-4 py-3">Session</th><th className="px-4 py-3">Minutes</th><th className="px-4 py-3">Earned</th><th className="px-4 py-3">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((e: any) => (
                <tr key={e.id}><td className="px-4 py-3 font-medium">{e.session?.title}</td><td className="px-4 py-3">{e.billableMinutes} min</td><td className="px-4 py-3 font-semibold text-teal-700">{formatMinorMoney(e.amountMinor, e.currency)}</td><td className="px-4 py-3 capitalize">{e.status}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const list = Array.isArray(data) ? data : [];
  const Icon = tab === 'demos' ? Clock : tab === 'progress' ? TrendingUp : tab === 'communication' ? MessageSquare : CalendarDays;

  return (
    <div className="space-y-4">
      <h1 className="flex items-center gap-2 text-xl font-bold capitalize text-slate-900"><Icon className="h-5 w-5 text-teal-600" /> {tab?.replace(/-/g, ' ')}</h1>
      <div className="sb-card p-5 space-y-2">
        {list.length === 0 ? (
          <p className="text-xs text-slate-400">No records found yet for {tab}.</p>
        ) : list.map((item: any) => (
          <div key={item.id} className="rounded-lg border border-slate-200 px-3 py-2.5 text-xs flex flex-wrap justify-between gap-2">
            <span className="font-semibold text-slate-900">{item.title || item.studentName || item.subject || item.id}</span>
            <span className="text-slate-500">{item.displayStart?.formatted || item.displayTime?.formatted || item.status || ''}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
