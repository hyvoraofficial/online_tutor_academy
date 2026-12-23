'use client';

import * as React from 'react';
import { BadgeCheck, ShieldCheck } from 'lucide-react';
import { walletEcoApi } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

export default function StudentSkillsPage() {
  const { showToast } = useToast();
  const [certs, setCerts] = React.useState<any[]>([]);
  const [enrollments, setEnrollments] = React.useState<any[]>([]);

  React.useEffect(() => {
    Promise.all([walletEcoApi.listMyCertificates(), walletEcoApi.listMyEnrollments()])
      .then(([c, e]) => {
        setCerts(c || []);
        setEnrollments(e || []);
      })
      .catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  const allSkills = Array.from(
    new Set([
      ...certs.flatMap((c) => (Array.isArray(c.skillsAchieved) ? c.skillsAchieved : [])),
      ...enrollments.flatMap((e) => (Array.isArray(e.course?.skillTags) ? e.course.skillTags : [])),
    ]),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
          <BadgeCheck className="h-5 w-5 text-[#ff006e]" /> My Skills &amp; Verified Certificates
        </h1>
        <p className="text-xs text-slate-500">Competencies earned from genuine ScholarB course enrollments and verified completions.</p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#323f44]">Skill Competencies ({allSkills.length})</h2>
        <div className="flex flex-wrap gap-2">
          {allSkills.length === 0 ? (
            <span className="text-xs text-slate-400">Enroll in a skill course to begin tracking competencies.</span>
          ) : (
            allSkills.map((s) => (
              <span key={String(s)} className="rounded-full bg-[#fff0f6] border border-[#ffc2dc] px-3 py-1 text-xs font-semibold text-[#ff006e]">
                {String(s)}
              </span>
            ))
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {certs.map((c) => (
          <div key={c.id} className="rounded-2xl border-2 border-[#323f44] bg-white p-6 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#ff006e]">ScholarB Academy Certificate</span>
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${c.status === 'ISSUED' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                <ShieldCheck className="h-3 w-3" /> {c.status}
              </span>
            </div>
            <h3 className="text-lg font-bold text-[#323f44]">{c.title}</h3>
            <div className="text-xs text-slate-500">Course: {c.course?.name}</div>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
              <span className="font-mono font-semibold text-[#323f44]">{c.certificateCode}</span>
              <span className="text-slate-400">Issued {new Date(c.issuedAt).toLocaleDateString()}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
