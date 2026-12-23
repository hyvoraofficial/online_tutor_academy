'use client';

import * as React from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { useToast } from '@/providers/ToastProvider';

export default function AdminCommunicationPage() {
  const { showToast } = useToast();
  const [conversations, setConversations] = React.useState<any[]>([]);
  const [logs, setLogs] = React.useState<any[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<any[]>([]);
  const [draft, setDraft] = React.useState('');

  React.useEffect(() => {
    Promise.all([scholarbApi.listConversations(), scholarbApi.listCommLogs()])
      .then(([c, l]) => {
        setConversations(c || []);
        setLogs(l || []);
        if (c?.length) setSelectedId(c[0].id);
      })
      .catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  React.useEffect(() => {
    if (!selectedId) return;
    scholarbApi.getMessages(selectedId).then((m) => setMessages(m || [])).catch(() => {});
  }, [selectedId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !draft.trim()) return;
    await scholarbApi.sendMessage(selectedId, draft.trim());
    setDraft('');
    const m = await scholarbApi.getMessages(selectedId);
    setMessages(m || []);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <MessageSquare className="h-5 w-5 text-teal-600" /> Parent Communication &amp; Delivery Logs
        </h1>
        <p className="text-xs text-slate-500">Database-backed in-app messaging; external SMS/Email/WhatsApp simulations are labeled honestly (BR-14).</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="sb-card p-4 space-y-2">
          <div className="text-xs font-semibold uppercase text-slate-500">Threads ({conversations.length})</div>
          {conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={`w-full rounded-lg border p-3 text-left text-xs cursor-pointer ${selectedId === c.id ? 'border-teal-600 bg-teal-50' : 'border-slate-200 hover:bg-slate-50'}`}
            >
              <div className="font-semibold text-slate-900">{c.subject}</div>
              <div className="text-slate-500 capitalize">{c.category} &bull; {c._count?.messages ?? 0} messages</div>
            </button>
          ))}
        </div>

        <div className="sb-card lg:col-span-2 flex flex-col p-4 min-h-[340px]">
          <div className="flex-1 space-y-2 overflow-y-auto mb-3">
            {messages.length === 0 ? (
              <p className="text-xs text-slate-400">Select a conversation to view messages.</p>
            ) : messages.map((m) => (
              <div key={m.id} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                <div className="font-semibold text-slate-800">{m.sender?.firstName} {m.sender?.lastName}</div>
                <div className="mt-0.5 text-slate-700">{m.body}</div>
              </div>
            ))}
          </div>
          <form onSubmit={handleSend} className="flex gap-2">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Type a message..." className="sb-focus flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs" />
            <button className="sb-gradient-cta inline-flex items-center gap-1 rounded-lg px-3.5 py-2 text-xs font-semibold text-white cursor-pointer">
              <Send className="h-3.5 w-3.5" /> Send
            </button>
          </form>
        </div>
      </div>

      <div className="sb-card p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">Outbound Communication Logs ({logs.length})</h2>
        <div className="space-y-1.5 text-xs">
          {logs.slice(0, 15).map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-100 px-3 py-2">
              <span><strong className="uppercase">{l.channel}</strong> → {l.recipient} ({l.subject || l.category})</span>
              <span className={`rounded-full px-2 py-0.5 font-medium ${l.isSimulated ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>
                {l.isSimulated ? 'SIMULATED (Demo Mode)' : l.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
