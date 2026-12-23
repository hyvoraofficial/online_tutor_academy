'use client';

import * as React from 'react';
import { Wallet, ShieldCheck, RefreshCw, Download, Lock, Unlock, BookOpen, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { walletEcoApi, formatInrMinor, rupeesToPaise } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

export default function AdminWalletsPage() {
  const { showToast } = useToast();
  const [tab, setTab] = React.useState<'wallets' | 'ledger' | 'reconciliation' | 'approvals'>('wallets');
  const [dash, setDash] = React.useState<any>(null);
  const [wallets, setWallets] = React.useState<any[]>([]);
  const [journals, setJournals] = React.useState<any[]>([]);
  const [reconcils, setReconcils] = React.useState<any[]>([]);
  const [approvals, setApprovals] = React.useState<any[]>([]);
  const [search, setSearch] = React.useState('');
  const [selectedWallet, setSelectedWallet] = React.useState<any>(null);
  const [walletTxs, setWalletTxs] = React.useState<any[]>([]);
  const [adjForm, setAdjForm] = React.useState({ amountRupees: '', notes: '' });
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const [d, w, j, r, a] = await Promise.all([
        walletEcoApi.getWalletDashboard(),
        walletEcoApi.listWallets(search),
        walletEcoApi.listLedgerTransactions(80),
        walletEcoApi.listReconciliations(),
        walletEcoApi.listApprovals(),
      ]);
      setDash(d);
      setWallets(w || []);
      setJournals(j || []);
      setReconcils(r || []);
      setApprovals(a || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }, [search, showToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (walletId: string) => {
    try {
      const [detail, txs] = await Promise.all([
        walletEcoApi.getWalletDetail(walletId),
        walletEcoApi.getWalletTransactions(walletId),
      ]);
      setSelectedWallet(detail);
      setWalletTxs(txs || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleDownloadCsv = async (walletId: string) => {
    try {
      const res = await walletEcoApi.downloadStatementCsv(walletId);
      if (!res.ok) throw new Error('Failed to export statement CSV.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wallet-statement-${walletId.slice(0, 8)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const runAction = async (fn: () => Promise<any>, okMsg: string) => {
    setBusy(true);
    try {
      const res = await fn();
      showToast(okMsg, 'success');
      await load();
      return res;
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
            <Wallet className="h-5 w-5 text-[#ff006e]" /> ScholarB Closed-Loop Wallet &amp; Ledger Center
          </h1>
          <p className="text-xs text-slate-500">
            Authoritative double-entry operational ledger in INR paise. Educational credits only — zero cash-out or arbitrary balance editing.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            disabled={busy}
            onClick={() => runAction(() => walletEcoApi.backfillWallets(), 'Idempotent student wallet backfill complete.')}
            className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#323f44] hover:border-[#ff006e]"
          >
            Backfill Wallets
          </button>
          <button
            disabled={busy}
            onClick={() => runAction(() => walletEcoApi.expireDueLots(), 'Processed expired funding lots & holds.')}
            className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#323f44] hover:border-[#ff006e]"
          >
            Expire Due Lots
          </button>
          <button
            disabled={busy}
            onClick={() => runAction(() => walletEcoApi.runReconciliation(), 'Reconciliation completed.')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e50063]"
          >
            <ShieldCheck className="h-3.5 w-3.5" /> Run Reconciliation
          </button>
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#323f44]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Live DB KPIs */}
      {dash && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Student Wallets', value: `${dash.activeWallets} / ${dash.totalWallets}`, sub: `${dash.frozenWallets} frozen` },
            { label: 'Total Available Credits', value: formatInrMinor(dash.totalAvailableMinor), sub: `Reserved: ${formatInrMinor(dash.totalReservedMinor)}` },
            { label: 'Verified Sponsor Funding', value: formatInrMinor(dash.totalVerifiedFundingMinor), sub: `Unallocated: ${formatInrMinor(dash.totalUnallocatedFundingMinor)}` },
            { label: 'Reconciliation Status', value: dash.reconciliationStatus, sub: `Utilized: ${formatInrMinor(dash.totalUtilizedMinor)}`, ok: dash.reconciliationStatus === 'BALANCED' },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-medium text-slate-500">{k.label}</div>
              <div className={`mt-1 text-lg font-bold ${k.ok === false && k.label === 'Reconciliation Status' ? 'text-red-600' : k.ok ? 'text-emerald-600' : 'text-[#323f44]'}`}>
                {k.value}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">{k.sub}</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 border-b border-slate-200 overflow-x-auto">
        {(['wallets', 'ledger', 'reconciliation', 'approvals'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-xs font-semibold capitalize border-b-2 transition ${
              tab === t ? 'border-[#ff006e] text-[#ff006e]' : 'border-transparent text-slate-500 hover:text-[#323f44]'
            }`}
          >
            {t === 'wallets' ? `Student Wallets (${wallets.length})` : t === 'ledger' ? `Operational Ledger (${journals.length})` : t === 'reconciliation' ? `Reconciliation (${reconcils.length})` : `Approvals (${approvals.length})`}
          </button>
        ))}
      </div>

      {tab === 'wallets' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              placeholder="Search student name, email, or admission number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full max-w-md rounded-full border border-slate-200 bg-white px-4 py-2 text-xs"
            />
          </div>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Admission #</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Reserved</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {wallets.slice(0, 100).map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-[#323f44]">
                      {w.student?.user ? `${w.student.user.firstName} ${w.student.user.lastName}` : w.studentId}
                      <div className="text-[11px] font-normal text-slate-400">{w.student?.user?.email}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{w.student?.admissionNumber}</td>
                    <td className="px-4 py-3 font-bold text-[#323f44]">{formatInrMinor(w.availableBalanceMinor, w.currency)}</td>
                    <td className="px-4 py-3 text-amber-600">{formatInrMinor(w.reservedBalanceMinor, w.currency)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${w.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                        {w.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button onClick={() => openDetail(w.id)} className="rounded-full border border-slate-200 px-3 py-1 text-[11px] font-semibold text-[#323f44] hover:border-[#ff006e]">
                        Inspect
                      </button>
                      <button onClick={() => handleDownloadCsv(w.id)} className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 hover:border-[#ff006e]" title="CSV Statement">
                        <Download className="inline h-3 w-3" />
                      </button>
                      {w.status === 'ACTIVE' ? (
                        <button
                          onClick={() => runAction(() => walletEcoApi.freezeWallet(w.id, 'Admin review'), 'Wallet frozen.')}
                          className="rounded-full border border-red-200 px-2.5 py-1 text-[11px] text-red-600"
                          title="Freeze"
                        >
                          <Lock className="inline h-3 w-3" />
                        </button>
                      ) : (
                        <button
                          onClick={() => runAction(() => walletEcoApi.unfreezeWallet(w.id), 'Wallet unfrozen.')}
                          className="rounded-full border border-emerald-200 px-2.5 py-1 text-[11px] text-emerald-600"
                          title="Unfreeze"
                        >
                          <Unlock className="inline h-3 w-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'ledger' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center gap-2 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-600 border-b border-slate-200">
            <BookOpen className="h-3.5 w-3.5 text-[#ff006e]" /> Immutable PostgreSQL double-entry journals — UPDATE/DELETE blocked by database trigger.
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Journal #</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Debit</th>
                <th className="px-4 py-3">Credit</th>
                <th className="px-4 py-3">Posted At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {journals.map((j) => (
                <tr key={j.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#323f44]">
                    {j.journalNumber}
                    {j.isSimulated && <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] text-amber-800">DEMO</span>}
                  </td>
                  <td className="px-4 py-3 text-[11px] text-slate-600">{j.transactionType}</td>
                  <td className="px-4 py-3 text-slate-600 max-w-xs truncate">{j.description}</td>
                  <td className="px-4 py-3 font-semibold text-[#323f44]">{formatInrMinor(j.totalDebitMinor, j.currency)}</td>
                  <td className="px-4 py-3 font-semibold text-[#323f44]">{formatInrMinor(j.totalCreditMinor, j.currency)}</td>
                  <td className="px-4 py-3 text-[11px] text-slate-400">{new Date(j.postedAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reconciliation' && (
        <div className="space-y-3">
          {reconcils.map((r) => (
            <div key={r.id} className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {r.status === 'BALANCED' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                )}
                <div>
                  <div className="text-sm font-bold text-[#323f44]">
                    {r.status} · Checked {r.checkedRecords} records
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Discrepancies: {r.discrepancyCount} · {new Date(r.executedAt).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'approvals' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {approvals.length === 0 ? (
                <tr><td colSpan={5} className="p-6 text-center text-slate-400">No pending financial approvals.</td></tr>
              ) : approvals.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3 font-semibold text-[#323f44]">{a.actionType}</td>
                  <td className="px-4 py-3">{a.amountMinor ? formatInrMinor(a.amountMinor, a.currency) : '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{a.notes}</td>
                  <td className="px-4 py-3">{a.status}</td>
                  <td className="px-4 py-3 text-right">
                    {a.status === 'PENDING' && (
                      <button
                        onClick={() => runAction(() => walletEcoApi.rejectApproval(a.id, 'Rejected during admin review'), 'Approval rejected.')}
                        className="rounded-full border border-red-200 px-3 py-1 text-[11px] text-red-600"
                      >
                        Reject
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedWallet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#323f44]">Wallet Detail &amp; Funding Lots</h3>
                <p className="text-xs text-slate-500">
                  Available: <strong>{formatInrMinor(selectedWallet.availableBalanceMinor)}</strong> · Reserved: <strong>{formatInrMinor(selectedWallet.reservedBalanceMinor)}</strong>
                </p>
              </div>
              <button onClick={() => setSelectedWallet(null)} className="text-xs font-semibold text-slate-500 hover:text-[#323f44]">Close</button>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#323f44]">Active Funding Lots</div>
              {(selectedWallet.fundingLots || []).map((l: any) => (
                <div key={l.id} className="rounded-xl border border-slate-200 p-3 text-xs flex justify-between">
                  <div>
                    <div className="font-semibold text-[#323f44]">{l.program?.name || l.programId}</div>
                    <div className="text-[11px] text-slate-400">Status: {l.status} · Expiry: {l.expiresAt ? new Date(l.expiresAt).toLocaleDateString() : 'No expiry'}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold">{formatInrMinor(l.remainingAmountMinor)}</div>
                    <div className="text-[10px] text-slate-400">of {formatInrMinor(l.originalAmountMinor)}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-slate-50 p-3 space-y-2">
              <div className="text-xs font-bold text-[#323f44]">Request Audited Adjustment (Maker-Checker)</div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="number"
                  placeholder="Amount (INR)"
                  value={adjForm.amountRupees}
                  onChange={(e) => setAdjForm({ ...adjForm, amountRupees: e.target.value })}
                  className="w-32 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  placeholder="Justification note..."
                  value={adjForm.notes}
                  onChange={(e) => setAdjForm({ ...adjForm, notes: e.target.value })}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  onClick={async () => {
                    await runAction(
                      () => walletEcoApi.requestWalletAdjustment(selectedWallet.id, { amountMinor: rupeesToPaise(adjForm.amountRupees), notes: adjForm.notes }),
                      'Adjustment request submitted for checker approval.',
                    );
                    setAdjForm({ amountRupees: '', notes: '' });
                  }}
                  className="rounded-full bg-[#ff006e] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Submit Request
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[#323f44]">Recent Ledger Entries ({walletTxs.length})</div>
              {walletTxs.slice(0, 12).map((t: any) => (
                <div key={t.id} className="flex justify-between border-b border-slate-100 py-1.5 text-[11px]">
                  <span className="text-slate-600">{t.journalNumber} · {t.description}</span>
                  <span className={`font-bold ${t.direction === 'CREDIT' ? 'text-emerald-600' : 'text-red-600'}`}>
                    {t.direction === 'CREDIT' ? '+' : '-'}{formatInrMinor(t.amountMinor)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
