'use client';

import * as React from 'react';
import { PackageCheck, RotateCcw } from 'lucide-react';
import { walletEcoApi, formatInrMinor } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

export default function StudentOrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = React.useState<any[]>([]);
  const [reason, setReason] = React.useState('');
  const [refundOrderId, setRefundOrderId] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      setOrders(await walletEcoApi.listMyOrders());
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }, [showToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
          <PackageCheck className="h-5 w-5 text-[#ff006e]" /> My Orders &amp; Receipts
        </h1>
        <p className="text-xs text-slate-500">Full purchase history with exact sponsor funding-source consumption breakdown.</p>
      </div>

      <div className="space-y-3">
        {orders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">No orders yet.</div>
        ) : orders.map((o) => (
          <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-xs font-bold text-[#323f44]">{o.orderNumber}</span>
                <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#323f44]">
                  {o.paymentMethod === 'DIRECT_PAYMENT' ? 'SELF-PAY' : 'WALLET'}
                </span>
                <span className="ml-2 text-[11px] text-slate-400">{new Date(o.createdAt).toLocaleString()}</span>
                {o.notes && <div className="text-[11px] text-slate-500 mt-0.5">{o.notes}</div>}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#323f44]">{formatInrMinor(o.totalMinor, o.currency)}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  o.status === 'PENDING_PAYMENT'
                    ? 'bg-amber-50 border border-amber-200 text-amber-800'
                    : o.status === 'RESERVED'
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-emerald-50 text-emerald-700'
                }`}>
                  {o.status === 'PENDING_PAYMENT' ? 'AWAITING VERIFICATION' : o.status}
                </span>
                {(o.status === 'COMPLETED' || o.status === 'FULFILLED') && (
                  <button onClick={() => setRefundOrderId(o.id)} className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1 text-[11px] text-slate-600 hover:border-[#ff006e]">
                    <RotateCcw className="h-3 w-3" /> Request Refund
                  </button>
                )}
              </div>
            </div>
            {(o.items || []).map((i: any) => (
              <div key={i.id} className="rounded-xl bg-slate-50 p-3 text-xs space-y-1">
                <div className="flex justify-between font-semibold text-[#323f44]">
                  <span>{i.quantity}× {i.productName} ({i.productType})</span>
                  <span>{formatInrMinor(i.totalPriceMinor, o.currency)}</span>
                </div>
                {(i.consumptions || []).map((c: any) => (
                  <div key={c.id} className="text-[11px] text-slate-500">
                    Funded by: <strong>{c.fundingLot?.program?.name || 'Sponsor Grant'}</strong> — {formatInrMinor(c.amountMinor, c.currency)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>

      {refundOrderId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 shadow-xl">
            <h3 className="text-base font-bold text-[#323f44]">Request Order Refund</h3>
            <textarea rows={3} placeholder="Reason for refund request..." value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setRefundOrderId(null)} className="rounded-full border px-4 py-2 text-xs">Cancel</button>
              <button onClick={async () => {
                try {
                  await walletEcoApi.requestRefund(refundOrderId, { reason });
                  showToast('Refund request submitted for finance approval.', 'success');
                  setReason('');
                  setRefundOrderId(null);
                  load();
                } catch (e: any) {
                  showToast(e.message, 'error');
                }
              }} className="rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white">Submit Request</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
