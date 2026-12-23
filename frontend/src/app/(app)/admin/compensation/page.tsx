'use client';

import * as React from 'react';
import { Wallet, RefreshCw } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { formatMinorMoney } from '@/lib/timezone-client';
import { useToast } from '@/providers/ToastProvider';

export default function AdminCompensationPage() {
  const { showToast } = useToast();
  const [rates, setRates] = React.useState<any[]>([]);
  const [earnings, setEarnings] = React.useState<any>({ items: [], totalsByCurrency: {} });
  const [payroll, setPayroll] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [r, e, p] = await Promise.all([
        scholarbApi.listRates(),
        scholarbApi.listEarnings(),
        scholarbApi.listPayroll(),
      ]);
      setRates(r || []);
      setEarnings(e || { items: [], totalsByCurrency: {} });
      setPayroll(p || []);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  React.useEffect(() => { load(); }, [load]);

  const handleAdvance = async (id: string, status: 'under_review' | 'approved' | 'paid') => {
    try {
      await scholarbApi.advancePayroll(id, { status, paymentRef: status === 'paid' ? `MANUAL-${Date.now()}` : undefined });
      showToast(`Payroll marked ${status}`, 'success');
      load();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <Wallet className="h-5 w-5 text-teal-600" /> Tutor Compensation &amp; Payroll
          </h1>
          <p className="text-xs text-slate-500">Effective-dated rates, immutable earning snapshots, and payroll approval workflows (BR-11).</p>
        </div>
        <button onClick={load} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs cursor-pointer">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {Object.entries(earnings.totalsByCurrency || {}).map(([cur, total]: any) => (
          <div key={cur} className="sb-card p-4">
            <div className="text-xs text-slate-500">Total Tutor Earnings ({cur})</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{formatMinorMoney(total, cur)}</div>
          </div>
        ))}
        <div className="sb-card p-4">
          <div className="text-xs text-slate-500">Configured Rates</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{rates.length}</div>
        </div>
      </div>

      <div className="sb-card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-900">Payroll Runs ({payroll.length})</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Run #</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Loading payroll...</td></tr>
              ) : payroll.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No payroll runs yet.</td></tr>
              ) : payroll.map((pr) => (
                <tr key={pr.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-semibold">{pr.runNumber}</td>
                  <td className="px-4 py-3">{String(pr.periodStart).slice(0, 10)} → {String(pr.periodEnd).slice(0, 10)}</td>
                  <td className="px-4 py-3 font-semibold">{formatMinorMoney(pr.totalMinor, pr.currency)}</td>
                  <td className="px-4 py-3">{pr._count?.items ?? 0}</td>
                  <td className="px-4 py-3 capitalize">{pr.status}</td>
                  <td className="px-4 py-3 flex gap-2">
                    {pr.status === 'draft' && <button onClick={() => handleAdvance(pr.id, 'approved')} className="rounded bg-teal-600 px-2.5 py-1 text-white cursor-pointer">Approve</button>}
                    {pr.status === 'approved' && <button onClick={() => handleAdvance(pr.id, 'paid')} className="rounded bg-emerald-600 px-2.5 py-1 text-white cursor-pointer">Mark Paid</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="sb-card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-900">Recent Session Earnings (Immutable Rate Snapshots)</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Tutor</th>
                <th className="px-4 py-3">Session</th>
                <th className="px-4 py-3">Minutes</th>
                <th className="px-4 py-3">Earned</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(earnings.items || []).slice(0, 25).map((e: any) => (
                <tr key={e.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold">{e.teacher?.user?.firstName} {e.teacher?.user?.lastName}</td>
                  <td className="px-4 py-3">{e.session?.title}</td>
                  <td className="px-4 py-3">{e.billableMinutes} min</td>
                  <td className="px-4 py-3 font-semibold text-teal-700">{formatMinorMoney(e.amountMinor, e.currency)}</td>
                  <td className="px-4 py-3 capitalize">{e.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
