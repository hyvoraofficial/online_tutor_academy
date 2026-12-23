'use client';

import * as React from 'react';
import Link from 'next/link';
import { Wallet, ShoppingBag, ShieldCheck, Clock, RefreshCw } from 'lucide-react';
import { walletEcoApi, formatInrMinor } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

export default function StudentWalletPage() {
  const { showToast } = useToast();
  const [wallet, setWallet] = React.useState<any>(null);
  const [txs, setTxs] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [w, t] = await Promise.all([
        walletEcoApi.getMyWallet(),
        walletEcoApi.getMyWalletTransactions(100),
      ]);
      setWallet(w);
      setTxs(t || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const totalEntitlement = wallet
    ? (BigInt(wallet.availableBalanceMinor || 0) + BigInt(wallet.reservedBalanceMinor || 0)).toString()
    : '0';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
            <Wallet className="h-5 w-5 text-[#ff006e]" /> My ScholarB Educational Wallet
          </h1>
          <p className="text-xs text-slate-500">Closed-loop sponsored educational credits for ScholarB courses, books &amp; training kits.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#323f44]">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <Link href="/student/marketplace" className="inline-flex items-center gap-1.5 rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e50063]">
            <ShoppingBag className="h-3.5 w-3.5" /> Browse Marketplace
          </Link>
        </div>
      </div>

      {/* Closed-loop notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#ffc2dc] bg-[#fff0f6] p-3.5 text-xs text-[#323f44]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#ff006e] mt-0.5" />
        <span>
          Your wallet holds <strong>closed-loop educational purchasing credits</strong> backed by verified ScholarB funding. Cash withdrawals, peer-to-peer transfers, external merchant payments, and personal wallet top-ups are disabled by policy.
        </span>
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-400">Loading your wallet...</div>
      ) : wallet ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-[#323f44] p-5 text-white">
              <div className="text-[11px] uppercase tracking-wider text-slate-300">Total Entitlement</div>
              <div className="mt-1.5 text-2xl font-bold">{formatInrMinor(totalEntitlement, wallet.currency)}</div>
              <div className="mt-1 text-[11px] text-slate-300">Status: {wallet.status}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-[11px] font-medium text-slate-500">Available to Spend</div>
              <div className="mt-1.5 text-2xl font-bold text-[#ff006e]">{formatInrMinor(wallet.availableBalanceMinor, wallet.currency)}</div>
              <div className="mt-1 text-[11px] text-slate-400">Across {(wallet.fundingLots || []).filter((l: any) => l.status === 'ACTIVE').length} active funding lot(s)</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-[11px] font-medium text-slate-500">Reserved (Pending Orders)</div>
              <div className="mt-1.5 text-2xl font-bold text-amber-600">{formatInrMinor(wallet.reservedBalanceMinor, wallet.currency)}</div>
              <div className="mt-1 text-[11px] text-slate-400">Held until physical fulfillment</div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#323f44]">Funding Sources &amp; Spending Restrictions</h2>
            {(wallet.fundingLots || []).length === 0 ? (
              <p className="text-xs text-slate-400">No sponsor funding lots allocated yet.</p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {wallet.fundingLots.map((lot: any) => {
                  const cats = lot.program?.spendingPolicy?.allowedCategories || [];
                  return (
                    <div key={lot.id} className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <div className="text-xs font-bold text-[#323f44]">{lot.program?.name || 'Sponsored Grant'}</div>
                          <div className="text-[11px] text-slate-500">{lot.sponsor?.name || lot.program?.sponsor?.name || 'Verified Sponsor'}</div>
                        </div>
                        <span className="rounded-full bg-[#fff0f6] px-2.5 py-0.5 text-[10px] font-bold text-[#ff006e]">{lot.status}</span>
                      </div>
                      <div className="flex items-baseline justify-between pt-1">
                        <span className="text-lg font-bold text-[#323f44]">{formatInrMinor(lot.remainingAmountMinor, lot.currency)}</span>
                        <span className="text-[11px] text-slate-400">of {formatInrMinor(lot.originalAmountMinor, lot.currency)}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 pt-1">
                        <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> Expires: {lot.expiresAt ? new Date(lot.expiresAt).toLocaleDateString() : 'No expiry'}</span>
                        <span>• Scope: {Array.isArray(cats) && cats.length > 0 ? cats.join(', ') : 'All approved courses & products'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 text-sm font-bold text-[#323f44]">
              Transaction History ({txs.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Journal #</th><th className="px-4 py-3">Description</th><th className="px-4 py-3 text-right">Amount</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {txs.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-3 text-[11px] text-slate-500">{new Date(t.postedAt).toLocaleString()}</td>
                      <td className="px-4 py-3 font-mono text-[11px]">{t.journalNumber}</td>
                      <td className="px-4 py-3 text-slate-700">{t.description}</td>
                      <td className={`px-4 py-3 text-right font-bold ${t.direction === 'CREDIT' ? 'text-emerald-600' : 'text-red-600'}`}>
                        {t.direction === 'CREDIT' ? '+' : '-'}{formatInrMinor(t.amountMinor, t.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
