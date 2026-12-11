import React, { useCallback, useEffect, useState } from 'react';
import { Copy, FileDown, FileText, Link2, Loader2, Mail, Send, UserCheck, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE, apiFetch, getToken } from '@/api';
import { useLanguage } from '@/context/LanguageContext';
import { useCompany } from '@/context/CompanyContext';
import { confirmAction } from '@/components/ui/confirm-dialog';
import { buildOfferLetterPdf } from '@/utils/offerLetterPdf';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { RefOption } from './types';

interface InviteFile {
  id: string;
  doc_type: string;
  file_name: string;
  file_size: number;
}

interface Invite {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  status: 'pending' | 'submitted' | 'converted' | 'cancelled';
  expires_at: string;
  submitted_at: string | null;
  employee_id: string | null;
  link: string;
  expired: boolean;
  data: Record<string, string> | null;
  files: InviteFile[];
  created_at: string;
}

interface Props {
  departments: RefOption[];
  branches: RefOption[];
  onConverted: () => void;
}

const today = () => new Date().toISOString().slice(0, 10);

export const OnboardingInvitesSection: React.FC<Props> = ({ departments, branches, onConverted }) => {
  const { tr } = useLanguage();
  const { company } = useCompany();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);

  // create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cTitle, setCTitle] = useState('');
  const [cSend, setCSend] = useState(true);
  const [creating, setCreating] = useState(false);

  // review / convert dialog
  const [review, setReview] = useState<Invite | null>(null);
  const [rTitle, setRTitle] = useState('');
  const [rDept, setRDept] = useState('__none__');
  const [rBranch, setRBranch] = useState('__none__');
  const [rStatus, setRStatus] = useState('probation');
  const [rJoin, setRJoin] = useState(today());
  const [rSalary, setRSalary] = useState('');
  const [rHours, setRHours] = useState('Monday to Friday: 08:30 to 17:30 hour');
  const [converting, setConverting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch('/recruitment/invites');
      setInvites(res.invites || []);
    } catch {
      // keep silent; section is secondary to the main tab
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setCName('');
    setCEmail('');
    setCPhone('');
    setCTitle('');
    setCSend(true);
    setCreateOpen(true);
  };

  const copyLink = (inv: Invite) => {
    navigator.clipboard?.writeText(inv.link);
    toast.success(tr('Tautan formulir disalin.', 'Form link copied.'));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await apiFetch('/recruitment/invites', {
        method: 'POST',
        body: JSON.stringify({
          full_name: cName.trim(),
          email: cEmail.trim(),
          phone: cPhone.trim(),
          job_title: cTitle.trim(),
          send_email: cSend,
        }),
      });
      navigator.clipboard?.writeText(res.link);
      toast.success(
        res.email_queued
          ? tr('Formulir dikirim ke email. Tautan juga disalin.', 'Form emailed. Link copied too.')
          : tr('Tautan formulir dibuat & disalin.', 'Form link created & copied.')
      );
      setCreateOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleResend = async (inv: Invite) => {
    try {
      await apiFetch(`/recruitment/invites/${inv.id}/resend`, { method: 'POST' });
      toast.success(tr('Email dikirim ulang.', 'Email resent.'));
      await load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCancel = async (inv: Invite) => {
    const ok = await confirmAction({
      title: tr('Batalkan formulir?', 'Cancel form?'),
      description: tr(
        `Tautan untuk ${inv.full_name} tidak akan bisa dibuka lagi.`,
        `The link for ${inv.full_name} will stop working.`
      ),
      confirmLabel: tr('Batalkan Formulir', 'Cancel Form'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/recruitment/invites/${inv.id}`, { method: 'DELETE' });
      toast.success(tr('Formulir dibatalkan.', 'Form cancelled.'));
      await load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const openReview = (inv: Invite) => {
    setReview(inv);
    setRTitle(inv.job_title || '');
    setRDept('__none__');
    setRBranch('__none__');
    setRStatus('probation');
    setRJoin(today());
    setRSalary('');
  };

  const openFile = async (inv: Invite, f: InviteFile) => {
    try {
      const token = getToken();
      const res = await fetch(`${API_BASE}/recruitment/invites/${inv.id}/files/${f.id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(tr('Dokumen tidak ditemukan.', 'Document not found.'));
      window.open(URL.createObjectURL(await res.blob()), '_blank');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const downloadOfferLetter = () => {
    if (!review?.data) return;
    const d = review.data;
    const ym = new Date().toISOString().slice(2, 7).replace('-', '');
    const doc = buildOfferLetterPdf({
      companyName: company?.name || 'Company',
      agreementNo: `OFF-${ym}-${String(Math.floor(Math.random() * 90) + 10)}`,
      offerDate: today(),
      candidateName: d.full_name || review.full_name,
      icNumber: d.ktp_number || d.passport_number || '',
      address: d.address || '',
      jobTitle: rTitle.trim() || review.job_title || '',
      startDate: rJoin || today(),
      monthlySalary: Number(rSalary || 0) || 0,
      workingHours: rHours.trim(),
      jobScope: [],
    });
    doc.save(`Offer_Letter_${String(review.full_name).replace(/\s+/g, '_')}.pdf`);
  };

  const handleConvert = async () => {
    if (!review) return;
    setConverting(true);
    try {
      await apiFetch(`/recruitment/invites/${review.id}/convert`, {
        method: 'POST',
        body: JSON.stringify({
          job_title: rTitle.trim(),
          department_id: rDept === '__none__' ? undefined : rDept,
          branch_id: rBranch === '__none__' ? undefined : rBranch,
          employment_status: rStatus,
          join_date: rJoin,
          base_salary: Number(rSalary || 0) || 0,
        }),
      });
      toast.success(tr('Karyawan dibuat & checklist onboarding dimulai.', 'Employee created & onboarding checklist started.'));
      setReview(null);
      await load();
      onConverted();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setConverting(false);
    }
  };

  const statusBadge = (inv: Invite) => {
    if (inv.status === 'converted') return <Badge variant="success" className="text-[10px]">{tr('Jadi Karyawan', 'Employee Created')}</Badge>;
    if (inv.status === 'cancelled') return <Badge variant="secondary" className="text-[10px]">{tr('Dibatalkan', 'Cancelled')}</Badge>;
    if (inv.expired) return <Badge variant="destructive" className="text-[10px]">{tr('Kedaluwarsa', 'Expired')}</Badge>;
    if (inv.status === 'submitted') return <Badge variant="warning" className="text-[10px]">{tr('Siap Ditinjau', 'Ready to Review')}</Badge>;
    return <Badge variant="outline" className="text-[10px]">{tr('Menunggu Diisi', 'Awaiting Response')}</Badge>;
  };

  const active = invites.filter((i) => i.status === 'pending' || i.status === 'submitted');
  const history = invites.filter((i) => i.status === 'converted' || i.status === 'cancelled');
  const visible = showHistory ? [...active, ...history] : active;
  const d = review?.data || {};

  const detail = (label: string, value?: string) => (
    <div className="min-w-0">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="truncate text-xs font-medium text-foreground">{value || '-'}</div>
    </div>
  );

  return (
    <>
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">{tr('Formulir Data Karyawan Baru', 'New Hire Details Forms')}</h3>
              <p className="text-xs text-muted-foreground">
                {tr(
                  'Kirim tautan unik agar karyawan baru mengisi data & dokumen sendiri sebelum kontrak dibuat.',
                  'Send a unique link so new hires fill in their own details & documents before the contract.'
                )}
              </p>
            </div>
            <Button type="button" size="sm" onClick={openCreate}>
              <UserPlus size={14} />
              <span>{tr('Kirim Formulir', 'Send Form')}</span>
            </Button>
          </div>

          {loading ? (
            <div className="flex justify-center py-4">
              <Loader2 size={16} className="animate-spin text-muted-foreground" />
            </div>
          ) : visible.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border py-5 text-center text-xs text-muted-foreground">
              {tr('Belum ada formulir aktif.', 'No active forms.')}
            </p>
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border">
              {visible.map((inv) => (
                <div key={inv.id} className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-foreground">{inv.full_name}</span>
                      {statusBadge(inv)}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {[inv.job_title, inv.email, `${tr('s/d', 'until')} ${inv.expires_at}`].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {inv.status === 'submitted' && !inv.expired && (
                      <Button type="button" size="sm" onClick={() => openReview(inv)}>
                        <UserCheck size={13} />
                        <span>{tr('Tinjau', 'Review')}</span>
                      </Button>
                    )}
                    {(inv.status === 'pending' || inv.status === 'submitted') && (
                      <>
                        <Button type="button" size="sm" variant="outline" onClick={() => copyLink(inv)} title={tr('Salin tautan', 'Copy link')}>
                          <Copy size={13} />
                        </Button>
                        {inv.email && (
                          <Button type="button" size="sm" variant="outline" onClick={() => handleResend(inv)} title={tr('Kirim ulang email', 'Resend email')}>
                            <Mail size={13} />
                          </Button>
                        )}
                        <Button type="button" size="sm" variant="outline" onClick={() => handleCancel(inv)} title={tr('Batalkan', 'Cancel')}>
                          <X size={13} />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              {showHistory
                ? tr('Sembunyikan riwayat', 'Hide history')
                : tr(`Tampilkan riwayat (${history.length})`, `Show history (${history.length})`)}
            </button>
          )}
        </CardContent>
      </Card>

      {/* Create */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleCreate} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{tr('Kirim Formulir Data', 'Send Details Form')}</DialogTitle>
              <DialogDescription>
                {tr(
                  'Karyawan baru akan menerima tautan pribadi untuk mengisi data diri dan mengunggah dokumen.',
                  'The new hire gets a private link to fill in their details and upload documents.'
                )}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 px-6">
              <div className="space-y-1.5">
                <Label>{tr('Nama', 'Name')} *</Label>
                <Input value={cName} onChange={(e) => setCName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>{tr('Posisi', 'Position')}</Label>
                <Input value={cTitle} onChange={(e) => setCTitle(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input type="email" value={cEmail} onChange={(e) => setCEmail(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>{tr('Telepon', 'Phone')}</Label>
                  <Input value={cPhone} onChange={(e) => setCPhone(e.target.value)} />
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                <span className="text-xs text-foreground">{tr('Kirim tautan lewat email', 'Email the link')}</span>
                <Switch checked={cSend && Boolean(cEmail.trim())} disabled={!cEmail.trim()} onCheckedChange={setCSend} />
              </div>
            </div>
            <DialogFooter className="px-6 pb-6">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit" disabled={creating || !cName.trim()}>
                {creating ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                <span>{tr('Buat Tautan', 'Create Link')}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Review & convert */}
      <Dialog open={Boolean(review)} onOpenChange={(o) => !o && setReview(null)}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
          {review && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle>{review.full_name}</DialogTitle>
                <DialogDescription>
                  {tr('Data yang diisi karyawan baru. Periksa, lalu buat karyawan.', 'Details submitted by the new hire. Review, then create the employee.')}
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-2 gap-x-4 gap-y-3 px-6 sm:grid-cols-3">
                {detail(tr('Nama Lengkap', 'Full Name'), d.full_name)}
                {detail(tr('Kewarganegaraan', 'Nationality'), d.nationality)}
                {detail(d.passport_number ? tr('No. Paspor', 'Passport No.') : tr('No. KTP', 'KTP No.'), d.ktp_number || d.passport_number)}
                {detail('NPWP', d.npwp_number)}
                {detail(tr('Tanggal Lahir', 'Date of Birth'), d.date_of_birth)}
                {detail(tr('Tempat Lahir', 'Place of Birth'), d.place_of_birth)}
                {detail(tr('Jenis Kelamin', 'Gender'), d.gender)}
                {detail(tr('Status Pernikahan', 'Marital Status'), d.marital_status)}
                {detail(tr('Tanggungan', 'Dependents'), d.dependents)}
                {detail(tr('Telepon', 'Phone'), d.phone)}
                {detail('Email', d.personal_email)}
                {detail(tr('Bank', 'Bank'), [d.bank_name, d.bank_account_number].filter(Boolean).join(' · '))}
                {detail(tr('Pemilik Rekening', 'Account Holder'), d.bank_account_holder)}
                <div className="col-span-2 sm:col-span-3">{detail(tr('Alamat', 'Address'), d.address)}</div>
              </div>

              {review.files.length > 0 && (
                <div className="flex flex-wrap gap-2 px-6">
                  {review.files.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => openFile(review, f)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/30 px-2.5 py-1 text-xs hover:bg-muted"
                    >
                      <FileText size={12} />
                      <span className="uppercase text-muted-foreground">{f.doc_type}</span>
                      <span className="max-w-[140px] truncate">{f.file_name}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-3 border-t border-border px-6 pt-4">
                <p className="text-xs font-semibold text-foreground">{tr('Detail Pekerjaan', 'Employment Details')}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>{tr('Posisi', 'Position')} *</Label>
                    <Input value={rTitle} onChange={(e) => setRTitle(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{tr('Status Kepegawaian', 'Employment Status')}</Label>
                    <Select value={rStatus} onValueChange={setRStatus}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="probation">Probation</SelectItem>
                        <SelectItem value="PKWT">PKWT</SelectItem>
                        <SelectItem value="PKWTT">PKWTT</SelectItem>
                        <SelectItem value="intern">{tr('Magang', 'Intern')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>{tr('Departemen', 'Department')}</Label>
                    <Select value={rDept} onValueChange={setRDept}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">{tr('Default', 'Default')}</SelectItem>
                        {departments.map((x) => (
                          <SelectItem key={x.id} value={x.id}>
                            {x.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>{tr('Cabang', 'Branch')}</Label>
                    <Select value={rBranch} onValueChange={setRBranch}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">{tr('Default', 'Default')}</SelectItem>
                        {branches.map((x) => (
                          <SelectItem key={x.id} value={x.id}>
                            {x.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>{tr('Tanggal Mulai', 'Start Date')}</Label>
                    <DatePicker value={rJoin} onChange={setRJoin} placeholder={tr('Pilih tanggal', 'Pick date')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{tr('Gaji Pokok / bulan (Rp)', 'Monthly Base Salary (IDR)')}</Label>
                    <Input type="number" min={0} value={rSalary} onChange={(e) => setRSalary(e.target.value)} />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>{tr('Jam Kerja Resmi (untuk surat kontrak)', 'Official Working Hours (for contract)')}</Label>
                    <Input value={rHours} onChange={(e) => setRHours(e.target.value)} />
                  </div>
                </div>
              </div>

              <DialogFooter className="px-6 pb-6">
                <Button type="button" variant="outline" onClick={downloadOfferLetter} disabled={!rTitle.trim()}>
                  <FileDown size={14} />
                  <span>{tr('Unduh Offer Letter (PDF)', 'Download Offer Letter (PDF)')}</span>
                </Button>
                <Button type="button" onClick={handleConvert} disabled={converting || !rTitle.trim()}>
                  {converting ? <Loader2 size={14} className="animate-spin" /> : <Link2 size={14} />}
                  <span>{tr('Buat Karyawan', 'Create Employee')}</span>
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
