'use client';

import * as React from 'react';
import { BadgeCheck, ShieldCheck, Ban, Plus } from 'lucide-react';
import { walletEcoApi } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

export default function AdminCertificationsPage() {
  const { showToast } = useToast();
  const [certs, setCerts] = React.useState<any[]>([]);
  const [templates, setTemplates] = React.useState<any[]>([]);
  const [verifyCode, setVerifyCode] = React.useState('');
  const [verifyRes, setVerifyRes] = React.useState<any>(null);
  const [showTpl, setShowTpl] = React.useState(false);
  const [tplName, setTplName] = React.useState('');

  const load = React.useCallback(async () => {
    try {
      const [c, t] = await Promise.all([walletEcoApi.listCertificates(), walletEcoApi.listCertificateTemplates()]);
      setCerts(c || []);
      setTemplates(t || []);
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
            <BadgeCheck className="h-5 w-5 text-[#ff006e]" /> ScholarB Certifications &amp; Credentials
          </h1>
          <p className="text-xs text-slate-500">Issued strictly from verified course enrollments and completion thresholds.</p>
        </div>
        <button onClick={() => setShowTpl(true)} className="inline-flex items-center gap-1 rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white">
          <Plus className="h-3.5 w-3.5" /> New Template
        </button>
      </div>

      {/* Public Minimal Verification Tester */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-[#ff006e]" />
        <input
          placeholder="Verify certificate code (e.g. SB-CERT-2026-...)"
          value={verifyCode}
          onChange={(e) => setVerifyCode(e.target.value)}
          className="flex-1 min-w-[220px] rounded-full border border-slate-200 px-3.5 py-1.5 text-xs"
        />
        <button
          onClick={async () => {
            try {
              setVerifyRes(await walletEcoApi.verifyCertificate(verifyCode));
            } catch (e: any) {
              showToast(e.message, 'error');
            }
          }}
          className="rounded-full bg-[#323f44] px-4 py-1.5 text-xs font-semibold text-white"
        >
          Verify
        </button>
        {verifyRes && (
          <div className={`w-full mt-2 rounded-xl p-3 text-xs ${verifyRes.valid ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
            {verifyRes.valid
              ? `VALID: ${verifyRes.recipientName} — ${verifyRes.courseName} (${verifyRes.certificateCode}) · Issued ${new Date(verifyRes.issuedAt).toLocaleDateString()}`
              : `Status: ${verifyRes.status}`}
          </div>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {certs.map((c) => (
          <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <span className="font-mono text-[11px] font-bold text-[#ff006e]">{c.certificateCode}</span>
                <h3 className="text-sm font-bold text-[#323f44] mt-0.5">{c.title}</h3>
                <p className="text-xs text-slate-500">
                  {c.student?.user ? `${c.student.user.firstName} ${c.student.user.lastName}` : c.studentId} · {c.course?.name}
                </p>
              </div>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${c.status === 'ISSUED' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                {c.status}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
              <span>Issued {new Date(c.issuedAt).toLocaleDateString()}</span>
              {c.status === 'ISSUED' && (
                <button
                  onClick={async () => {
                    await walletEcoApi.revokeCertificate(c.id, 'Revoked by administrator');
                    showToast('Certificate revoked.', 'success');
                    load();
                  }}
                  className="inline-flex items-center gap-1 text-red-600 hover:underline"
                >
                  <Ban className="h-3 w-3" /> Revoke
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="text-xs font-bold text-[#323f44] mb-2">Templates ({templates.length})</div>
        <div className="flex flex-wrap gap-2">
          {templates.map((t) => (
            <span key={t.id} className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-700">{t.name}</span>
          ))}
        </div>
      </div>

      {showTpl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 space-y-3 shadow-xl">
            <h3 className="text-base font-bold text-[#323f44]">Create Certificate Template</h3>
            <input placeholder="Template name" value={tplName} onChange={(e) => setTplName(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowTpl(false)} className="rounded-full border px-4 py-2 text-xs">Cancel</button>
              <button
                onClick={async () => {
                  await walletEcoApi.createCertificateTemplate({ name: tplName });
                  showToast('Template created.', 'success');
                  setTplName('');
                  setShowTpl(false);
                  load();
                }}
                className="rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
