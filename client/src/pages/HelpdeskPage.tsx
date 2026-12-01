import React, { useEffect, useState } from 'react';
import { LifeBuoy, Plus, Send, X, Clock } from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { EssHeroActionButton, EssSubpageShell } from '../components/EssSubpageShell';
import { PageSkeleton } from '../components/Skeleton';

export const HelpdeskPage: React.FC = () => {
  const { isOwnerAdmin, isManager, isFinance } = useAuth();
  const { tr } = useLanguage();
  const isEss = window.location.pathname.startsWith('/app/');
  const isStaff = !isEss && (isOwnerAdmin || isManager || isFinance);

  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ ticket: any; messages: any[] } | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);

  const [showNew, setShowNew] = useState(false);
  const [category, setCategory] = useState('hr');
  const [priority, setPriority] = useState('normal');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadTickets = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/tickets');
      setTickets(res.tickets || []);
    } finally {
      setLoading(false);
    }
  };

  const loadDetail = async (id: string) => {
    setSelectedId(id);
    const res = await apiFetch(`/tickets/${id}`);
    setDetail({ ticket: res.ticket, messages: res.messages || [] });
    if (res?.ticket) {
      setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, ...res.ticket } : t)));
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch('/tickets', {
        method: 'POST',
        body: JSON.stringify({ category, priority, subject, description }),
      });
      setShowNew(false);
      setSubject('');
      setDescription('');
      await loadTickets();
      if (res.id) await loadDetail(res.id);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !replyText.trim()) return;
    await apiFetch(`/tickets/${selectedId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ message: replyText, is_internal_note: isStaff && isInternalNote }),
    });
    setReplyText('');
    setIsInternalNote(false);
    await loadDetail(selectedId);
  };

  const handleStatusChange = async (status: string) => {
    if (!selectedId) return;
    await apiFetch(`/tickets/${selectedId}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    await loadDetail(selectedId);
  };

  const statusBadge = (s: string) => {
    if (s === 'resolved' || s === 'closed') return 'bg-emerald-50 text-emerald-700';
    if (s === 'in_progress') return 'bg-blue-50 text-blue-700';
    if (s === 'waiting_employee') return 'bg-amber-50 text-amber-700';
    return 'bg-rose-50 text-rose-700';
  };

  return (
    <EssSubpageShell
      title={tr('Helpdesk & Tiket', 'Helpdesk & Tickets')}
      fab={{ onClick: () => setShowNew(true), label: tr('Tiket Baru', 'New Ticket') }}
    >
    {loading && tickets.length === 0 ? (
      <PageSkeleton />
    ) : (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 md:pb-8">
      {!isEss && (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <LifeBuoy className="text-sky-600" size={24} />
            {tr('Helpdesk HR, IT & Finance', 'Employee Helpdesk')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {tr(
              'Ajukan kendala penggajian, permintaan perangkat IT, atau pertanyaan HR dengan pelacakan SLA.',
              'Submit HR, IT, or Finance support tickets with SLA tracking.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-700 cursor-pointer"
        >
          <Plus size={15} />
          {tr('Buat Tiket Baru', 'Open Ticket')}
        </button>
      </div>
      )}

      <div className={isEss ? 'space-y-3' : 'grid grid-cols-1 lg:grid-cols-12 gap-5'}>
        {/* Ticket List */}
        {(!isEss || !detail) && (
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-slate-100 text-xs font-bold uppercase tracking-wider text-slate-500">
            {tr('Daftar Tiket', 'Tickets')} ({tickets.length})
          </div>
          <div className="divide-y divide-slate-100 max-h-[65vh] overflow-y-auto">
            {tickets.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {tr('Belum ada tiket bantuan.', 'No support tickets yet.')}
              </div>
            ) : (
              tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => loadDetail(t.id)}
                  className={`w-full text-left px-4 py-3.5 hover:bg-slate-50 transition cursor-pointer ${
                    selectedId === t.id ? 'bg-sky-50/70' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-semibold text-slate-500">{t.ticket_no}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${statusBadge(t.status)}`}>
                      {t.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-1 truncate">{t.subject}</p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                    <span>{t.employee_name} · {String(t.category || 'hr').toUpperCase()}</span>
                    <span className="uppercase font-semibold">{t.priority}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
        )}

        {/* Thread Detail */}
        {(!isEss || detail) && (
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 flex flex-col min-h-[360px] shadow-xs">
          {isEss && detail && (
            <button
              type="button"
              onClick={() => {
                setDetail(null);
                setSelectedId(null);
              }}
              className="px-4 py-2.5 border-b border-slate-100 text-left text-xs font-bold text-sky-700 hover:bg-slate-50 cursor-pointer"
            >
              {tr('← Kembali ke Daftar Tiket', '← Back to Tickets')}
            </button>
          )}
          {!detail ? (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-400">
              {tr('Pilih tiket di sebelah kiri untuk melihat percakapan.', 'Select a ticket to view the conversation.')}
            </div>
          ) : (
            <>
              <div className="p-4 sm:p-5 border-b border-slate-100 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-slate-700">{detail.ticket.ticket_no}</span>
                      <span>·</span>
                      <span className="uppercase font-semibold">{detail.ticket.category}</span>
                      {detail.ticket.sla_due_at && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-700">
                          <Clock size={11} /> SLA: {new Date(detail.ticket.sla_due_at).toLocaleString()}
                        </span>
                      )}
                    </div>
                    <h2 className="text-base font-bold text-slate-900 mt-1">{detail.ticket.subject}</h2>
                  </div>
                  {isStaff && (
                    <select
                      value={detail.ticket.status}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="waiting_employee">Waiting Employee</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  )}
                </div>
                <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 whitespace-pre-wrap">
                  {detail.ticket.description}
                </p>
              </div>

              <div className="flex-1 p-4 sm:p-5 space-y-3 overflow-y-auto max-h-[40vh]">
                {detail.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl px-3.5 py-2.5 text-xs ${
                      m.is_internal_note === 1
                        ? 'bg-amber-50 border border-amber-200 text-amber-950'
                        : 'bg-slate-50 border border-slate-100 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                      <span>
                        {m.sender_name}{' '}
                        {m.is_internal_note === 1 && (
                          <span className="ml-1 rounded bg-amber-200 px-1.5 py-0.5 text-[10px]">INTERNAL NOTE</span>
                        )}
                      </span>
                      <span className="font-normal text-slate-400">{new Date(m.created_at).toLocaleString()}</span>
                    </div>
                    <p className="whitespace-pre-wrap">{m.message}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleReply} className="p-4 border-t border-slate-100 space-y-2">
                {isStaff && (
                  <label className="inline-flex items-center gap-1.5 text-xs text-amber-700 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isInternalNote}
                      onChange={(e) => setIsInternalNote(e.target.checked)}
                    />
                    {tr('Tandai sebagai Catatan Internal (tersembunyi dari karyawan)', 'Internal note (hidden from employee)')}
                  </label>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={tr('Tulis balasan...', 'Type a reply...')}
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!replyText.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
                  >
                    <Send size={13} />
                    {tr('Kirim', 'Reply')}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
        )}
      </div>

      {/* New Ticket Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden rounded-3xl shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
              <h3 className="font-bold text-slate-900">{tr('Buat Tiket Bantuan', 'Open Support Ticket')}</h3>
              <button type="button" onClick={() => setShowNew(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Kategori', 'Category')}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="hr">HR / Kepegawaian</option>
                    <option value="payroll">Payroll & Pajak</option>
                    <option value="it">IT & Akses Akun</option>
                    <option value="finance">Finance / Reimbursement</option>
                    <option value="general">Umum</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Prioritas', 'Priority')}</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="low">Low (48h SLA)</option>
                    <option value="normal">Normal (48h SLA)</option>
                    <option value="high">High (12h SLA)</option>
                    <option value="urgent">Urgent (4h SLA)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Subjek', 'Subject')}</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Detail Kendala', 'Description')}</label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  {tr('Batal', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? tr('Mengirim...', 'Submitting...') : tr('Kirim Tiket', 'Submit Ticket')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    )}
    </EssSubpageShell>
  );
};
