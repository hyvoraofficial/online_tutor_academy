'use client';

import * as React from 'react';
import { HandCoins, Plus, CheckCircle2, XCircle, BarChart3, Users } from 'lucide-react';
import { walletEcoApi, formatInrMinor, rupeesToPaise, newIdempotencyKey } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

export default function AdminSponsorsPage() {
  const { showToast } = useToast();
  const [tab, setTab] = React.useState<'programs' | 'sponsors' | 'receipts' | 'allocations'>('programs');
  const [sponsors, setSponsors] = React.useState<any[]>([]);
  const [programs, setPrograms] = React.useState<any[]>([]);
  const [receipts, setReceipts] = React.useState<any[]>([]);
  const [allocations, setAllocations] = React.useState<any[]>([]);
  const [utilReport, setUtilReport] = React.useState<any>(null);
  const [showSponsorForm, setShowSponsorForm] = React.useState(false);
  const [showProgramForm, setShowProgramForm] = React.useState(false);
  const [showReceiptForm, setShowReceiptForm] = React.useState(false);
  const [showAllocForm, setShowAllocForm] = React.useState(false);

  const [sponsorForm, setSponsorForm] = React.useState({ name: '', sponsorType: 'corporate', contactPerson: '', email: '' });
  const [progForm, setProgForm] = React.useState({ sponsorId: '', name: '', committedInr: '100000', allowedCategories: '' });
  const [receiptForm, setReceiptForm] = React.useState({ programId: '', amountInr: '', paymentMethod: 'NEFT', bankReference: '' });
  const [allocForm, setAllocForm] = React.useState({ programId: '', studentIdsCsv: '', amountInr: '10000' });

  const load = React.useCallback(async () => {
    try {
      const [s, p, r, a] = await Promise.all([
        walletEcoApi.listSponsors(),
        walletEcoApi.listPrograms(),
        walletEcoApi.listReceipts(),
        walletEcoApi.listAllocations(),
      ]);
      setSponsors(s || []);
      setPrograms(p || []);
      setReceipts(r || []);
      setAllocations(a || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }, [showToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const act = async (fn: () => Promise<any>, msg: string) => {
    try {
      await fn();
      showToast(msg, 'success');
      load();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
            <HandCoins className="h-5 w-5 text-[#ff006e]" /> Sponsors, Grants &amp; Fund Allocations
          </h1>
          <p className="text-xs text-slate-500">
            Strict separation between committed funds and verified receipts (maker-checker enforced). Zero allocations from unverified funds.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setShowSponsorForm(true)} className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#323f44]">
            + Sponsor
          </button>
          <button onClick={() => setShowProgramForm(true)} className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#323f44]">
            + Program
          </button>
          <button onClick={() => setShowReceiptForm(true)} className="rounded-full border border-[#323f44] bg-white px-3.5 py-2 text-xs font-semibold text-[#323f44]">
            + Fund Receipt
          </button>
          <button onClick={() => setShowAllocForm(true)} className="inline-flex items-center gap-1 rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e50063]">
            <Users className="h-3.5 w-3.5" /> Allocate Funds
          </button>
        </div>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        {(['programs', 'sponsors', 'receipts', 'allocations'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-xs font-semibold capitalize border-b-2 ${
              tab === t ? 'border-[#ff006e] text-[#ff006e]' : 'border-transparent text-slate-500'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'programs' && (
        <div className="grid gap-4 md:grid-cols-2">
          {programs.map((p) => {
            const unalloc = BigInt(p.receivedAmountMinor || 0) - BigInt(p.allocatedAmountMinor || 0);
            return (
              <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-[#fff0f6] px-2.5 py-0.5 text-[10px] font-bold text-[#ff006e]">{p.code}</span>
                    <h3 className="mt-1 text-sm font-bold text-[#323f44]">{p.name}</h3>
                    <p className="text-[11px] text-slate-500">{p.sponsor?.name}</p>
                  </div>
                  <button
                    onClick={async () => setUtilReport(await walletEcoApi.getProgramUtilization(p.id))}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1 text-[11px] font-semibold text-[#323f44] hover:border-[#ff006e]"
                  >
                    <BarChart3 className="h-3 w-3" /> Impact Report
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="rounded-xl bg-slate-50 p-2.5"><div className="text-[10px] text-slate-400">Committed</div><div className="font-bold">{formatInrMinor(p.committedAmountMinor)}</div></div>
                  <div className="rounded-xl bg-emerald-50 p-2.5"><div className="text-[10px] text-emerald-600">Verified</div><div className="font-bold text-emerald-700">{formatInrMinor(p.receivedAmountMinor)}</div></div>
                  <div className="rounded-xl bg-slate-50 p-2.5"><div className="text-[10px] text-slate-400">Allocated</div><div className="font-bold">{formatInrMinor(p.allocatedAmountMinor)}</div></div>
                  <div className="rounded-xl bg-[#fff0f6] p-2.5"><div className="text-[10px] text-[#ff006e]">Utilized</div><div className="font-bold text-[#ff006e]">{formatInrMinor(p.utilizedAmountMinor)}</div></div>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>Unallocated pool: <strong>{formatInrMinor(unalloc)}</strong></span>
                  <span>
                    Categories: {Array.isArray(p.spendingPolicy?.allowedCategories) && p.spendingPolicy.allowedCategories.length > 0
                      ? p.spendingPolicy.allowedCategories.join(', ')
                      : 'All approved'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'sponsors' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr><th className="px-4 py-3">Organization</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Programs</th><th className="px-4 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sponsors.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-semibold text-[#323f44]">{s.name}</td>
                  <td className="px-4 py-3 capitalize">{s.sponsorType}</td>
                  <td className="px-4 py-3 text-slate-600">{s.contactPerson} · {s.email}</td>
                  <td className="px-4 py-3">{s.programs?.length || 0}</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">{s.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'receipts' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr><th className="px-4 py-3">Receipt / Ref</th><th className="px-4 py-3">Program</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Checker Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {receipts.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono text-[11px]">{r.bankReference || r.receiptNumber}</td>
                  <td className="px-4 py-3">{r.program?.name || r.programId}</td>
                  <td className="px-4 py-3 font-bold">{formatInrMinor(r.amountMinor, r.currency)}</td>
                  <td className="px-4 py-3">{r.paymentMethod}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${r.status === 'VERIFIED' ? 'bg-emerald-50 text-emerald-700' : r.status === 'REJECTED' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5">
                    {r.status === 'PENDING_VERIFICATION' && (
                      <>
                        <button onClick={() => act(() => walletEcoApi.verifyReceipt(r.id), 'Receipt verified & credited to sponsor pool.')} className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white">
                          <CheckCircle2 className="h-3 w-3" /> Verify
                        </button>
                        <button onClick={() => act(() => walletEcoApi.rejectReceipt(r.id, 'Rejected by checker'), 'Receipt rejected.')} className="inline-flex items-center gap-1 rounded-full border border-red-200 px-3 py-1 text-[11px] text-red-600">
                          <XCircle className="h-3 w-3" /> Reject
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'allocations' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr><th className="px-4 py-3">Student</th><th className="px-4 py-3">Program</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Allocated At</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allocations.slice(0, 100).map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3 font-medium text-[#323f44]">
                    {a.student?.user ? `${a.student.user.firstName} ${a.student.user.lastName}` : a.studentId}
                  </td>
                  <td className="px-4 py-3">{a.program?.name || a.programId}</td>
                  <td className="px-4 py-3 font-bold">{formatInrMinor(a.amountMinor, a.currency)}</td>
                  <td className="px-4 py-3">{a.status}</td>
                  <td className="px-4 py-3 text-[11px] text-slate-400">{new Date(a.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {utilReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 shadow-xl">
            <h3 className="text-base font-bold text-[#323f44]">Sponsor Impact Report — {utilReport.program?.name}</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">Verified Received<div className="font-bold">{formatInrMinor(utilReport.receivedMinor)}</div></div>
              <div className="rounded-xl bg-slate-50 p-3">Allocated<div className="font-bold">{formatInrMinor(utilReport.allocatedMinor)}</div></div>
              <div className="rounded-xl bg-[#fff0f6] p-3">Utilized<div className="font-bold text-[#ff006e]">{formatInrMinor(utilReport.utilizedMinor)}</div></div>
              <div className="rounded-xl bg-slate-50 p-3">Students Funded<div className="font-bold">{utilReport.studentsFunded}</div></div>
            </div>
            <button onClick={() => setUtilReport(null)} className="w-full rounded-full bg-[#323f44] py-2 text-xs font-semibold text-white">Close</button>
          </div>
        </div>
      )}

      {showSponsorForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 shadow-xl">
            <h3 className="text-base font-bold text-[#323f44]">Register Sponsor Organization</h3>
            <input placeholder="Organization name" value={sponsorForm.name} onChange={(e) => setSponsorForm({ ...sponsorForm, name: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <select value={sponsorForm.sponsorType} onChange={(e) => setSponsorForm({ ...sponsorForm, sponsorType: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
              <option value="corporate">Corporate Sponsor</option>
              <option value="csr">CSR Organization</option>
              <option value="foundation">Foundation</option>
              <option value="ngo">NGO</option>
              <option value="donor">Individual Donor</option>
            </select>
            <input placeholder="Contact person" value={sponsorForm.contactPerson} onChange={(e) => setSponsorForm({ ...sponsorForm, contactPerson: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <input placeholder="Contact email" value={sponsorForm.email} onChange={(e) => setSponsorForm({ ...sponsorForm, email: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowSponsorForm(false)} className="rounded-full border px-4 py-2 text-xs">Cancel</button>
              <button onClick={async () => { await act(() => walletEcoApi.createSponsor(sponsorForm), 'Sponsor registered.'); setShowSponsorForm(false); }} className="rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white">Create</button>
            </div>
          </div>
        </div>
      )}

      {showProgramForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 shadow-xl">
            <h3 className="text-base font-bold text-[#323f44]">Create Sponsorship Program</h3>
            <select value={progForm.sponsorId} onChange={(e) => setProgForm({ ...progForm, sponsorId: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
              <option value="">Select Sponsor...</option>
              {sponsors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input placeholder="Program name" value={progForm.name} onChange={(e) => setProgForm({ ...progForm, name: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <input placeholder="Committed Amount (INR)" type="number" value={progForm.committedInr} onChange={(e) => setProgForm({ ...progForm, committedInr: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <input placeholder="Allowed Categories CSV (blank = all, e.g. CNC,3D_PRINTING)" value={progForm.allowedCategories} onChange={(e) => setProgForm({ ...progForm, allowedCategories: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowProgramForm(false)} className="rounded-full border px-4 py-2 text-xs">Cancel</button>
              <button onClick={async () => {
                await act(() => walletEcoApi.createProgram({
                  sponsorId: progForm.sponsorId,
                  name: progForm.name,
                  committedAmountMinor: rupeesToPaise(progForm.committedInr),
                  allowedCategories: progForm.allowedCategories.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
                }), 'Program created.');
                setShowProgramForm(false);
              }} className="rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white">Create</button>
            </div>
          </div>
        </div>
      )}

      {showReceiptForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 shadow-xl">
            <h3 className="text-base font-bold text-[#323f44]">Record Sponsor Fund Receipt</h3>
            <select value={receiptForm.programId} onChange={(e) => setReceiptForm({ ...receiptForm, programId: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
              <option value="">Select Program...</option>
              {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <input placeholder="Amount Received (INR)" type="number" value={receiptForm.amountInr} onChange={(e) => setReceiptForm({ ...receiptForm, amountInr: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <select value={receiptForm.paymentMethod} onChange={(e) => setReceiptForm({ ...receiptForm, paymentMethod: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
              <option value="NEFT">NEFT</option><option value="RTGS">RTGS</option><option value="IMPS">IMPS</option><option value="UPI">UPI</option><option value="CHEQUE">Cheque</option>
            </select>
            <input placeholder="Unique Bank Transaction Reference" value={receiptForm.bankReference} onChange={(e) => setReceiptForm({ ...receiptForm, bankReference: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <p className="text-[11px] text-amber-600">Note: Maker-checker rule requires a different authorized admin to verify this receipt.</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowReceiptForm(false)} className="rounded-full border px-4 py-2 text-xs">Cancel</button>
              <button onClick={async () => {
                await act(() => walletEcoApi.recordReceipt(receiptForm.programId, {
                  amountMinor: rupeesToPaise(receiptForm.amountInr),
                  paymentMethod: receiptForm.paymentMethod,
                  bankReference: receiptForm.bankReference,
                }), 'Receipt recorded (pending checker verification).');
                setShowReceiptForm(false);
              }} className="rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white">Record</button>
            </div>
          </div>
        </div>
      )}

      {showAllocForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 shadow-xl">
            <h3 className="text-base font-bold text-[#323f44]">Allocate Verified Sponsor Funds</h3>
            <select value={allocForm.programId} onChange={(e) => setAllocForm({ ...allocForm, programId: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
              <option value="">Select Program...</option>
              {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <textarea placeholder="Student UUIDs (comma or newline separated)" rows={3} value={allocForm.studentIdsCsv} onChange={(e) => setAllocForm({ ...allocForm, studentIdsCsv: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <input placeholder="Amount per Student (INR)" type="number" value={allocForm.amountInr} onChange={(e) => setAllocForm({ ...allocForm, amountInr: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowAllocForm(false)} className="rounded-full border px-4 py-2 text-xs">Cancel</button>
              <button onClick={async () => {
                const ids = allocForm.studentIdsCsv.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
                await act(() => walletEcoApi.bulkAllocate(allocForm.programId, {
                  studentIds: ids,
                  amountPerStudentMinor: rupeesToPaise(allocForm.amountInr),
                  idempotencyKey: newIdempotencyKey('bulk'),
                }), `Allocated to ${ids.length} student(s).`);
                setShowAllocForm(false);
              }} className="rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white">Post Allocation</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
