import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { GraduationCap, Plus, Trash2, Award, Upload } from 'lucide-react';
import { apiFetch, apiFetchMeta, getLocalDateString, getToken } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { TableSkeleton } from '../components/Skeleton';
import { fileToDownscaledDataUrl } from '../utils/image';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { confirmAction } from '@/components/ui/confirm-dialog';

export const TrainingPage: React.FC = () => {
  const { isOwnerAdmin: rawOwnerAdmin, isManager } = useAuth();
  const isEss = window.location.pathname.startsWith('/app/');
  const isOwnerAdmin = !isEss && rawOwnerAdmin;
  const canManage = !isEss && (rawOwnerAdmin || isManager);
  const { tr, formatDate } = useLanguage();

  const [tab, setTab] = useState<'trainings' | 'certifications'>('trainings');
  const [trainings, setTrainings] = useState<any[]>([]);
  const [certifications, setCertifications] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const setMsg = (next: { type: 'success' | 'error' | 'info' | 'warning'; text: string } | null) => {
    if (!next) return;
    if (next.type === 'success') toast.success(next.text);
    else if (next.type === 'error') toast.error(next.text);
    else toast(next.text);
  };

  const [showTrnModal, setShowTrnModal] = useState(false);
  const [trnTitle, setTrnTitle] = useState('');
  const [trnProvider, setTrnProvider] = useState('');
  const [trnCategory, setTrnCategory] = useState('technical');
  const [trnStart, setTrnStart] = useState(getLocalDateString());
  const [trnHours, setTrnHours] = useState('8');
  const [trnLocation, setTrnLocation] = useState('');
  const [trnEmpIds, setTrnEmpIds] = useState<string[]>([]);

  const [showCertModal, setShowCertModal] = useState(false);
  const [certEmpId, setCertEmpId] = useState('');
  const [certName, setCertName] = useState('');
  const [certOrg, setCertOrg] = useState('');
  const [certNumber, setCertNumber] = useState('');
  const [certIssued, setCertIssued] = useState(getLocalDateString());
  const [certExpires, setCertExpires] = useState('');
  const [certFileBase64, setCertFileBase64] = useState('');
  const [certFileName, setCertFileName] = useState('');

  const loadTrainings = async () => {
    const tRes = await apiFetch('/training');
    setTrainings(tRes.trainings || []);
  };

  const loadCertifications = async () => {
    const cRes = await apiFetch('/training/certifications');
    setCertifications(cRes.certifications || []);
  };

  const load = async () => {
    setLoading(true);
    try {
      const [tRes, cRes, eRes] = await Promise.all([
        apiFetch('/training'),
        apiFetch('/training/certifications'),
        canManage ? apiFetchMeta('/employees') : Promise.resolve({ employees: [] }),
      ]);
      setTrainings(tRes.trainings || []);
      setCertifications(cRes.certifications || []);
      setEmployees(eRes.employees || []);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/training', {
        method: 'POST',
        body: JSON.stringify({
          title: trnTitle,
          provider: trnProvider,
          category: trnCategory,
          start_date: trnStart,
          hours: Number(trnHours) || 0,
          location: trnLocation,
          employee_ids: trnEmpIds,
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowTrnModal(false);
      setTrnTitle('');
      setTrnEmpIds([]);
      loadTrainings();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleSaveCert = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/training/certifications', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: certEmpId || undefined,
          name: certName,
          issuing_org: certOrg,
          credential_number: certNumber,
          issued_date: certIssued,
          expires_at: certExpires || null,
          file_base64: certFileBase64 || null,
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowCertModal(false);
      setCertName('');
      setCertFileBase64('');
      setCertFileName('');
      loadCertifications();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleDeleteTraining = async (t: any) => {
    const ok = await confirmAction({
      title: tr('Hapus Pelatihan', 'Delete Training'),
      description: tr('Hapus pelatihan ini?', 'Delete training?'),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/training/${t.id}`, { method: 'DELETE' });
      toast.success(tr('Pelatihan dihapus.', 'Training deleted.'));
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDeleteCert = async (c: any) => {
    const ok = await confirmAction({
      title: tr('Hapus Sertifikat', 'Delete Certificate'),
      description: tr(`Hapus sertifikat "${c.name}"?`, `Delete certificate "${c.name}"?`),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/training/certifications/${c.id}`, { method: 'DELETE' });
      toast.success(tr('Sertifikat dihapus.', 'Certificate deleted.'));
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <EssSubpageShell
      title={tr('Pelatihan Saya', 'My Training')}
      subtitle={tr('Kursus, sertifikasi & pelatihan', 'Courses, certifications & learning')}
      backTo="/app/profile"
      fab={
        isEss && tab === 'certifications'
          ? {
              onClick: () => {
                if (!certEmpId && employees[0]) setCertEmpId(employees[0].id);
                setShowCertModal(true);
              },
              label: tr('Sertifikat', 'Add Cert'),
            }
          : undefined
      }
    >
      <div className="space-y-6">
        {!isEss && (
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-black tracking-tight text-foreground">
                <GraduationCap size={24} className="text-blue-600 dark:text-blue-400" />
                <span>{tr('Pelatihan & Sertifikasi', 'Training & Certifications')}</span>
              </h1>
              <p className="mt-1 text-xs text-muted-foreground">
                {tr('Kelola program pelatihan karyawan serta lisensi/sertifikasi wajib beserta masa berlaku.', 'Manage employee trainings, compliance licenses, and certificate expiration tracking.')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {tab === 'trainings' && canManage && (
                <Button type="button" onClick={() => setShowTrnModal(true)}>
                  <Plus size={15} /> {tr('Program Baru', 'New Training')}
                </Button>
              )}
              {tab === 'certifications' && (
                <Button
                  type="button"
                  onClick={() => {
                    if (!certEmpId && employees[0]) setCertEmpId(employees[0].id);
                    setShowCertModal(true);
                  }}
                >
                  <Plus size={15} /> {tr('Tambah Sertifikat', 'Add Certificate')}
                </Button>
              )}
            </div>
          </div>
        )}

        <Tabs value={tab} onValueChange={(v) => setTab(v as 'trainings' | 'certifications')} className={isEss ? 'w-full' : undefined}>
          <TabsList className={isEss ? 'grid w-full grid-cols-2' : undefined}>
            <TabsTrigger value="trainings">
              {isEss ? tr('Pelatihan', 'Trainings') : tr('Program Pelatihan', 'Training Programs')} ({trainings.length})
            </TabsTrigger>
            <TabsTrigger value="certifications">
              {isEss ? tr('Sertifikasi', 'Certificates') : tr('Sertifikasi & Lisensi', 'Certifications & Licenses')} ({certifications.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {tab === 'trainings' && isEss && (
          <div className="space-y-2.5">
            {loading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <Card key={i} className="animate-pulse space-y-2 p-4">
                    <div className="h-4 w-20 rounded-full bg-muted" />
                    <div className="h-4 w-3/4 rounded bg-muted" />
                    <div className="h-3 w-1/2 rounded bg-muted/60" />
                  </Card>
                ))}
              </div>
            ) : !trainings.length ? (
              <Card className="border-dashed p-8 text-center text-xs text-muted-foreground">
                {tr('Belum ada program pelatihan.', 'No training programs yet.')}
              </Card>
            ) : (
              trainings.map((t) => (
                <Card key={t.id} className="space-y-2 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-bold text-foreground">{t.title}</div>
                    <Badge variant="info" className="shrink-0 text-[10px] uppercase">
                      {t.category}
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {t.provider || '-'} {t.location ? `· ${t.location}` : ''}
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-2 text-[11px] text-muted-foreground">
                    <span>{t.start_date ? formatDate(t.start_date) : '-'} · {t.hours} {tr('Jam', 'Hours')}</span>
                    <span className="font-semibold text-foreground">
                      {t.completed_count}/{t.participant_count} {tr('selesai', 'done')}
                    </span>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}

        {tab === 'trainings' && !isEss && (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tr('Judul Pelatihan', 'Training Title')}</TableHead>
                  <TableHead>{tr('Penyelenggara & Lokasi', 'Provider & Location')}</TableHead>
                  <TableHead>{tr('Jadwal & Durasi', 'Schedule & Hours')}</TableHead>
                  <TableHead>{tr('Peserta', 'Participants')}</TableHead>
                  {isOwnerAdmin && <TableHead className="text-right">{tr('Aksi', 'Action')}</TableHead>}
                </TableRow>
              </TableHeader>
              {loading ? (
                <TableSkeleton rows={5} columns={isOwnerAdmin ? 5 : 4} />
              ) : (
                <TableBody>
                  {trainings.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell>
                        <div className="font-bold text-foreground">{t.title}</div>
                        <Badge variant="info" className="mt-1 text-[10px] uppercase">{t.category}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-foreground">{t.provider || '-'}</div>
                        <div className="text-[11px] text-muted-foreground">{t.location || '-'}</div>
                      </TableCell>
                      <TableCell>
                        <div>{t.start_date ? formatDate(t.start_date) : '-'}</div>
                        <div className="text-[11px] text-muted-foreground">{t.hours} {tr('Jam', 'Hours')}</div>
                      </TableCell>
                      <TableCell>
                        <span className="font-bold text-foreground">{t.completed_count}/{t.participant_count}</span>{' '}
                        <span className="text-muted-foreground">{tr('selesai', 'completed')}</span>
                      </TableCell>
                      {isOwnerAdmin && (
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:bg-destructive/10"
                            onClick={() => handleDeleteTraining(t)}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                  {!trainings.length && (
                    <TableRow>
                      <TableCell colSpan={isOwnerAdmin ? 5 : 4} className="py-10 text-center text-xs text-muted-foreground">
                        {tr('Belum ada program pelatihan.', 'No training programs yet.')}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              )}
            </Table>
          </Card>
        )}

        {tab === 'certifications' && isEss && (
          <div className="space-y-2.5">
            {!certifications.length ? (
              <Card className="border-dashed p-8 text-center text-xs text-muted-foreground">
                {tr('Belum ada data sertifikasi.', 'No certification records yet.')}
              </Card>
            ) : (
              certifications.map((c) => {
                const expired = c.expires_at && c.expires_at < today;
                return (
                  <Card key={c.id} className="space-y-2 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                          <Award size={14} className="shrink-0 text-amber-500" />
                          <span className="truncate">{c.name}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-muted-foreground">{c.issuing_org || '-'}</div>
                      </div>
                      {c.expires_at ? (
                        <Badge variant={expired ? 'destructive' : 'success'} className="shrink-0 text-[10px]">
                          {expired ? tr('Kedaluwarsa', 'Expired') : formatDate(c.expires_at)}
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="shrink-0 text-[10px]">
                          {tr('Seumur hidup', 'No expiry')}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center justify-between border-t border-border pt-2 text-[11px] text-muted-foreground">
                      <span className="font-mono">{c.credential_number || '-'}</span>
                      <div className="flex items-center gap-2">
                        {c.file_key && (
                          <Button type="button" variant="link" size="sm" className="h-auto p-0 text-xs" asChild>
                            <a
                              href={`/api/training/certifications/${c.id}/file?token=${encodeURIComponent(getToken() || '')}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {tr('Berkas', 'File')}
                            </a>
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:bg-destructive/10"
                          onClick={() => handleDeleteCert(c)}
                          aria-label={tr('Hapus', 'Delete')}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        )}

        {tab === 'certifications' && !isEss && (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tr('Karyawan', 'Employee')}</TableHead>
                  <TableHead>{tr('Sertifikat / Lisensi', 'Certificate / License')}</TableHead>
                  <TableHead>{tr('Nomor', 'Credential No.')}</TableHead>
                  <TableHead>{tr('Berlaku s/d', 'Expires')}</TableHead>
                  <TableHead className="text-right">{tr('Aksi', 'Action')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {certifications.map((c) => {
                  const expired = c.expires_at && c.expires_at < today;
                  return (
                    <TableRow key={c.id}>
                      <TableCell>
                        <div className="font-bold text-foreground">{c.full_name}</div>
                        <div className="text-[11px] text-muted-foreground">{c.nik} · {c.department_name || '-'}</div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 font-bold text-foreground">
                          <Award size={13} className="text-amber-500" /> {c.name}
                        </div>
                        <div className="text-[11px] text-muted-foreground">{c.issuing_org || '-'}</div>
                      </TableCell>
                      <TableCell className="font-mono">{c.credential_number || '-'}</TableCell>
                      <TableCell>
                        {c.expires_at ? (
                          <Badge variant={expired ? 'destructive' : 'success'} className="text-[10px]">
                            {formatDate(c.expires_at)} {expired ? `(${tr('Kedaluwarsa', 'Expired')})` : ''}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">{tr('Seumur hidup', 'No expiry')}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-2">
                          {c.file_key && (
                            <Button type="button" variant="link" size="sm" className="h-auto p-0 text-xs" asChild>
                              <a
                                href={`/api/training/certifications/${c.id}/file?token=${encodeURIComponent(getToken() || '')}`}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {tr('Berkas', 'File')}
                              </a>
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:bg-destructive/10"
                            onClick={() => handleDeleteCert(c)}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {!certifications.length && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-xs text-muted-foreground">
                      {tr('Belum ada data sertifikasi.', 'No certification records yet.')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        )}

        {/* New Training Dialog */}
        <Dialog open={showTrnModal} onOpenChange={setShowTrnModal}>
          <DialogContent className="max-w-md p-0">
            <DialogHeader>
              <DialogTitle>{tr('Tambah Program Pelatihan', 'New Training Program')}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSaveTraining} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-6 text-xs">
                <div className="space-y-1">
                  <Label>{tr('Judul *', 'Title *')}</Label>
                  <Input required value={trnTitle} onChange={(e) => setTrnTitle(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>{tr('Kategori', 'Category')}</Label>
                    <Select value={trnCategory} onValueChange={setTrnCategory}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="technical">Technical</SelectItem>
                        <SelectItem value="safety">Safety / K3</SelectItem>
                        <SelectItem value="compliance">Compliance</SelectItem>
                        <SelectItem value="leadership">Leadership</SelectItem>
                        <SelectItem value="soft_skills">Soft Skills</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Penyelenggara', 'Provider')}</Label>
                    <Input value={trnProvider} onChange={(e) => setTrnProvider(e.target.value)} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <Label>{tr('Tanggal', 'Date')}</Label>
                    <DatePicker value={trnStart} onChange={setTrnStart} />
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Durasi (Jam)', 'Hours')}</Label>
                    <Input type="number" value={trnHours} onChange={(e) => setTrnHours(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Lokasi', 'Location')}</Label>
                    <Input value={trnLocation} onChange={(e) => setTrnLocation(e.target.value)} />
                  </div>
                </div>
                {employees.length > 0 && (
                  <div className="space-y-1">
                    <Label>{tr('Pilih Peserta', 'Enroll Employees')}</Label>
                    <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-border bg-muted/20 p-2.5">
                      {employees.map((e) => {
                        const checked = trnEmpIds.includes(e.id);
                        return (
                          <div key={e.id} className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="truncate text-foreground">{e.full_name} ({e.nik})</span>
                            <Switch
                              checked={checked}
                              onCheckedChange={(val) =>
                                setTrnEmpIds((prev) => (val ? [...prev, e.id] : prev.filter((x) => x !== e.id)))
                              }
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter className="bg-muted/30">
                <Button type="button" variant="outline" onClick={() => setShowTrnModal(false)}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button type="submit">{tr('Simpan', 'Save')}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Add Certification Dialog */}
        <Dialog open={showCertModal} onOpenChange={setShowCertModal}>
          <DialogContent className="max-w-md p-0">
            <DialogHeader>
              <DialogTitle>{tr('Tambah Sertifikasi / Lisensi', 'Add Certification / License')}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSaveCert} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-6 text-xs">
                {canManage && employees.length > 0 && (
                  <div className="space-y-1">
                    <Label>{tr('Karyawan', 'Employee')}</Label>
                    <Select
                      value={certEmpId || '__none__'}
                      onValueChange={(v) => setCertEmpId(v === '__none__' ? '' : v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={tr('Pilih karyawan', 'Select employee')} />
                      </SelectTrigger>
                      <SelectContent>
                        {employees.map((e) => (
                          <SelectItem key={e.id} value={e.id}>
                            {e.full_name} ({e.nik})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-1">
                  <Label>{tr('Nama Sertifikat / Lisensi *', 'Certificate / License Name *')}</Label>
                  <Input
                    required
                    value={certName}
                    onChange={(e) => setCertName(e.target.value)}
                    placeholder="e.g. Ahli K3 Umum / Forklift SIO"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>{tr('Lembaga Penerbit', 'Issuing Org')}</Label>
                    <Input value={certOrg} onChange={(e) => setCertOrg(e.target.value)} placeholder="Kemnaker / BNSP" />
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('No. Sertifikat', 'Credential No.')}</Label>
                    <Input value={certNumber} onChange={(e) => setCertNumber(e.target.value)} className="font-mono" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>{tr('Tgl Terbit', 'Issued Date')}</Label>
                    <DatePicker value={certIssued} onChange={setCertIssued} />
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Tgl Kedaluwarsa', 'Expiry Date')}</Label>
                    <DatePicker value={certExpires} onChange={setCertExpires} placeholder={tr('Opsional', 'Optional')} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>{tr('Unggah Sertifikat (PDF/Foto)', 'Upload Certificate (PDF/Image)')}</Label>
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="sm" asChild>
                      <label className="cursor-pointer">
                        <Upload size={13} />
                        <span>{certFileName ? tr('Ganti Berkas', 'Change File') : tr('Pilih Berkas', 'Choose File')}</span>
                        <input
                          type="file"
                          className="hidden"
                          accept="application/pdf,image/*"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              setCertFileName(f.name);
                              setCertFileBase64(await fileToDownscaledDataUrl(f, 1200, 0.8));
                            }
                          }}
                        />
                      </label>
                    </Button>
                    {certFileName && (
                      <span className="truncate text-[11px] text-muted-foreground">{certFileName}</span>
                    )}
                  </div>
                </div>
              </div>
              <DialogFooter className="bg-muted/30">
                <Button type="button" variant="outline" onClick={() => setShowCertModal(false)}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button type="submit">{tr('Simpan', 'Save')}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </EssSubpageShell>
  );
};
