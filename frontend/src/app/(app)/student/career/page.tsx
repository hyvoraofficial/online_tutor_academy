'use client';

import * as React from 'react';
import { Briefcase, CheckCircle2, Sparkles } from 'lucide-react';
import { walletEcoApi } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

export default function StudentCareerPage() {
  const { showToast } = useToast();
  const [data, setData] = React.useState<{ skills: string[]; certificatesCount: number; opportunities: any[] }>({
    skills: [],
    certificatesCount: 0,
    opportunities: [],
  });
  const [applyOpp, setApplyOpp] = React.useState<any>(null);
  const [resumeShared, setResumeShared] = React.useState(false);
  const [resumeUrl, setResumeUrl] = React.useState('');
  const [coverNote, setCoverNote] = React.useState('');

  const load = React.useCallback(async () => {
    try {
      setData(await walletEcoApi.listMyMatchedOpportunities());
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
          <Briefcase className="h-5 w-5 text-[#ff006e]" /> ScholarB Career Centre
        </h1>
        <p className="text-xs text-slate-500">
          Deterministic skill matching based on your enrolled courses and verified certificates. You control whether your resume is shared.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-3 text-xs">
        <Sparkles className="h-4 w-4 text-[#ff006e]" />
        <span className="font-semibold text-[#323f44]">Matched Profile:</span>
        <span>{data.skills.length} skill(s)</span>
        <span>• {data.certificatesCount} verified certificate(s)</span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {(data.opportunities || []).map((o) => (
          <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="rounded-full bg-[#fff0f6] px-2.5 py-0.5 text-[10px] font-bold text-[#ff006e]">{o.opportunityType}</span>
                <h3 className="mt-1 text-base font-bold text-[#323f44]">{o.title}</h3>
                <p className="text-xs text-slate-500">{o.partner?.companyName} · {o.location}</p>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-emerald-600">{o.matchScore}%</div>
                <div className="text-[10px] text-slate-400">Skill Match</div>
              </div>
            </div>
            <p className="text-xs text-slate-600">{o.description}</p>
            <div className="text-[11px] text-slate-500">
              {o.stipendOrSalary && <strong>{o.stipendOrSalary} · </strong>}
              Matched: {(o.matchedSkills || []).join(', ') || 'None yet'}
            </div>
            <div className="pt-2 border-t border-slate-100 flex justify-end">
              {o.myApplication ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Applied ({o.myApplication.status})
                </span>
              ) : (
                <button
                  onClick={() => setApplyOpp(o)}
                  className="rounded-full bg-[#ff006e] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#e50063]"
                >
                  Apply Now
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {applyOpp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 shadow-xl">
            <h3 className="text-base font-bold text-[#323f44]">Apply to {applyOpp.title}</h3>
            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" checked={resumeShared} onChange={(e) => setResumeShared(e.target.checked)} className="mt-0.5" />
              <span>I explicitly consent to share my resume link with <strong>{applyOpp.partner?.companyName}</strong>. (Wallet &amp; sponsor details are never shared.)</span>
            </label>
            {resumeShared && (
              <input placeholder="Resume URL (https://...)" value={resumeUrl} onChange={(e) => setResumeUrl(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            )}
            <textarea rows={3} placeholder="Short cover note..." value={coverNote} onChange={(e) => setCoverNote(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setApplyOpp(null)} className="rounded-full border px-4 py-2 text-xs">Cancel</button>
              <button
                onClick={async () => {
                  try {
                    await walletEcoApi.applyOpportunity(applyOpp.id, { resumeShared, resumeUrl, coverNote });
                    showToast('Application submitted.', 'success');
                    setApplyOpp(null);
                    setResumeShared(false);
                    setResumeUrl('');
                    setCoverNote('');
                    load();
                  } catch (e: any) {
                    showToast(e.message, 'error');
                  }
                }}
                className="rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white"
              >
                Submit Application
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
