import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { LifeBuoy, Plus, Send, Clock } from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { PageSkeleton } from '../components/Skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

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
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadDetail = async (id: string) => {
    setSelectedId(id);
    try {
      const res = await apiFetch(`/tickets/${id}`);
      setDetail({ ticket: res.ticket, messages: res.messages || [] });
      if (res?.ticket) {
        setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, ...res.ticket } : t)));
      }
    } catch (err: any) {
      toast.error(err.message);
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
      toast.success(tr('Tiket bantuan berhasil dibuat.', 'Support ticket created.'));
      setShowNew(false);
      setSubject('');
      setDescription('');
      await loadTickets();
      if (res.id) await loadDetail(res.id);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !replyText.trim()) return;
    try {
      await apiFetch(`/tickets/${selectedId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ message: replyText, is_internal_note: isStaff && isInternalNote }),
      });
      setReplyText('');
      setIsInternalNote(false);
      await loadDetail(selectedId);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleStatusChange = async (status: string) => {
    if (!selectedId) return;
    try {
      await apiFetch(`/tickets/${selectedId}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      toast.success(tr('Status tiket diperbarui.', 'Ticket status updated.'));
      await loadDetail(selectedId);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const statusVariant = (s: string): 'success' | 'info' | 'warning' | 'destructive' => {
    if (s === 'resolved' || s === 'closed') return 'success';
    if (s === 'in_progress') return 'info';
    if (s === 'waiting_employee') return 'warning';
    return 'destructive';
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
                <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                  <LifeBuoy className="text-sky-600" size={24} />
                  {tr('Helpdesk HR, IT & Finance', 'Employee Helpdesk')}
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                  {tr(
                    'Ajukan kendala penggajian, permintaan perangkat IT, atau pertanyaan HR dengan pelacakan SLA.',
                    'Submit HR, IT, or Finance support tickets with SLA tracking.'
                  )}
                </p>
              </div>
              <Button type="button" onClick={() => setShowNew(true)}>
                <Plus size={15} />
                {tr('Buat Tiket Baru', 'Open Ticket')}
              </Button>
            </div>
          )}

          <div className={isEss ? 'space-y-3' : 'grid grid-cols-1 lg:grid-cols-12 gap-5'}>
            {/* Ticket List */}
            {(!isEss || !detail) && (
              <Card className="lg:col-span-5 overflow-hidden">
                <div className="px-4 py-3 border-b border-border text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {tr('Daftar Tiket', 'Tickets')} ({tickets.length})
                </div>
                <div className="divide-y divide-border max-h-[65vh] overflow-y-auto">
                  {tickets.length === 0 ? (
                    <div className="p-8 text-center text-xs text-muted-foreground">
                      {tr('Belum ada tiket bantuan.', 'No support tickets yet.')}
                    </div>
                  ) : (
                    tickets.map((t) => (
                      <Button
                        key={t.id}
                        type="button"
                        variant="ghost"
                        onClick={() => loadDetail(t.id)}
                        className={`w-full h-auto flex-col items-stretch justify-start rounded-none text-left px-4 py-3.5 whitespace-normal ${
                          selectedId === t.id ? 'bg-accent/60' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className="text-[11px] font-mono font-semibold text-muted-foreground">{t.ticket_no}</span>
                          <Badge variant={statusVariant(t.status)} className="text-[10px] uppercase">
                            {t.status.replace('_', ' ')}
                          </Badge>
                        </div>
                        <p className="text-sm font-bold text-foreground mt-1 truncate w-full">{t.subject}</p>
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-1 w-full font-normal">
                          <span>{t.employee_name} · {String(t.category || 'hr').toUpperCase()}</span>
                          <span className="uppercase font-semibold">{t.priority}</span>
                        </div>
                      </Button>
                    ))
                  )}
                </div>
              </Card>
            )}

            {/* Thread Detail */}
            {(!isEss || detail) && (
              <Card className="lg:col-span-7 flex flex-col min-h-[360px] overflow-hidden">
                {isEss && detail && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setDetail(null);
                      setSelectedId(null);
                    }}
                    className="justify-start rounded-none border-b border-border px-4 py-2.5 text-xs font-bold text-primary"
                  >
                    {tr('← Kembali ke Daftar Tiket', '← Back to Tickets')}
                  </Button>
                )}
                {!detail ? (
                  <CardContent className="flex-1 flex items-center justify-center p-8 text-sm text-muted-foreground">
                    {tr('Pilih tiket di sebelah kiri untuk melihat percakapan.', 'Select a ticket to view the conversation.')}
                  </CardContent>
                ) : (
                  <>
                    <div className="p-4 sm:p-5 border-b border-border space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span className="font-mono font-bold text-foreground">{detail.ticket.ticket_no}</span>
                            <span>·</span>
                            <span className="uppercase font-semibold">{detail.ticket.category}</span>
                            {detail.ticket.sla_due_at && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
                                <Clock size={11} /> SLA: {new Date(detail.ticket.sla_due_at).toLocaleString()}
                              </span>
                            )}
                          </div>
                          <h2 className="text-base font-bold text-foreground mt-1">{detail.ticket.subject}</h2>
                        </div>
                        {isStaff && (
                          <div className="w-40">
                            <Select value={detail.ticket.status} onValueChange={handleStatusChange}>
                              <SelectTrigger className="h-8 text-xs font-semibold">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="open">Open</SelectItem>
                                <SelectItem value="in_progress">In Progress</SelectItem>
                                <SelectItem value="waiting_employee">Waiting Employee</SelectItem>
                                <SelectItem value="resolved">Resolved</SelectItem>
                                <SelectItem value="closed">Closed</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground bg-muted/40 rounded-xl p-3 whitespace-pre-wrap">
                        {detail.ticket.description}
                      </p>
                    </div>

                    <div className="flex-1 p-4 sm:p-5 space-y-3 overflow-y-auto max-h-[40vh]">
                      {detail.messages.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-xl px-3.5 py-2.5 text-xs ${
                            m.is_internal_note === 1
                              ? 'bg-amber-500/10 border border-amber-500/30 text-foreground'
                              : 'bg-muted/40 border border-border text-foreground'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                            <span className="inline-flex items-center gap-1.5">
                              {m.sender_name}
                              {m.is_internal_note === 1 && (
                                <Badge variant="warning" className="text-[10px]">INTERNAL NOTE</Badge>
                              )}
                            </span>
                            <span className="font-normal text-muted-foreground">{new Date(m.created_at).toLocaleString()}</span>
                          </div>
                          <p className="whitespace-pre-wrap">{m.message}</p>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handleReply} className="p-4 border-t border-border space-y-2.5">
                      {isStaff && (
                        <div className="flex items-center gap-2">
                          <Switch id="ticket-internal-note" checked={isInternalNote} onCheckedChange={setIsInternalNote} />
                          <Label htmlFor="ticket-internal-note" className="text-xs text-amber-600 dark:text-amber-400 cursor-pointer">
                            {tr('Tandai sebagai Catatan Internal (tersembunyi dari karyawan)', 'Internal note (hidden from employee)')}
                          </Label>
                        </div>
                      )}
                      <div className="flex gap-2">
                        <Input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder={tr('Tulis balasan...', 'Type a reply...')}
                          className="flex-1 text-xs"
                        />
                        <Button type="submit" disabled={!replyText.trim()}>
                          <Send size={13} />
                          {tr('Kirim', 'Reply')}
                        </Button>
                      </div>
                    </form>
                  </>
                )}
              </Card>
            )}
          </div>

          {/* New Ticket Dialog */}
          <Dialog open={showNew} onOpenChange={setShowNew}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{tr('Buat Tiket Bantuan', 'Open Support Ticket')}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="flex min-h-0 flex-1 flex-col">
                <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>{tr('Kategori', 'Category')}</Label>
                      <Select value={category} onValueChange={setCategory}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="hr">HR / Kepegawaian</SelectItem>
                          <SelectItem value="payroll">Payroll & Pajak</SelectItem>
                          <SelectItem value="it">IT & Akses Akun</SelectItem>
                          <SelectItem value="finance">Finance / Reimbursement</SelectItem>
                          <SelectItem value="general">Umum</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>{tr('Prioritas', 'Priority')}</Label>
                      <Select value={priority} onValueChange={setPriority}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low (48h SLA)</SelectItem>
                          <SelectItem value="normal">Normal (48h SLA)</SelectItem>
                          <SelectItem value="high">High (12h SLA)</SelectItem>
                          <SelectItem value="urgent">Urgent (4h SLA)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Subjek', 'Subject')}</Label>
                    <Input
                      type="text"
                      required
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Detail Kendala', 'Description')}</Label>
                    <Textarea
                      rows={4}
                      required
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setShowNew(false)}>
                    {tr('Batal', 'Cancel')}
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? tr('Mengirim...', 'Submitting...') : tr('Kirim Tiket', 'Submit Ticket')}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </EssSubpageShell>
  );
};
