import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { UserMinus, Plus, CheckSquare, Square, AlertTriangle, CheckCircle2, Trash2, FileDown, RotateCcw } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { apiFetch } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { DatePicker } from '@/components/ui/date-picker';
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { confirmAction } from '@/components/ui/confirm-dialog';

export const OffboardingPage: React.FC = () => {
  const { tr } = useLanguage();
  const [cases, setCases] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<{ case: any; items: any[]; blockers: any; blockerDetails?: { assets: any[]; tasks: any[] } } | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [empId, setEmpId] = useState('');
  const [resignDate, setResignDate] = useState(new Date().toISOString().slice(0, 10));
  const [lastDay, setLastDay] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [newItemDept, setNewItemDept] = useState('HR');
  const [newItemTitle, setNewItemTitle] = useState('');

  const flash = (type: 'ok' | 'err', text: string) => {
    if (type === 'ok') toast.success(text);
    else toast.error(text);
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/offboarding');
      setCases(res.cases || []);
      setEmployees(res.employees || []);
      if (!empId && res.employees?.[0]?.id) setEmpId(res.employees[0].id);
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCase = async (id: string) => {
    try {
      const res = await apiFetch(`/offboarding/${id}`);
      setSelected(res);
      if (res?.case) {
        setCases((prev) => prev.map((c) => (c.id === id ? { ...c, ...res.case } : c)));
      }
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const handleInitiate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/offboarding', {
        method: 'POST',
        body: JSON.stringify({ employee_id: empId, resignation_date: resignDate, last_working_day: lastDay, reason }),
      });
      setShowNew(false);
      setReason('');
      flash('ok', tr('Proses offboarding dimulai.', 'Offboarding initiated.'));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const toggleItem = async (caseId: string, itemId: string) => {
    try {
      await apiFetch(`/offboarding/${caseId}/checklist/${itemId}/toggle`, { method: 'POST' });
      await openCase(caseId);
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const addChecklistItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !newItemTitle.trim()) return;
    try {
      await apiFetch(`/offboarding/${selected.case.id}/checklist`, {
        method: 'POST',
        body: JSON.stringify({ department_label: newItemDept.trim() || 'HR', title: newItemTitle.trim() }),
      });
      setNewItemTitle('');
      await openCase(selected.case.id);
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const quickReturnAsset = async (assetId: string) => {
    if (!selected) return;
    try {
      await apiFetch(`/assets/${assetId}/return`, { method: 'POST', body: JSON.stringify({ condition_in: 'good' }) });
      flash('ok', tr('Aset dikembalikan.', 'Asset returned.'));
      await openCase(selected.case.id);
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const completeCase = async (caseId: string) => {
    const ok = await confirmAction({
      title: tr('Selesaikan Offboarding', 'Complete Offboarding'),
      description: tr(
        'Tandai offboarding selesai dan ubah status karyawan menjadi Resigned?',
        'Complete offboarding and mark employee resigned?'
      ),
      confirmLabel: tr('Selesaikan', 'Complete'),
      cancelLabel: tr('Batal', 'Cancel'),
    });
    if (!ok) return;
    try {
      await apiFetch(`/offboarding/${caseId}/complete`, { method: 'POST', body: JSON.stringify({}) });
      flash('ok', tr('Offboarding selesai.', 'Offboarding completed.'));
      await openCase(caseId);
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const deleteCase = async (caseId: string) => {
    const ok = await confirmAction({
      title: tr('Hapus Kasus Offboarding', 'Delete Offboarding Case'),
      description: tr('Hapus kasus offboarding ini?', 'Delete this offboarding case?'),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/offboarding/${caseId}`, { method: 'DELETE' });
      setSelected(null);
      flash('ok', tr('Kasus offboarding dihapus.', 'Offboarding case deleted.'));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const updateCaseNotes = async (caseId: string, notes: string) => {
    try {
      await apiFetch(`/offboarding/${caseId}`, { method: 'PUT', body: JSON.stringify({ exit_interview_notes: notes }) });
      flash('ok', tr('Catatan wawancara keluar disimpan.', 'Exit interview notes saved.'));
      await openCase(caseId);
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const downloadClearancePdf = () => {
    if (!selected) return;
    const doc = new jsPDF();
    const c = selected.case;
    doc.setFontSize(15);
    doc.text('EMPLOYEE OFFBOARDING & CLEARANCE CERTIFICATE', 14, 20);
    doc.setFontSize(10);
    doc.text(`Employee: ${c.full_name} (${c.nik})`, 14, 34);
    doc.text(`Department / Title: ${c.department_name || '-'} · ${c.job_title}`, 14, 41);
    doc.text(`Notice Date: ${c.resignation_date}   |   Last Working Day: ${c.last_working_day}`, 14, 48);
    doc.text(`Status: ${String(c.status).toUpperCase()}`, 14, 55);
    doc.text(`Blockers -> Assets: ${selected.blockers.unreturnedAssets} | Open Tasks: ${selected.blockers.openTasks} | Kasbon: Rp ${Number(selected.blockers.kasbonBalance || 0).toLocaleString('id-ID')}`, 14, 65);
    let y = 78;
    doc.setFontSize(11);
    doc.text('Clearance Checklist:', 14, y);
    y += 7;
    doc.setFontSize(9.5);
    selected.items.forEach((it) => {
      doc.text(`[${it.is_completed ? 'X' : ' '}] ${it.department_label}: ${it.title}`, 14, y);
      y += 6;
    });
    doc.text('HR Authorized Signature: _______________________', 14, y + 18);
    doc.save(`Clearance_${c.nik}.pdf`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-black text-foreground">
            <UserMinus size={20} className="text-destructive" />
            {tr('Offboarding & Clearance', 'Offboarding & Clearance')}
          </h1>
          <p className="text-xs text-muted-foreground">
            {tr('Pantau pengembalian aset, serah-terima tugas, pelunasan kasbon, dan sertifikat clearance PDF.', 'Track asset return, task handover, kasbon settlement, and clearance PDF.')}
          </p>
        </div>
        <Button type="button" onClick={() => setShowNew(true)}>
          <Plus size={15} /> {tr('Mulai Offboarding', 'Initiate Offboarding')}
        </Button>
      </div>

      <div className="space-y-2.5">
        {loading ? (
          <Card>
            <CardContent className="p-8 text-center text-xs text-muted-foreground">Loading...</CardContent>
          </Card>
        ) : cases.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="p-10 text-center text-xs text-muted-foreground">
              {tr('Belum ada proses offboarding.', 'No offboarding cases.')}
            </CardContent>
          </Card>
        ) : (
          cases.map((c) => {
            const hasBlockers = c.blockers.unreturnedAssets > 0 || c.blockers.openTasks > 0 || c.blockers.kasbonBalance > 0;
            return (
              <Card key={c.id} onClick={() => openCase(c.id)} className="cursor-pointer hover:border-foreground/30 transition">
                <CardContent className="p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-muted-foreground">{c.nik}</span>
                        <span className="text-sm font-semibold text-foreground">{c.full_name}</span>
                        <Badge variant={c.status === 'completed' ? 'success' : 'warning'} className="uppercase text-[10px]">
                          {c.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {c.job_title} · {c.department_name || '-'} · {tr('Hari Terakhir', 'Last Day')}: <strong className="text-foreground">{c.last_working_day}</strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      {hasBlockers && c.status !== 'completed' && (
                        <Badge variant="destructive" className="gap-1">
                          <AlertTriangle size={12} /> {c.blockers.unreturnedAssets} assets · {c.blockers.openTasks} tasks
                        </Badge>
                      )}
                      <Badge variant="secondary">
                        Checklist {c.completed_items}/{c.total_items}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Initiate Offboarding Dialog */}
      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{tr('Mulai Offboarding', 'Initiate Offboarding')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleInitiate} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-4 text-xs">
              <div className="space-y-1">
                <Label>{tr('Karyawan', 'Employee')}</Label>
                <Select value={empId || '__none__'} onValueChange={(v) => setEmpId(v === '__none__' ? '' : v)}>
                  <SelectTrigger>
                    <SelectValue placeholder={tr('Pilih karyawan...', 'Select employee...')} />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.length === 0 && <SelectItem value="__none__">-</SelectItem>}
                    {employees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.nik} · {emp.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>{tr('Tanggal Resign', 'Notice Date')}</Label>
                  <DatePicker value={resignDate} onChange={setResignDate} />
                </div>
                <div className="space-y-1">
                  <Label>{tr('Hari Kerja Terakhir', 'Last Working Day')}</Label>
                  <DatePicker value={lastDay} onChange={setLastDay} />
                </div>
              </div>
              <div className="space-y-1">
                <Label>{tr('Alasan Keluar', 'Reason')}</Label>
                <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={tr('Alasan keluar...', 'Reason...')} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowNew(false)}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit">{tr('Mulai', 'Start')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Offboarding Case Detail Dialog */}
      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-2xl">
          {selected && (
            <>
              <DialogHeader className="pr-12">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <DialogTitle>{selected.case.full_name} ({selected.case.nik})</DialogTitle>
                    <DialogDescription>
                      Last Working Day: {selected.case.last_working_day} · Status: {selected.case.status}
                    </DialogDescription>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={downloadClearancePdf}>
                    <FileDown size={13} /> PDF
                  </Button>
                </div>
              </DialogHeader>

              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl border border-border bg-muted/30 p-2.5">
                    <div className="text-[10px] text-muted-foreground">Unreturned Assets</div>
                    <div className="text-base font-black text-foreground">{selected.blockers.unreturnedAssets}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 p-2.5">
                    <div className="text-[10px] text-muted-foreground">Open Tasks</div>
                    <div className="text-base font-black text-foreground">{selected.blockers.openTasks}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 p-2.5">
                    <div className="text-[10px] text-muted-foreground">Kasbon Balance</div>
                    <div className="text-base font-black text-foreground">Rp {Number(selected.blockers.kasbonBalance || 0).toLocaleString('id-ID')}</div>
                  </div>
                </div>

                {/* Live clickable blocker details */}
                {((selected.blockerDetails?.assets?.length || 0) > 0 || (selected.blockerDetails?.tasks?.length || 0) > 0) && (
                  <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-3 space-y-2 text-xs">
                    <div className="font-bold text-destructive">{tr('Item Penghambat Clearance', 'Active Clearance Blockers')}</div>
                    {selected.blockerDetails?.assets?.map((a) => (
                      <div key={a.id} className="flex items-center justify-between rounded-xl bg-card px-3 py-2 border border-border">
                        <span className="text-foreground"><strong>{a.asset_tag}</strong> · {a.name}</span>
                        <Button type="button" size="sm" className="h-7 px-2.5 text-[10px]" onClick={() => quickReturnAsset(a.id)}>
                          <RotateCcw size={11} /> {tr('Kembalikan', 'Return')}
                        </Button>
                      </div>
                    ))}
                    {selected.blockerDetails?.tasks?.map((t) => (
                      <div key={t.id} className="flex items-center justify-between rounded-xl bg-card px-3 py-2 border border-border">
                        <span className="text-foreground"><strong className="font-mono">{t.reference_no}</strong> · {t.title}</span>
                        <Link to={`/tasks/${t.id}`} className="text-[11px] font-bold text-primary hover:underline">Open Task →</Link>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  {selected.items.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => selected.case.status !== 'completed' && toggleItem(selected.case.id, item.id)}
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-card p-3 text-xs hover:bg-muted/40 transition-colors"
                    >
                      {item.is_completed ? <CheckSquare size={16} className="text-emerald-600" /> : <Square size={16} className="text-muted-foreground" />}
                      <div className="flex-1">
                        <div className="text-[10px] font-bold uppercase text-muted-foreground">{item.department_label}</div>
                        <div className={item.is_completed ? 'line-through text-muted-foreground' : 'font-semibold text-foreground'}>{item.title}</div>
                      </div>
                    </div>
                  ))}
                </div>

                {selected.case.status !== 'completed' && (
                  <form onSubmit={addChecklistItem} className="flex gap-2 text-xs">
                    <Input value={newItemDept} onChange={(e) => setNewItemDept(e.target.value)} placeholder="Dept" className="w-24" />
                    <Input value={newItemTitle} onChange={(e) => setNewItemTitle(e.target.value)} placeholder={tr('Tambah item checklist...', 'Add custom checklist item...')} className="flex-1" />
                    <Button type="submit" size="sm">+ Add</Button>
                  </form>
                )}

                <div className="space-y-1">
                  <Label>{tr('Catatan Wawancara Keluar', 'Exit Interview Notes')}</Label>
                  <Textarea
                    rows={2}
                    defaultValue={selected.case.exit_interview_notes || ''}
                    onBlur={(e) => {
                      if (e.target.value !== (selected.case.exit_interview_notes || '')) updateCaseNotes(selected.case.id, e.target.value);
                    }}
                    placeholder={tr('Tulis catatan wawancara keluar (otomatis tersimpan)...', 'Exit interview notes (auto-saved)...')}
                  />
                </div>
              </div>

              <DialogFooter className="justify-between">
                <Button type="button" variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive/10" onClick={() => deleteCase(selected.case.id)}>
                  <Trash2 size={13} /> {tr('Hapus Kasus', 'Delete Case')}
                </Button>
                {selected.case.status !== 'completed' && (
                  <Button type="button" onClick={() => completeCase(selected.case.id)}>
                    <CheckCircle2 size={14} /> {tr('Selesaikan Offboarding', 'Complete Offboarding')}
                  </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
