'use client';

import * as React from 'react';
import { LifeBuoy, Plus, MessageSquare, RefreshCw, Send, X } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { apiFetch } from '@/config/api.config';
import { useToast } from '@/providers/ToastProvider';
import { Badge } from '@/components/ui/Badge';

export default function StudentSupportPage() {
  const { showToast } = useToast();
  const [tickets, setTickets] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showCreate, setShowCreate] = React.useState(false);
  const [replyTicket, setReplyTicket] = React.useState<any>(null);
  const [replyBody, setReplyBody] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const [form, setForm] = React.useState({
    subject: '',
    category: 'general',
    priority: 'normal',
    description: '',
  });

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const rows = await scholarbApi.listTickets();
      setTickets(Array.isArray(rows) ? rows : []);
    } catch (e: any) {
      showToast(e.message || 'Failed to load support tickets.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.description.trim()) {
      showToast('Please enter a subject and description.', 'error');
      return;
    }
    setBusy(true);
    try {
      await scholarbApi.createTicket({
        subject: form.subject.trim(),
        category: form.category,
        priority: form.priority,
        description: form.description.trim(),
      });
      showToast('Support ticket submitted! Our team will respond shortly.', 'success');
      setForm({ subject: '', category: 'general', priority: 'normal', description: '' });
      setShowCreate(false);
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTicket || !replyBody.trim()) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/support-tickets/${replyTicket.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: replyBody.trim(), isInternal: false }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error?.message || body?.message || 'Could not post reply.');
      showToast('Reply sent to support team.', 'success');
      setReplyBody('');
      setReplyTicket(null);
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const statusVariant = (status: string) => {
    if (status === 'resolved' || status === 'closed') return 'success';
    if (status === 'in_progress') return 'info';
    return 'warning';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
            <LifeBuoy className="h-5 w-5 text-[#ff006e]" /> Student Help &amp; Support
          </h1>
          <p className="text-xs text-slate-500">
            Raise requests about classes, courses, wallet credits, orders, or technical issues.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#323f44] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#ff006e] hover:bg-[#e50063] px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" /> New Support Ticket
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-[10px] font-bold uppercase text-slate-500">Total Tickets</span>
          <div className="text-2xl font-black text-[#323f44] mt-1">{tickets.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-[10px] font-bold uppercase text-slate-500">Open / Active</span>
          <div className="text-2xl font-black text-[#ff006e] mt-1">
            {tickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-[10px] font-bold uppercase text-slate-500">Resolved</span>
          <div className="text-2xl font-black text-emerald-700 mt-1">
            {tickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs font-semibold text-slate-500">
          Loading your support tickets...
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#fff0f6] flex items-center justify-center text-[#ff006e]">
            <LifeBuoy className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[#323f44]">No Support Tickets Yet</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Need help with a course, wallet balance, class reschedule, or order? Submit a ticket and our support team will assist you.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#ff006e] hover:bg-[#e50063] px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Raise Your First Ticket
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => (
            <div key={t.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-bold text-[#ff006e] bg-[#fff0f6] border border-[#ffc2dc] px-2 py-0.5 rounded-full">
                    {t.ticketNumber}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-[#323f44]">
                    {t.category}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(t.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={statusVariant(t.status) as any}>{t.status.replace(/_/g, ' ')}</Badge>
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTicket(t);
                      setReplyBody('');
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 hover:border-[#ff006e] px-3 py-1 text-[11px] font-bold text-[#323f44] hover:text-[#ff006e] cursor-pointer"
                  >
                    <MessageSquare className="h-3 w-3" /> Reply ({t._count?.messages || 0})
                  </button>
                </div>
              </div>
              <h3 className="text-sm font-bold text-[#323f44]">{t.subject}</h3>
              <p className="text-xs text-slate-600">{t.description}</p>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <form onSubmit={handleCreate} className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#323f44]">New Support Ticket</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Subject *</label>
              <input
                required
                placeholder="e.g. Question about CAD course schedule"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                >
                  <option value="general">General Enquiry</option>
                  <option value="academic">Classes &amp; Academics</option>
                  <option value="wallet">Wallet &amp; Sponsorship</option>
                  <option value="orders">Marketplace &amp; Orders</option>
                  <option value="technical">Technical Issue</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Priority</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Description *</label>
              <textarea
                required
                rows={4}
                placeholder="Describe how we can help you..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="rounded-full bg-[#ff006e] hover:bg-[#e50063] px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50">
                {busy ? 'Submitting...' : 'Submit Ticket'}
              </button>
            </div>
          </form>
        </div>
      )}

      {replyTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <form onSubmit={handleReply} className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#323f44]">Reply to {replyTicket.ticketNumber}</h3>
              <button type="button" onClick={() => setReplyTicket(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">{replyTicket.subject}</p>
            <textarea
              required
              rows={3}
              placeholder="Write your reply..."
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReplyTicket(null)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-full bg-[#ff006e] hover:bg-[#e50063] px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50">
                <Send className="h-3.5 w-3.5" /> {busy ? 'Sending...' : 'Send Reply'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
