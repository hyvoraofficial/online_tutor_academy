'use client';

import * as React from 'react';
import { HeartHandshake, ShieldCheck, Phone, Mail, Globe } from 'lucide-react';
import { walletEcoApi } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

export default function StudentGuardiansPage() {
  const { showToast } = useToast();
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    walletEcoApi
      .getMyGuardians()
      .then(setData)
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
          <HeartHandshake className="h-5 w-5 text-[#ff006e]" /> Guardian &amp; Emergency Contacts
        </h1>
        <p className="text-xs text-slate-500">
          Read-only verified guardian records on file with ScholarB Academy. Contact administration to update guardian relationships or consent records.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-2xl border border-[#ffc2dc] bg-[#fff0f6] p-3.5 text-xs text-[#323f44]">
        <ShieldCheck className="h-4 w-4 text-[#ff006e] shrink-0 mt-0.5" />
        Verified guardian relationships, consent records, and emergency contacts cannot be modified directly from the Student portal for safeguarding compliance.
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-400">Loading guardian records...</div>
      ) : (
        <div className="space-y-4">
          {data?.emergencySummary?.primaryName && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Primary Emergency Contact</div>
              <div className="text-base font-bold text-[#323f44]">{data.emergencySummary.primaryName}</div>
              <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                {data.emergencySummary.phone && (
                  <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5 text-[#ff006e]" /> {data.emergencySummary.phone}</span>
                )}
                {data.emergencySummary.email && (
                  <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5 text-[#ff006e]" /> {data.emergencySummary.email}</span>
                )}
              </div>
            </div>
          )}

          {(data?.guardians || []).length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-400">
              No linked guardian records have been verified yet.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.guardians.map((g: any) => (
                <div key={g.linkId} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="rounded-full bg-[#fff0f6] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#ff006e]">{g.relationship}</span>
                      <h3 className="mt-1 text-sm font-bold text-[#323f44]">{g.fullName}</h3>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${g.isVerified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {g.isVerified ? 'Verified' : 'Pending'}
                    </span>
                  </div>
                  <div className="space-y-1 text-xs text-slate-600">
                    {g.phone && <div className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 text-slate-400" /> {g.phone}</div>}
                    {g.email && <div className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 text-slate-400" /> {g.email}</div>}
                    <div className="flex items-center gap-1.5"><Globe className="h-3.5 w-3.5 text-slate-400" /> Preferred: {g.preferredChannel || 'email'} · {g.timezone || 'UTC'}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
