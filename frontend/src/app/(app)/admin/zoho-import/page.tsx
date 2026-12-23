'use client';

import * as React from 'react';
import { FileUp, CheckCircle2, AlertTriangle } from 'lucide-react';
import { walletEcoApi } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

export default function AdminZohoImportPage() {
  const { showToast } = useToast();
  const [category, setCategory] = React.useState('students');
  const [csvContent, setCsvContent] = React.useState('email,firstName,lastName\nnew.student@scholarb.demo,Aarav,Patel\nstudent1@scholarb.demo,Dup,Check');
  const [result, setResult] = React.useState<any>(null);
  const [jobs, setJobs] = React.useState<any[]>([]);

  const loadJobs = React.useCallback(async () => {
    try {
      setJobs(await walletEcoApi.listZohoImportJobs());
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }, [showToast]);

  React.useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
          <FileUp className="h-5 w-5 text-[#ff006e]" /> Zoho Migration CSV Dry-Run Validator
        </h1>
        <p className="text-xs text-slate-500">
          Validate headers, types, and duplicates before migration. Opening balances are read-only here and must post via verified SponsorFundReceipt + double-entry LedgerService.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap gap-2 items-center">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs">
            <option value="students">Students CSV</option>
            <option value="tutors">Tutors CSV</option>
            <option value="parents">Parents CSV</option>
            <option value="sponsors">Sponsors CSV</option>
            <option value="products">Products CSV</option>
            <option value="opening_balances">Opening Balances CSV (read-only audit)</option>
          </select>
          <button
            onClick={async () => {
              try {
                const res = await walletEcoApi.dryRunZohoImport({ category, csvContent });
                setResult(res);
                showToast('Dry-run validation finished.', 'success');
                loadJobs();
              } catch (e: any) {
                showToast(e.message, 'error');
              }
            }}
            className="rounded-full bg-[#ff006e] px-5 py-2 text-xs font-semibold text-white"
          >
            Run Dry-Run Validation
          </button>
        </div>
        <textarea
          rows={6}
          value={csvContent}
          onChange={(e) => setCsvContent(e.target.value)}
          className="w-full rounded-xl border border-slate-200 p-3 font-mono text-xs"
        />
        {result && (
          <div className="rounded-xl bg-slate-50 p-4 text-xs space-y-2">
            <div className="flex items-center gap-2 font-bold text-[#323f44]">
              {result.errorRows === 0 ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <AlertTriangle className="h-4 w-4 text-amber-600" />}
              {result.status}: {result.validRows} valid · {result.duplicateRows} duplicate · {result.errorRows} error(s) of {result.totalRows} row(s)
            </div>
            <p className="text-[11px] text-slate-500">{result.policyNote}</p>
            {(result.errorsJson || []).map((err: any, i: number) => (
              <div key={i} className="text-[11px] text-red-600">Row {err.row}: {err.reason}</div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-bold text-[#323f44] mb-2">Validation Audit History ({jobs.length})</h2>
        <div className="space-y-1.5 text-xs">
          {jobs.map((j) => (
            <div key={j.id} className="flex justify-between border-b border-slate-100 py-1.5">
              <span><strong>{j.category}</strong> · {j.fileName} ({j.status})</span>
              <span className="text-slate-500">{j.validRows}/{j.totalRows} valid · {j.duplicateRows} dup</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
