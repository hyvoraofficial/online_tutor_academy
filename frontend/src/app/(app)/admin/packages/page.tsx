'use client';

import * as React from 'react';
import { Package } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { formatMinorMoney, formatMinutesToHours } from '@/lib/timezone-client';
import { useToast } from '@/providers/ToastProvider';

export default function AdminPackagesPage() {
  const { showToast } = useToast();
  const [packages, setPackages] = React.useState<any[]>([]);
  const [studentPackages, setStudentPackages] = React.useState<any[]>([]);
  const [invoices, setInvoices] = React.useState<any>({ items: [], totalsByCurrency: {}, collectedByCurrency: {} });
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    Promise.all([scholarbApi.listPackages(), scholarbApi.listStudentPackages(), scholarbApi.listInvoices()])
      .then(([p, sp, inv]) => {
        setPackages(p || []);
        setStudentPackages(sp || []);
        setInvoices(inv || { items: [], totalsByCurrency: {}, collectedByCurrency: {} });
      })
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <Package className="h-5 w-5 text-teal-600" /> Hourly Tutoring Packages &amp; Credit Ledger
        </h1>
        <p className="text-xs text-slate-500">Integer-minute tutoring balances, auditable ledger, and multi-currency package billing (BR-09, BR-10).</p>
      </div>

      {/* Multi-currency summary (never summed across currencies) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(invoices.totalsByCurrency || {}).map(([cur, total]: any) => (
          <div key={cur} className="sb-card p-4">
            <div className="text-xs font-medium text-slate-500">Invoiced ({cur})</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{formatMinorMoney(total, cur)}</div>
            <div className="mt-1 text-xs text-emerald-700">
              Collected: {formatMinorMoney(invoices.collectedByCurrency?.[cur] || 0, cur)}
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {loading ? (
          <div className="sb-card p-6 text-xs text-slate-400">Loading packages...</div>
        ) : packages.length === 0 ? (
          <div className="sb-card p-6 text-xs text-slate-400">No tutoring packages configured yet.</div>
        ) : packages.map((p) => (
          <div key={p.id} className="sb-card p-5">
            <span className="rounded bg-teal-50 px-2 py-0.5 text-[10px] font-bold uppercase text-teal-700">{p.packageType}</span>
            <h3 className="mt-2 text-sm font-bold text-slate-900">{p.name}</h3>
            <p className="mt-1 text-xs text-slate-500">{formatMinutesToHours(p.includedMinutes)} ({p.includedMinutes} min) &bull; Valid {p.validityDays}d</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(p.prices || []).map((pr: any) => (
                <span key={pr.id} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800">
                  {formatMinorMoney(pr.amountMinor, pr.currency)}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="sb-card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-900">Student Package Balances ({studentPackages.length})</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Package</th>
                <th className="px-4 py-3">Remaining</th>
                <th className="px-4 py-3">Consumed</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {studentPackages.map((sp) => (
                <tr key={sp.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{sp.student?.user?.firstName} {sp.student?.user?.lastName}</td>
                  <td className="px-4 py-3">{sp.package?.name}</td>
                  <td className="px-4 py-3 font-semibold text-teal-700">{formatMinutesToHours(sp.remainingMinutes)} ({sp.remainingMinutes} min)</td>
                  <td className="px-4 py-3">{formatMinutesToHours(sp.consumedMinutes)}</td>
                  <td className="px-4 py-3 capitalize">{sp.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
