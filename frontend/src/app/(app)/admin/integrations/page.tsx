'use client';

import * as React from 'react';
import { Plug, ShieldCheck, AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { walletEcoApi } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

const STATUS_STYLE: Record<string, string> = {
  CONFIGURED: 'bg-emerald-50 text-emerald-700',
  CONNECTED_AND_VERIFIED: 'bg-emerald-50 text-emerald-700',
  CONFIGURED_NOT_VERIFIED: 'bg-blue-50 text-blue-700',
  TEST_MODE: 'bg-amber-50 text-amber-700',
  EXTERNAL_APPROVAL_REQUIRED: 'bg-purple-50 text-purple-700',
  NOT_CONFIGURED: 'bg-slate-100 text-slate-600',
  DISABLED: 'bg-slate-100 text-slate-500',
};

export default function AdminIntegrationsPage() {
  const { showToast } = useToast();
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      setData(await walletEcoApi.getIntegrationsStatus());
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const list = data?.integrations || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
            <Plug className="h-5 w-5 text-[#ff006e]" /> Integration Management
          </h1>
          <p className="text-xs text-slate-500">
            Honest runtime configuration status across all external services. Zero raw secrets are ever exposed to the frontend.
          </p>
        </div>
        <button onClick={load} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#323f44] hover:border-[#ff006e]">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Status
        </button>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-[#ffc2dc] bg-[#fff0f6] p-3.5 text-xs text-[#323f44]">
        <ShieldCheck className="h-4 w-4 text-[#ff006e] shrink-0" />
        <span>
          Server mode: <strong className="uppercase">{data?.appMode || '...'}</strong>. All internal ScholarB workflows (wallet, ledger, sponsor allocations, marketplace, enrollment, inbox, announcements, certificates, career) operate independently without external APIs.
        </span>
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-400">Checking runtime provider status...</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((item: any) => (
            <div key={item.key} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{item.category}</span>
                  <h3 className="text-sm font-bold text-[#323f44]">{item.provider}</h3>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${STATUS_STYLE[item.status] || 'bg-slate-100 text-slate-600'}`}>
                  {item.status.replace(/_/g, ' ')}
                </span>
              </div>
              <p className="text-xs text-slate-600">{item.features}</p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-500">
                {item.required ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700"><AlertCircle className="h-3 w-3" /> Required for production files</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-3 w-3" /> Optional external integration</span>
                )}
                {Array.isArray(item.envVars) && item.envVars.length > 0 && (
                  <span className="font-mono text-[10px] text-slate-400">Env: {item.envVars.join(', ')}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
