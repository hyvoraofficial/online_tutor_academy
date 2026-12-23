'use client';

import * as React from 'react';
import { Mail, Send, Archive, Trash2, Megaphone, CheckCircle2, Plus, RefreshCw } from 'lucide-react';
import { walletEcoApi } from '@/services/wallet-ecosystem-api';
import { useToast } from '@/providers/ToastProvider';

export function MailboxPanel({ isAdmin = false, title = 'Messages & Broadcasts' }: { isAdmin?: boolean; title?: string }) {
  const { showToast } = useToast();
  const [tab, setTab] = React.useState<'mailbox' | 'announcements'>('mailbox');
  const [folder, setFolder] = React.useState<'inbox' | 'sent' | 'drafts' | 'archive' | 'trash'>('inbox');
  const [messages, setMessages] = React.useState<any[]>([]);
  const [directory, setDirectory] = React.useState<any[]>([]);
  const [announcements, setAnnouncements] = React.useState<any[]>([]);
  const [selectedMsg, setSelectedMsg] = React.useState<any | null>(null);
  const [showCompose, setShowCompose] = React.useState(false);
  const [showAnnForm, setShowAnnForm] = React.useState(false);
  const [loading, setLoading] = React.useState(true);

  const [compose, setCompose] = React.useState({ recipientId: '', subject: '', body: '', priority: 'normal' });
  const [annForm, setAnnForm] = React.useState({
    title: '',
    body: '',
    priority: 'normal',
    audienceType: 'ALL_USERS',
    requiresAck: true,
  });

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [msgs, dir, anns] = await Promise.all([
        walletEcoApi.listMailbox(folder),
        walletEcoApi.getMessageDirectory().catch(() => []),
        isAdmin
          ? walletEcoApi.listAnnouncementsAdmin().catch(() => [])
          : walletEcoApi.listMyAnnouncements().catch(() => []),
      ]);
      setMessages(msgs || []);
      setDirectory(dir || []);
      setAnnouncements(anns || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [folder, isAdmin, showToast]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSend = async (isDraft = false) => {
    try {
      await walletEcoApi.sendMailboxMessage({
        recipientIds: compose.recipientId ? [compose.recipientId] : [],
        subject: compose.subject,
        body: compose.body,
        priority: compose.priority,
        isDraft,
      });
      showToast(isDraft ? 'Saved to drafts.' : 'Message sent.', 'success');
      setShowCompose(false);
      setCompose({ recipientId: '', subject: '', body: '', priority: 'normal' });
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleSelect = async (m: any) => {
    setSelectedMsg(m);
    if (folder === 'inbox' && !m.isRead) {
      await walletEcoApi.markMessageRead(m.id).catch(() => {});
      setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, isRead: true } : x)));
    }
  };

  const handleAck = async (id: string) => {
    try {
      await walletEcoApi.acknowledgeAnnouncement(id);
      showToast('Announcement acknowledged.', 'success');
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handlePublishAnn = async () => {
    try {
      const res: any = await walletEcoApi.createAnnouncement({ ...annForm, publishNow: true });
      showToast(`Published to ${res.recipientCount || 0} recipient(s).`, 'success');
      setShowAnnForm(false);
      setAnnForm({ title: '', body: '', priority: 'normal', audienceType: 'ALL_USERS', requiresAck: true });
      loadAll();
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#323f44]">
            <Mail className="h-5 w-5 text-[#ff006e]" /> {title}
          </h1>
          <p className="text-xs text-slate-500">
            Internal ScholarB mailbox with per-user folders, safeguarding ACLs, and targeted announcements.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#323f44] hover:border-[#ff006e]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          {tab === 'mailbox' ? (
            <button
              onClick={() => setShowCompose(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e50063]"
            >
              <Plus className="h-3.5 w-3.5" /> Compose
            </button>
          ) : isAdmin ? (
            <button
              onClick={() => setShowAnnForm(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e50063]"
            >
              <Megaphone className="h-3.5 w-3.5" /> Publish Announcement
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        {(['mailbox', 'announcements'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-xs font-semibold capitalize transition border-b-2 ${
              tab === t ? 'border-[#ff006e] text-[#ff006e]' : 'border-transparent text-slate-500 hover:text-[#323f44]'
            }`}
          >
            {t === 'mailbox' ? `Internal Mailbox (${messages.length})` : `Announcements (${announcements.length})`}
          </button>
        ))}
      </div>

      {tab === 'mailbox' && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-2 flex flex-row lg:flex-col gap-1 overflow-x-auto">
            {(['inbox', 'sent', 'drafts', 'archive', 'trash'] as const).map((f) => (
              <button
                key={f}
                onClick={() => {
                  setFolder(f);
                  setSelectedMsg(null);
                }}
                className={`rounded-xl px-3 py-2 text-left text-xs font-semibold capitalize transition ${
                  folder === f ? 'bg-[#fff0f6] text-[#ff006e] border border-[#ffc2dc]' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white overflow-hidden">
            {loading ? (
              <div className="p-6 text-center text-xs text-slate-400">Loading messages...</div>
            ) : messages.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">No messages in {folder}.</div>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
                {messages.map((m) => (
                  <li key={m.id}>
                    <button
                      onClick={() => handleSelect(m)}
                      className={`w-full text-left p-3.5 hover:bg-slate-50 transition ${
                        selectedMsg?.id === m.id ? 'bg-[#fff0f6]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs truncate ${!m.isRead && folder === 'inbox' ? 'font-bold text-[#323f44]' : 'font-medium text-slate-700'}`}>
                          {m.subject}
                        </span>
                        {!m.isRead && folder === 'inbox' && <span className="h-2 w-2 shrink-0 rounded-full bg-[#ff006e]" />}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                        {m.sender ? `${m.sender.firstName} ${m.sender.lastName}` : 'System'} · {new Date(m.createdAt).toLocaleDateString()}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400 truncate">{m.body}</div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 min-h-[260px]">
            {!selectedMsg ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Select a message to read its contents.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-[#323f44]">{selectedMsg.subject}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      From: {selectedMsg.sender ? `${selectedMsg.sender.firstName} ${selectedMsg.sender.lastName} (${selectedMsg.sender.email})` : 'ScholarB'}
                    </p>
                  </div>
                  {folder === 'inbox' && (
                    <div className="flex gap-1.5">
                      <button
                        onClick={async () => {
                          await walletEcoApi.moveMessageFolder(selectedMsg.id, 'archive');
                          showToast('Archived.', 'success');
                          setSelectedMsg(null);
                          loadAll();
                        }}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-[#323f44]"
                        title="Archive"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={async () => {
                          await walletEcoApi.deleteMessageForMe(selectedMsg.id);
                          showToast('Removed from your mailbox.', 'success');
                          setSelectedMsg(null);
                          loadAll();
                        }}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-red-600"
                        title="Delete for me"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="whitespace-pre-wrap text-sm text-slate-700 leading-relaxed">{selectedMsg.body}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'announcements' && (
        <div className="space-y-3">
          {announcements.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
              No announcements published yet.
            </div>
          ) : (
            announcements.map((a) => (
              <div key={a.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#fff0f6] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#ff006e]">
                        {a.audienceType?.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {a.publishedAt ? new Date(a.publishedAt).toLocaleString() : a.status}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-[#323f44]">{a.title}</h3>
                  </div>
                  {isAdmin ? (
                    <div className="text-right text-[11px] text-slate-500">
                      <div>Recipients: <strong className="text-[#323f44]">{a.totalRecipients}</strong></div>
                      <div>Read: {a.readCount} · Ack: {a.acknowledgedCount}</div>
                    </div>
                  ) : a.acknowledgedAt ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Acknowledged
                    </span>
                  ) : (
                    <button
                      onClick={() => handleAck(a.id)}
                      className="rounded-full bg-[#ff006e] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#e50063]"
                    >
                      Mark Read &amp; Acknowledge
                    </button>
                  )}
                </div>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">{a.body}</p>
              </div>
            ))
          )}
        </div>
      )}

      {showCompose && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#323f44]">Compose Internal Message</h3>
            <select
              value={compose.recipientId}
              onChange={(e) => setCompose({ ...compose, recipientId: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            >
              <option value="">Select authorized recipient...</option>
              {directory.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} {u.lastName} ({u.role}) — {u.email}
                </option>
              ))}
            </select>
            <input
              placeholder="Subject"
              value={compose.subject}
              onChange={(e) => setCompose({ ...compose, subject: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <textarea
              placeholder="Write your message..."
              rows={5}
              value={compose.body}
              onChange={(e) => setCompose({ ...compose, body: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowCompose(false)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600">
                Cancel
              </button>
              <button onClick={() => handleSend(true)} className="rounded-full border border-[#323f44] px-4 py-2 text-xs font-semibold text-[#323f44]">
                Save Draft
              </button>
              <button onClick={() => handleSend(false)} className="inline-flex items-center gap-1.5 rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e50063]">
                <Send className="h-3.5 w-3.5" /> Send
              </button>
            </div>
          </div>
        </div>
      )}

      {showAnnForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#323f44]">Publish Institutional Announcement</h3>
            <input
              placeholder="Announcement title"
              value={annForm.title}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <select
              value={annForm.audienceType}
              onChange={(e) => setAnnForm({ ...annForm, audienceType: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            >
              <option value="ALL_USERS">All Portal Users</option>
              <option value="ALL_STUDENTS">All Students</option>
              <option value="ALL_TUTORS">All Tutors &amp; Instructors</option>
              <option value="ALL_PARENTS">All Parents</option>
            </select>
            <textarea
              placeholder="Announcement body..."
              rows={5}
              value={annForm.body}
              onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowAnnForm(false)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600">
                Cancel
              </button>
              <button onClick={handlePublishAnn} className="rounded-full bg-[#ff006e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e50063]">
                Publish Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
