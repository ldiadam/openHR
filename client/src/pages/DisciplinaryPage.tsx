import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ShieldAlert, Plus, Trash2, FileText, Upload } from 'lucide-react';
import { apiFetch, getLocalDateString, getToken } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { TableSkeleton } from '../components/Skeleton';
import { fileToDownscaledDataUrl } from '../utils/image';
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Table } from '@/components/ui/table';
import { DataTable } from '@/components/ui/data-table';
import { confirmAction } from '@/components/ui/confirm-dialog';

export const DisciplinaryPage: React.FC = () => {
  const { isOwnerAdmin: rawOwnerAdmin, isManager } = useAuth();
  const isEss = window.location.pathname.startsWith('/app/');
  const isOwnerAdmin = !isEss && rawOwnerAdmin;
  const canManage = !isEss && (rawOwnerAdmin || isManager);
  const { tr, formatDate } = useLanguage();

  const [warnings, setWarnings] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const setMsg = (next: { type: 'success' | 'error' | 'info' | 'warning'; text: string } | null) => {
    if (!next) return;
    if (next.type === 'success') toast.success(next.text);
    else if (next.type === 'error') toast.error(next.text);
    else toast(next.text);
  };

  const [empId, setEmpId] = useState('');
  const [level, setLevel] = useState('sp1');
  const [category, setCategory] = useState('conduct');
  const [title, setTitle] = useState('');
  const [incidentDate, setIncidentDate] = useState(getLocalDateString());
  const [issuedDate, setIssuedDate] = useState(getLocalDateString());
  const [expiresAt, setExpiresAt] = useState('');
  const [description, setDescription] = useState('');
  const [attachmentBase64, setAttachmentBase64] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [warnRes, empRes] = await Promise.all([
        apiFetch('/disciplinary'),
        canManage ? apiFetch('/employees') : Promise.resolve({ employees: [] }),
      ]);
      setWarnings(warnRes.warnings || []);
      setEmployees(empRes.employees || []);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empId) {
      toast.error(tr('Pilih karyawan terlebih dahulu.', 'Please select an employee.'));
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch('/disciplinary', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: empId,
          level,
          category,
          title,
          incident_date: incidentDate,
          issued_date: issuedDate,
          expires_at: expiresAt || null,
          description,
          attachment_base64: attachmentBase64 || null,
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowModal(false);
      setTitle('');
      setDescription('');
      setAttachmentBase64('');
      setAttachmentName('');
      load();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (id: string) => {
    try {
      const res = await apiFetch(`/disciplinary/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'revoked' }),
      });
      setMsg({ type: 'success', text: res.message });
      load();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirmAction({
      title: tr('Hapus Catatan Disipliner', 'Delete Disciplinary Record'),
      description: tr('Hapus catatan disipliner ini?', 'Delete this disciplinary record?'),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/disciplinary/${id}`, { method: 'DELETE' });
      setMsg({ type: 'success', text: res.message });
      load();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const levelVariant = (lv: string): 'destructive' | 'warning' | 'secondary' => {
    if (lv === 'sp3' || lv === 'sp2') return 'destructive';
    if (lv === 'sp1') return 'warning';
    return 'secondary';
  };

  return (
    <EssSubpageShell
      title={tr('Riwayat SP', 'Disciplinary')}
      subtitle={tr('Catatan pembinaan & surat peringatan', 'Disciplinary records & notices')}
      backTo="/app/profile"
    >
      <div className="space-y-6">
        {!window.location.pathname.startsWith('/app/') && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-black text-foreground tracking-tight flex items-center gap-2">
                <ShieldAlert size={24} className="text-destructive" />
                <span>{tr('Disipliner & Surat Peringatan (SP1–SP3)', 'Disciplinary & Warning Letters (SP1–SP3)')}</span>
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                {tr('Catat teguran lisan, SP1, SP2, dan SP3 lengkap dengan masa berlaku & lampiran.', 'Track verbal warnings and SP1–SP3 warning letters with validity periods & evidence.')}
              </p>
            </div>
            {canManage && (
              <Button
                type="button"
                onClick={() => {
                  if (!empId && employees[0]) setEmpId(employees[0].id);
                  setShowModal(true);
                }}
              >
                <Plus size={15} />
                <span>{tr('Terbitkan SP / Teguran', 'Issue Warning')}</span>
              </Button>
            )}
          </div>
        )}

        {isEss ? (
          <div className="space-y-2.5">
            {loading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <Card key={i} className="animate-pulse">
                    <CardContent className="p-4 space-y-2">
                      <div className="h-4 w-24 rounded-full bg-muted" />
                      <div className="h-4 w-2/3 rounded bg-muted" />
                      <div className="h-3 w-1/2 rounded bg-muted/60" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : !warnings.length ? (
              <Card className="border-dashed">
                <CardContent className="p-8 text-center text-xs text-muted-foreground">
                  {tr('Tidak ada catatan disipliner.', 'No disciplinary records.')}
                </CardContent>
              </Card>
            ) : (
              warnings.map((w) => (
                <Card key={w.id}>
                  <CardContent className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={levelVariant(w.level)} className="text-[10px] uppercase">
                        {w.level}
                      </Badge>
                      <Badge
                        variant={
                          w.effective_status === 'active'
                            ? 'destructive'
                            : w.effective_status === 'revoked'
                              ? 'secondary'
                              : 'warning'
                        }
                        className="text-[10px] uppercase"
                      >
                        {w.effective_status}
                      </Badge>
                    </div>
                    <div>
                      <div className="font-bold text-sm text-foreground">{w.title}</div>
                      <div className="text-xs text-muted-foreground capitalize mt-0.5">
                        {w.category}{w.description ? ` · ${w.description}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-border text-[11px] text-muted-foreground">
                      <span>
                        {formatDate(w.issued_date)}
                        {w.expires_at ? ` · ${tr('s/d', 'until')} ${formatDate(w.expires_at)}` : ''}
                      </span>
                      {w.attachment_key && (
                        <Button asChild size="sm" variant="link" className="h-auto p-0 text-xs">
                          <a
                            href={`/api/disciplinary/${w.id}/attachment?token=${encodeURIComponent(getToken() || '')}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <FileText size={13} /> PDF
                          </a>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        ) : (
          <Card>
            <CardContent className="p-4 sm:p-5">
              {loading ? (
                <Table>
                  <TableSkeleton rows={6} columns={6} />
                </Table>
              ) : (
                <DataTable
                  data={warnings}
                  getRowKey={(w) => w.id}
                  searchPlaceholder={tr('Cari karyawan, pelanggaran, atau level...', 'Search employee, infraction, or level...')}
                  searchText={(w) => `${w.full_name || ''} ${w.nik || ''} ${w.title || ''} ${w.category || ''} ${w.level || ''}`}
                  emptyMessage={tr('Belum ada catatan disipliner.', 'No disciplinary records yet.')}
                  columns={[
                    {
                      id: 'employee',
                      header: tr('Karyawan', 'Employee'),
                      sortValue: (w) => w.full_name || '',
                      cell: (w) => (
                        <div>
                          <div className="font-semibold text-foreground">{w.full_name}</div>
                          <div className="text-[11px] text-muted-foreground">{w.nik} · {w.department_name || '-'}</div>
                        </div>
                      ),
                    },
                    {
                      id: 'level',
                      header: tr('Level', 'Level'),
                      sortValue: (w) => w.level || '',
                      cell: (w) => (
                        <Badge variant={levelVariant(w.level)} className="uppercase text-[10px]">
                          {w.level}
                        </Badge>
                      ),
                    },
                    {
                      id: 'infraction',
                      header: tr('Pelanggaran', 'Infraction'),
                      cell: (w) => (
                        <div className="max-w-xs">
                          <div className="font-semibold text-foreground">{w.title}</div>
                          <div className="text-[11px] text-muted-foreground capitalize">{w.category} · {w.description || ''}</div>
                        </div>
                      ),
                    },
                    {
                      id: 'dates',
                      header: tr('Tanggal Terbit & Berlaku', 'Issued & Valid Until'),
                      sortValue: (w) => w.issued_date || '',
                      cell: (w) => (
                        <div>
                          <div>{formatDate(w.issued_date)}</div>
                          {w.expires_at && (
                            <div className="text-[10px] text-muted-foreground">{tr('s/d', 'until')} {formatDate(w.expires_at)}</div>
                          )}
                        </div>
                      ),
                    },
                    {
                      id: 'status',
                      header: 'Status',
                      sortValue: (w) => w.effective_status || '',
                      cell: (w) => (
                        <Badge variant={w.effective_status === 'active' ? 'destructive' : w.effective_status === 'revoked' ? 'secondary' : 'warning'} className="uppercase text-[10px]">
                          {w.effective_status}
                        </Badge>
                      ),
                    },
                    {
                      id: 'actions',
                      header: tr('Aksi', 'Actions'),
                      headerClassName: 'text-right',
                      className: 'text-right',
                      cell: (w) => (
                        <div className="inline-flex items-center gap-1.5">
                          {w.attachment_key && (
                            <Button asChild size="sm" variant="outline" className="h-7 px-2 text-[11px]">
                              <a
                                href={`/api/disciplinary/${w.id}/attachment?token=${encodeURIComponent(getToken() || '')}`}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <FileText size={12} /> PDF
                              </a>
                            </Button>
                          )}
                          {canManage && w.effective_status === 'active' && (
                            <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[11px] text-amber-600" onClick={() => handleRevoke(w.id)}>
                              {tr('Cabut', 'Revoke')}
                            </Button>
                          )}
                          {isOwnerAdmin && (
                            <Button type="button" size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10" onClick={() => handleDelete(w.id)}>
                              <Trash2 size={14} />
                            </Button>
                          )}
                        </div>
                      ),
                    },
                  ]}
                />
              )}
            </CardContent>
          </Card>
        )}

        <Dialog open={showModal} onOpenChange={setShowModal}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{tr('Terbitkan Surat Peringatan', 'Issue Warning Letter')}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-4 text-xs">
                <div className="space-y-1">
                  <Label>{tr('Karyawan *', 'Employee *')}</Label>
                  <Select value={empId || '__none__'} onValueChange={(v) => setEmpId(v === '__none__' ? '' : v)}>
                    <SelectTrigger>
                      <SelectValue placeholder={tr('Pilih karyawan...', 'Select employee...')} />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.length === 0 && <SelectItem value="__none__">-</SelectItem>}
                      {employees.map((emp) => (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.full_name} ({emp.nik})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>{tr('Tingkat Sanksi', 'Warning Level')}</Label>
                    <Select value={level} onValueChange={setLevel}>
                      <SelectTrigger className="font-semibold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="verbal">{tr('Teguran Lisan', 'Verbal Warning')}</SelectItem>
                        <SelectItem value="sp1">SP 1</SelectItem>
                        <SelectItem value="sp2">SP 2</SelectItem>
                        <SelectItem value="sp3">SP 3</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Kategori', 'Category')}</Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="conduct">{tr('Perilaku / Disiplin', 'Conduct')}</SelectItem>
                        <SelectItem value="attendance">{tr('Kehadiran / Absensi', 'Attendance')}</SelectItem>
                        <SelectItem value="performance">{tr('Kinerja', 'Performance')}</SelectItem>
                        <SelectItem value="policy">{tr('Pelanggaran SOP', 'Policy Breach')}</SelectItem>
                        <SelectItem value="safety">{tr('Keselamatan Kerja (K3)', 'Safety')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>{tr('Judul / Ringkasan *', 'Title / Summary *')}</Label>
                  <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Mangkir 3 hari berturut-turut" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <Label>{tr('Tgl Kejadian', 'Incident')}</Label>
                    <DatePicker value={incidentDate} onChange={setIncidentDate} />
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Tgl Terbit', 'Issued')}</Label>
                    <DatePicker value={issuedDate} onChange={setIssuedDate} />
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Berlaku s/d', 'Expires')}</Label>
                    <DatePicker value={expiresAt} onChange={setExpiresAt} placeholder="-" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>{tr('Kronologi & Keterangan', 'Details & Notes')}</Label>
                  <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>{tr('Lampiran Surat / Bukti (Opsional)', 'Signed Letter / Evidence (Optional)')}</Label>
                  <div className="flex items-center gap-2">
                    <Button asChild type="button" variant="outline" size="sm">
                      <label className="cursor-pointer">
                        <Upload size={13} /> {tr('Pilih File', 'Choose File')}
                        <input
                          type="file"
                          accept="application/pdf,image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              setAttachmentName(f.name);
                              setAttachmentBase64(await fileToDownscaledDataUrl(f, 1200, 0.8));
                            }
                          }}
                        />
                      </label>
                    </Button>
                    {attachmentName && (
                      <span className="truncate text-[11px] text-muted-foreground">{attachmentName}</span>
                    )}
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button type="submit" variant="destructive" disabled={saving}>
                  {saving ? '...' : tr('Simpan SP', 'Issue Warning')}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </EssSubpageShell>
  );
};
