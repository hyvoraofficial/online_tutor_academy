'use client';

import * as React from 'react';
import { Workflow, Play, CheckCircle2 } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { useToast } from '@/providers/ToastProvider';

export default function AdminAutomationPage() {
  const { showToast } = useToast();
  const [rules, setRules] = React.useState<any[]>([]);
  const [tasks, setTasks] = React.useState<any[]>([]);
  const [executions, setExecutions] = React.useState<any[]>([]);

  const load = React.useCallback(async () => {
    try {
      const [r, t, e] = await Promise.all([
        scholarbApi.listAutomationRules(),
        scholarbApi.listAutomationTasks(),
        scholarbApi.listAutomationExecutions(),
      ]);
      setRules(r || []);
      setTasks(t || []);
      setExecutions(e || []);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  React.useEffect(() => { load(); }, [load]);

  const handleRun = async (id: string) => {
    try {
      const res = await scholarbApi.runAutomationRule(id);
      showToast(res.idempotentReplay ? 'Already executed for today (idempotent safe)' : `Executed — ${res.execution?.result?.tasksCreated ?? 0} task(s) created`, 'success');
      load();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <Workflow className="h-5 w-5 text-teal-600" /> Administrative Task Automation
        </h1>
        <p className="text-xs text-slate-500">Idempotent rule-based workflows with execution logs — zero AI dependency (BR-15).</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {rules.map((r) => (
          <div key={r.id} className="sb-card p-5 flex items-start justify-between gap-3">
            <div>
              <span className="rounded bg-teal-50 px-2 py-0.5 text-[10px] font-bold uppercase text-teal-700">{r.category}</span>
              <h3 className="mt-2 text-sm font-bold text-slate-900">{r.name}</h3>
              <p className="text-xs text-slate-500">Trigger: {r.triggerType} &bull; Runs: {r._count?.executions ?? 0}</p>
            </div>
            <div className="flex flex-col gap-2 items-end">
              <button onClick={() => handleRun(r.id)} className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer">
                <Play className="h-3 w-3" /> Run Now
              </button>
              <button
                onClick={async () => { await scholarbApi.toggleAutomationRule(r.id, !r.isEnabled); load(); }}
                className="text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {r.isEnabled ? 'Disable' : 'Enable'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="sb-card p-5 space-y-2">
        <h2 className="text-sm font-semibold text-slate-900">Generated Administrative Tasks ({tasks.length})</h2>
        {tasks.length === 0 ? (
          <p className="text-xs text-slate-400">No pending administrative tasks.</p>
        ) : tasks.map((t) => (
          <div key={t.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs">
            <div><span className="font-semibold text-slate-800">{t.title}</span> <span className="text-slate-400">({t.taskType})</span></div>
            {t.status === 'pending' ? (
              <button onClick={async () => { await scholarbApi.completeAutomationTask(t.id); load(); }} className="inline-flex items-center gap-1 rounded bg-teal-50 px-2.5 py-1 text-teal-700 cursor-pointer">
                <CheckCircle2 className="h-3.5 w-3.5" /> Done
              </button>
            ) : <span className="text-emerald-700">Completed</span>}
          </div>
        ))}
      </div>

      <div className="sb-card p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-2">Recent Execution History ({executions.length})</h2>
        <div className="space-y-1.5 text-xs">
          {executions.slice(0, 10).map((ex) => (
            <div key={ex.id} className="flex items-center justify-between rounded border border-slate-100 px-3 py-1.5">
              <span>{ex.rule?.name} — <span className="font-mono text-slate-500">{ex.idempotencyKey}</span></span>
              <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700 capitalize">{ex.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
