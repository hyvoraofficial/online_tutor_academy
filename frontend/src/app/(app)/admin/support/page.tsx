'use client';

import * as React from 'react';
import { LifeBuoy, Plus } from 'lucide-react';
import { scholarbApi } from '@/services/scholarb-api';
import { useToast } from '@/providers/ToastProvider';

export default function SupportTicketsView() {
  const { showToast } = useToast();
  const [tickets, setTickets] = React.useState<any[]>([]);
  const [showNew, setShowNew] = React.useState(false);
  const [form, setForm] = React.useState({ subject: '', category: 'general', priority: 'normal', description: '' });

  const load = React.useCallback(() => {
    scholarbApi.listTickets().then((t) => setTickets(t || [])).catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  React.useEffect(() => { load(); }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await scholarbApi.createTicket(form);
      showToast('Support ticket created', 'success');
      setShowNew(false);
      setForm({ subject: '', category: 'general', priority: 'normal', description: '' });
      load();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <LifeBuoy className="h-5 w-5 text-teal-600" /> Customer Support &amp; Tickets
          </h1>
          <p className="text-xs text-slate-500">Track requests, complaints, academic concerns, and resolutions (BR-16).</p>
        </div>
        <button onClick={() => setShowNew((v) => !v)} className="sb-gradient-cta inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white cursor-pointer">
          <Plus className="h-3.5 w-3.5" /> New Ticket
        </button>
      </div>

      {showNew && (
        <form onSubmit={handleCreate} className="sb-card grid gap-3 p-5 sm:grid-cols-2">
          <input required placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white">
            <option value="general">General</option>
            <option value="academic">Academic Concern</option>
            <option value="technical">Technical Issue</option>
            <option value="billing">Billing Enquiry</option>
            <option value="complaint">Complaint</option>
          </select>
          <textarea required rows={2} placeholder="Describe the issue..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="sm:col-span-2 rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          <button type="submit" className="sm:col-span-2 sb-gradient-cta rounded-lg py-2 text-sm font-semibold text-white cursor-pointer">Submit Ticket</button>
        </form>
      )}

      <div className="sb-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Ticket #</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No support tickets.</td></tr>
              ) : tickets.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-semibold">{t.ticketNumber}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{t.subject}<div className="font-normal text-slate-500">{t.raisedBy?.email}</div></td>
                  <td className="px-4 py-3 capitalize">{t.category}</td>
                  <td className="px-4 py-3 capitalize">{t.priority}</td>
                  <td className="px-4 py-3 capitalize">{t.status}</td>
                  <td className="px-4 py-3">
                    <select value={t.status} onChange={async (e) => { await scholarbApi.updateTicketStatus(t.id, e.target.value); load(); }} className="rounded border border-slate-200 bg-white px-2 py-1 text-xs">
                      {['open', 'assigned', 'in_progress', 'awaiting_response', 'resolved', 'closed'].map((s) => (
                        <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
