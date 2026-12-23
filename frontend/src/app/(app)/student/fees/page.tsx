'use client';

import * as React from 'react';
import Link from 'next/link';
import { Receipt, Package, Wallet } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { formatMinorMoney, formatMinutesToHours } from '@/lib/timezone-client';
import { useToast } from '@/providers/ToastProvider';

export default function StudentFeesAndPackagesPage() {
  const { showToast } = useToast();
  const [packages, setPackages] = React.useState<any[]>([]);
  const [invoices, setInvoices] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    Promise.all([
      scholarbApi.listStudentPackages().catch(() => []),
      scholarbApi.listInvoices().catch(() => ({ items: [] })),
    ])
      .then(([sp, inv]: any) => {
        setPackages(Array.isArray(sp) ? sp : sp?.items || []);
        setInvoices(Array.isArray(inv) ? inv : inv?.items || []);
      })
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
            <Receipt className="h-5 w-5 text-[#ff006e]" /> Fees, Invoices &amp; Tutoring Packages
          </h1>
          <p className="text-xs text-slate-500">Unified view of tutoring hour balances, invoices, receipts, and payment history.</p>
        </div>
        <Link href="/student/wallet" className="inline-flex items-center gap-1.5 rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e50063]">
          <Wallet className="h-3.5 w-3.5" /> Open Educational Wallet
        </Link>
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-400">Loading packages &amp; invoices...</div>
      ) : (
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#323f44]">
              <Package className="h-4 w-4 text-[#ff006e]" /> Tutoring Packages ({packages.length})
            </h2>
            {packages.length === 0 ? (
              <p className="text-xs text-slate-400">No active hourly tutoring packages assigned.</p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {packages.map((sp) => (
                  <div key={sp.id} className="rounded-xl border border-slate-200 p-4 space-y-1 text-xs">
                    <div className="font-bold text-[#323f44]">{sp.package?.name || 'Tutoring Package'}</div>
                    <div className="text-slate-500">
                      Remaining: <strong className="text-[#ff006e]">{formatMinutesToHours(sp.creditAccount?.remainingMinutes || 0)}</strong> of {formatMinutesToHours(sp.creditAccount?.totalMinutes || 0)}
                    </div>
                    <div className="text-[11px] text-slate-400">Status: {sp.status}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 text-sm font-bold text-[#323f44]">
              Invoices &amp; Receipts ({invoices.length})
            </div>
            {invoices.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">No invoices issued yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                    <tr><th className="px-4 py-3">Invoice #</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Paid</th><th className="px-4 py-3">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="px-4 py-3 font-mono font-semibold text-[#323f44]">{inv.invoiceNumber || inv.id.slice(0, 8)}</td>
                        <td className="px-4 py-3 font-bold">{formatMinorMoney(inv.totalMinor ?? inv.totalAmount ?? 0, inv.currency || 'INR')}</td>
                        <td className="px-4 py-3 text-emerald-700">{formatMinorMoney(inv.paidMinor ?? inv.paidAmount ?? 0, inv.currency || 'INR')}</td>
                        <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold">{inv.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
