'use client';

import * as React from 'react';
import { Briefcase, Plus } from 'lucide-react';
import { walletEcoApi } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

export default function AdminCareerPage() {
  const { showToast } = useToast();
  const [partners, setPartners] = React.useState<any[]>([]);
  const [opps, setOpps] = React.useState<any[]>([]);
  const [apps, setApps] = React.useState<any[]>([]);
  const [analytics, setAnalytics] = React.useState<any>(null);
  const [showPartner, setShowPartner] = React.useState(false);
  const [pForm, setPForm] = React.useState({ companyName: '', industry: '', contactPerson: '', email: '', requiredSkills: '' });

  const load = React.useCallback(async () => {
    try {
      const [p, o, a, an] = await Promise.all([
        walletEcoApi.listHiringPartners(),
        walletEcoApi.listOpportunities(),
        walletEcoApi.listCareerApplications(),
        walletEcoApi.getPlacementAnalytics(),
      ]);
      setPartners(p || []);
      setOpps(o || []);
      setApps(a || []);
      setAnalytics(an);
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  }, [showToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
            <Briefcase className="h-5 w-5 text-[#ff006e]" /> Hiring Partners &amp; Placements
          </h1>
          <p className="text-xs text-slate-500">Zero student wallet or sponsor financial data is ever shared with hiring partners.</p>
        </div>
        <button onClick={() => setShowPartner(true)} className="inline-flex items-center gap-1 rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white">
          <Plus className="h-3.5 w-3.5" /> Add Hiring Partner
        </button>
      </div>

      {analytics && (
        <div className="grid gap-3 sm:grid-cols-4">
          {[
            { label: 'Active Partners', value: analytics.activePartners },
            { label: 'Open Opportunities', value: analytics.openOpportunities },
            { label: 'Applications', value: analytics.totalApplications },
            { label: 'Offers / Placed', value: `${analytics.offersExtended} / ${analytics.placedStudents}` },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-[11px] text-slate-500">{k.label}</div>
              <div className="mt-1 text-lg font-bold text-[#323f44]">{k.value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
          <h2 className="text-sm font-bold text-[#323f44]">Hiring Partners ({partners.length})</h2>
          {partners.map((p) => (
            <div key={p.id} className="rounded-xl border border-slate-100 p-3 text-xs flex justify-between">
              <div>
                <div className="font-bold text-[#323f44]">{p.companyName}</div>
                <div className="text-[11px] text-slate-500">{p.industry} · {p.contactPerson}</div>
              </div>
              <span className="text-[11px] text-slate-400">{p._count?.opportunities || 0} roles</span>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
          <h2 className="text-sm font-bold text-[#323f44]">Open Opportunities ({opps.length})</h2>
          {opps.map((o) => (
            <div key={o.id} className="rounded-xl border border-slate-100 p-3 text-xs flex justify-between">
              <div>
                <div className="font-bold text-[#323f44]">{o.title}</div>
                <div className="text-[11px] text-slate-500">{o.partner?.companyName} · {o.opportunityType} · {o.stipendOrSalary}</div>
              </div>
              <span className="rounded-full bg-[#fff0f6] px-2.5 py-0.5 text-[10px] font-bold text-[#ff006e] h-fit">{o._count?.applications || 0} apps</span>
            </div>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
            <tr><th className="px-4 py-3">Candidate</th><th className="px-4 py-3">Role &amp; Partner</th><th className="px-4 py-3">Skill Match</th><th className="px-4 py-3">Resume Consent</th><th className="px-4 py-3">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {apps.map((a) => (
              <tr key={a.id}>
                <td className="px-4 py-3 font-semibold text-[#323f44]">
                  {a.student?.user ? `${a.student.user.firstName} ${a.student.user.lastName}` : a.studentId}
                  <div className="text-[10px] text-slate-400">{(a.student?.certificates || []).map((c: any) => c.certificateCode).join(', ')}</div>
                </td>
                <td className="px-4 py-3">{a.opportunity?.title} · <span className="text-slate-500">{a.opportunity?.partner?.companyName}</span></td>
                <td className="px-4 py-3 font-bold text-emerald-700">{a.matchScore}%</td>
                <td className="px-4 py-3">{a.resumeShared ? 'Consented' : 'Private'}</td>
                <td className="px-4 py-3">
                  <select
                    value={a.status}
                    onChange={async (e) => {
                      await walletEcoApi.updateApplicationStatus(a.id, { status: e.target.value });
                      showToast('Application status updated.', 'success');
                      load();
                    }}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
                  >
                    {['APPLIED', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'OFFERED', 'ACCEPTED', 'JOINED', 'REJECTED'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showPartner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 shadow-xl">
            <h3 className="text-base font-bold text-[#323f44]">Add Hiring Partner</h3>
            <input placeholder="Company name" value={pForm.companyName} onChange={(e) => setPForm({ ...pForm, companyName: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-xs" />
            <input placeholder="Industry" value={pForm.industry} onChange={(e) => setPForm({ ...pForm, industry: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-xs" />
            <input placeholder="Contact person" value={pForm.contactPerson} onChange={(e) => setPForm({ ...pForm, contactPerson: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-xs" />
            <input placeholder="Email" value={pForm.email} onChange={(e) => setPForm({ ...pForm, email: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-xs" />
            <input placeholder="Required skills CSV" value={pForm.requiredSkills} onChange={(e) => setPForm({ ...pForm, requiredSkills: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowPartner(false)} className="rounded-full border px-4 py-2 text-xs">Cancel</button>
              <button onClick={async () => {
                await walletEcoApi.createHiringPartner({
                  ...pForm,
                  requiredSkills: pForm.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
                });
                showToast('Hiring partner added.', 'success');
                setShowPartner(false);
                load();
              }} className="rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
