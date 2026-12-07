import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Mail,
  Phone,
  Briefcase,
  Calendar,
  Clock,
  ShieldCheck,
  CreditCard,
  FileText,
  Wallet,
  Receipt,
  RefreshCw,
  UserCircle,
  AlertTriangle,
  Camera,
  Trash2,
  IdCard,
  Edit,
} from 'lucide-react';
import { apiFetch, getToken } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { PageSkeleton } from '../components/Skeleton';
import { fileToDownscaledDataUrl } from '../utils/image';
import { EmployeeIdCardModal } from '../components/EmployeeIdCardModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const Section: React.FC<{ title: string; icon: React.ElementType; children: React.ReactNode; action?: React.ReactNode }> = ({
  title,
  icon: Icon,
  children,
  action,
}) => (
  <Card className="overflow-hidden">
    <CardHeader className="flex-row items-center justify-between gap-2 space-y-0 border-b border-border px-5 py-3.5">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-muted text-muted-foreground">
          <Icon size={15} />
        </span>
        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</CardTitle>
      </div>
      {action}
    </CardHeader>
    <CardContent className="p-5">{children}</CardContent>
  </Card>
);

const Field: React.FC<{ label: string; value?: React.ReactNode; mono?: boolean; className?: string }> = ({
  label,
  value,
  mono,
  className = '',
}) => (
  <div className={className}>
    <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
    <dd className={`mt-0.5 text-xs font-semibold text-foreground ${mono ? 'font-mono' : ''}`}>
      {value === undefined || value === null || value === '' ? '-' : value}
    </dd>
  </div>
);

const statusVariant = (status?: string): BadgeProps['variant'] => {
  switch (status) {
    case 'paid':
    case 'approved':
    case 'present':
      return 'success';
    case 'calculated':
    case 'locked':
      return 'info';
    case 'rejected':
    case 'late':
      return 'destructive';
    case 'pending':
    case 'early_leave':
      return 'warning';
    default:
      return 'secondary';
  }
};

export const HREmployeeDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isOwnerAdmin, isFinance } = useAuth();
  const { t, tr, formatDate, formatCurrency } = useLanguage();

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showIdCard, setShowIdCard] = useState(false);
  const photoInputRef = React.useRef<HTMLInputElement>(null);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !id) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await fileToDownscaledDataUrl(file, 512, 0.78);
      const res = await apiFetch(`/employees/${id}/photo`, {
        method: 'PUT',
        body: JSON.stringify({ photo_base64: dataUrl }),
      });
      setData((prev: any) =>
        prev ? { ...prev, employee: { ...prev.employee, photo_url: res.photo_url } } : prev
      );
    } catch (err: any) {
      toast.error(err.message || tr('Gagal mengunggah foto.', 'Failed to upload photo.'));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!id) return;
    setUploadingPhoto(true);
    try {
      await apiFetch(`/employees/${id}/photo`, { method: 'DELETE' });
      setData((prev: any) =>
        prev ? { ...prev, employee: { ...prev.employee, photo_url: null } } : prev
      );
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menghapus foto.', 'Failed to remove photo.'));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch(`/employees/${id}/profile`);
      setData(res);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  if (loading) return <PageSkeleton cards={4} rows={8} />;
  if (error) {
    return (
      <Card className="border-destructive/30">
        <CardContent className="p-8 text-center space-y-3">
          <AlertTriangle className="mx-auto text-destructive" size={28} />
          <p className="text-sm font-semibold text-destructive">{error}</p>
          <Button variant="outline" onClick={() => navigate('/employees')}>
            <ArrowLeft className="h-4 w-4" />
            <span>{tr('Kembali ke Daftar Karyawan', 'Back to Employee List')}</span>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const emp = data.employee;
  const canSeeMoney = data.canSeeMoney;
  const initials = (emp.full_name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w: string) => w[0])
    .join('')
    .toUpperCase();

  const totalAllowances = Number(emp.fixed_allowances || 0);
  const annualLeave = (data.leaveBalances || []).find((b: any) => b.leave_type_code === 'annual');

  return (
    <div className="space-y-5">
      {/* Identity Header Card */}
      <Card>
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => navigate('/employees')}
                title={tr('Kembali ke Daftar Karyawan', 'Back to Employees')}
                aria-label={tr('Kembali ke Daftar Karyawan', 'Back to Employees')}
                className="shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>

              <div className="relative shrink-0">
                <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted text-lg font-bold text-foreground">
                  {emp.photo_url ? (
                    <img
                      src={`${emp.photo_url}&token=${encodeURIComponent(getToken() || '')}`}
                      alt={emp.full_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </div>
                {isOwnerAdmin && (
                  <>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePhotoSelect}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={uploadingPhoto}
                      onClick={() => photoInputRef.current?.click()}
                      title={tr('Ubah Foto Profil', 'Change Profile Photo')}
                      className="absolute -bottom-1.5 -right-1.5 h-6 w-6 rounded-full"
                    >
                      <Camera size={11} />
                    </Button>
                    {emp.photo_url && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        disabled={uploadingPhoto}
                        onClick={handleRemovePhoto}
                        title={tr('Hapus Foto', 'Remove Photo')}
                        className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full"
                      >
                        <Trash2 size={10} />
                      </Button>
                    )}
                  </>
                )}
              </div>

              <div className="min-w-0">
                <h1 className="truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {emp.full_name}
                </h1>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  <span className="font-mono">{emp.nik}</span> · {emp.job_title}
                  {emp.department_name ? ` · ${emp.department_name}` : ''}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Badge variant="secondary" className="text-[10px] uppercase">
                    {emp.employment_status}
                  </Badge>
                  <Badge variant="outline" className="text-[10px] uppercase">
                    {emp.lifecycle_status}
                  </Badge>
                  <Badge variant="outline" className="text-[10px] font-mono">
                    {emp.ptkp_status}
                  </Badge>
                  {emp.user_role && (
                    <Badge variant="outline" className="text-[10px]">
                      {tr('Peran', 'Role')}: {emp.user_role}
                    </Badge>
                  )}
                  {emp.level_name && (
                    <Badge variant="default" className="text-[10px]">
                      {emp.level_code} · {emp.level_name}
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {emp.company_email && (
                <Button variant="outline" size="sm" asChild>
                  <a href={`mailto:${emp.company_email}`}>
                    <Mail size={13} />
                    <span className="max-w-[180px] truncate">{emp.company_email}</span>
                  </a>
                </Button>
              )}
              {emp.phone && (
                <Button variant="outline" size="sm" asChild>
                  <a href={`tel:${emp.phone}`}>
                    <Phone size={13} />
                    <span>{emp.phone}</span>
                  </a>
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setShowIdCard(true)}>
                <IdCard size={13} />
                <span>{tr('Kartu ID', 'ID Card')}</span>
              </Button>
              {isOwnerAdmin && (
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/employees/${emp.id}/edit`}>
                    <Edit size={13} />
                    <span>{tr('Edit', 'Edit')}</span>
                  </Link>
                </Button>
              )}
              <Button size="sm" onClick={() => load(true)}>
                <RefreshCw size={13} />
                <span>{tr('Muat Ulang', 'Refresh')}</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick stats */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] font-medium text-muted-foreground">{t.employees.baseSalary}</span>
            <div className="mt-1 truncate font-mono text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {canSeeMoney ? formatCurrency(emp.base_salary) : '•••••'}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] font-medium text-muted-foreground">{t.employees.fixedAllowances}</span>
            <div className="mt-1 truncate font-mono text-lg font-bold tabular-nums text-foreground">
              {canSeeMoney ? formatCurrency(totalAllowances) : '•••••'}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] font-medium text-muted-foreground">{tr('Sisa Cuti Tahunan', 'Annual Leave Left')}</span>
            <div className="mt-1 text-lg font-bold tabular-nums text-foreground">
              {annualLeave ? `${annualLeave.remaining_days} / ${annualLeave.total_entitled}` : '-'}
              {annualLeave && <span className="ml-1 text-[10px] font-medium text-muted-foreground">{tr('hari', 'days')}</span>}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] font-medium text-muted-foreground">{tr('Masa Kerja', 'Tenure')}</span>
            <div className="mt-1 text-lg font-bold text-foreground">
              {(() => {
                if (!emp.join_date) return '-';
                const join = new Date(`${emp.join_date}T00:00:00`);
                const now = new Date();
                let months = (now.getFullYear() - join.getFullYear()) * 12 + (now.getMonth() - join.getMonth());
                if (now.getDate() < join.getDate()) months -= 1;
                if (months < 0) return '-';
                const y = Math.floor(months / 12);
                const m = months % 12;
                return y > 0 ? `${y}${tr('th', 'y')} ${m}${tr('bln', 'm')}` : `${m}${tr('bln', 'm')}`;
              })()}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Personal / identity */}
        <Section title={tr('Data Pribadi', 'Personal Data')} icon={UserCircle}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Field label={tr('Kewarganegaraan', 'Nationality')} value={emp.is_foreign_worker ? `TKA (${emp.nationality || 'WNA'})` : 'WNI'} />
            <Field label={tr('Jenis Kelamin', 'Gender')} value={emp.gender === 'male' ? tr('Laki-laki', 'Male') : emp.gender === 'female' ? tr('Perempuan', 'Female') : emp.gender} />
            <Field label={tr('Tempat Lahir', 'Place of Birth')} value={emp.place_of_birth} />
            <Field label={tr('Tanggal Lahir', 'Date of Birth')} value={emp.date_of_birth ? formatDate(emp.date_of_birth) : '-'} />
            <Field label={tr('Agama', 'Religion')} value={emp.religion} />
            <Field label={tr('Status Pernikahan', 'Marital Status')} value={emp.marital_status} />
            <Field label={tr('Nomor KTP', 'KTP Number')} value={emp.ktp_number} mono />
            <Field label="NPWP" value={emp.npwp_number} mono />
            {emp.is_foreign_worker === 1 && (
              <>
                <Field label={tr('Nomor Paspor', 'Passport Number')} value={emp.passport_number} mono />
                <Field label={tr('Masa Berlaku Paspor', 'Passport Expiry')} value={emp.passport_expiry_date} />
                <Field label={tr('KITAS / KITAP', 'KITAS / KITAP')} value={emp.kitas_kitap_number} mono />
              </>
            )}
            <Field label={tr('Alamat Domisili', 'Domicile Address')} value={emp.address} className="col-span-2" />
            <Field label={tr('Email Pribadi', 'Personal Email')} value={emp.personal_email} className="col-span-2" />
          </dl>
        </Section>

        {/* Employment */}
        <Section title={tr('Data Kepegawaian', 'Employment Data')} icon={Briefcase}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Field label={tr('Departemen', 'Department')} value={emp.department_name} />
            <Field label={tr('Cabang', 'Branch')} value={emp.branch_name} />
            <Field label={tr('Atasan Langsung', 'Direct Manager')} value={emp.manager_name} />
            <Field
              label={tr('Level Karyawan', 'Employee Level')}
              value={emp.level_name ? `${emp.level_code} · ${emp.level_name} (Rank ${emp.level_rank})` : '-'}
            />
            <div className="col-span-2 flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
              <div>
                <div className="text-[11px] font-medium text-muted-foreground">{tr('Perangkat Terikat', 'Bound Mobile Device')}</div>
                <div className="text-xs font-semibold text-foreground">
                  {emp.bound_device_id
                    ? emp.bound_device_label || emp.bound_device_id
                    : tr('Belum ada perangkat terikat (otomatis terikat saat presensi)', 'No device bound yet (auto-binds on first clock-in)')}
                </div>
              </div>
              {emp.bound_device_id && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={async () => {
                    await apiFetch(`/employees/${emp.id}/unbind-device`, { method: 'POST' });
                    window.location.reload();
                  }}
                >
                  {tr('Reset Perangkat', 'Unbind Device')}
                </Button>
              )}
            </div>
            <Field label={tr('Status Kepegawaian', 'Employment Status')} value={`${emp.employment_status} (${emp.lifecycle_status})`} />
            <Field label={t.employees.joinDate} value={emp.join_date ? formatDate(emp.join_date) : '-'} />
            <Field label={tr('Awal Kontrak', 'Contract Start')} value={emp.contract_start_date ? formatDate(emp.contract_start_date) : '-'} />
            <Field label={t.employees.contractEnd} value={emp.contract_end_date ? formatDate(emp.contract_end_date) : '-'} />
            <Field label={tr('Tanggal Resign', 'Resignation Date')} value={emp.resignation_date ? formatDate(emp.resignation_date) : '-'} />
            <Field label={tr('Hari Kerja Terakhir', 'Last Working Date')} value={emp.last_working_date ? formatDate(emp.last_working_date) : '-'} />
            <Field
              label={tr('Pola Shift', 'Shift Pattern')}
              value={
                emp.shift_name
                  ? `${emp.shift_name} (${String(emp.shift_start).slice(0, 5)} - ${String(emp.shift_end).slice(0, 5)})`
                  : `${tr('Jam Kantor Normal', 'Normal Office Hours')} (08:30 - 17:30)`
              }
            />
          </dl>
        </Section>

        {/* Payroll & statutory */}
        <Section title={tr('Payroll & Kepatuhan', 'Payroll & Statutory')} icon={ShieldCheck}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Field label={t.employees.baseSalary} value={canSeeMoney ? formatCurrency(emp.base_salary) : '•••••'} mono />
            <Field label={t.employees.fixedAllowances} value={canSeeMoney ? formatCurrency(totalAllowances) : '•••••'} mono />
            <Field label={tr('Status PTKP', 'PTKP Status')} value={emp.ptkp_status} />
            <Field
              label={tr('Skema PPh 21', 'PPh 21 Scheme')}
              value={emp.pays_own_tax || emp.tax_scheme === 'self_paid' ? tr('Disetor Sendiri (Mandiri)', 'Self-Paid') : tr('Dipotong Perusahaan (TER)', 'Withheld by Company (TER)')}
            />
            <Field
              label={t.employees.bpjsKes}
              value={emp.has_bpjs_kes === 0 ? tr('Tidak Ikut', 'Not Enrolled') : emp.bpjs_kesehatan_number || tr('Terdaftar', 'Registered')}
            />
            <Field
              label={t.employees.bpjsTk}
              value={emp.has_bpjs_tk === 0 || !emp.has_bpjs_tk ? tr('Tidak Ikut', 'Not Enrolled') : emp.bpjs_tk_number || tr('Terdaftar', 'Registered')}
            />
            <Field label={tr('Basis Upah BPJS', 'BPJS Wage Basis')} value={emp.bpjs_wage_basis ? formatCurrency(emp.bpjs_wage_basis) : '-'} />
            <Field label={tr('Dikecualikan dari Payroll', 'Excluded from Payroll')} value={emp.exclude_from_payroll ? tr('Ya', 'Yes') : tr('Tidak', 'No')} />
          </dl>

          <div className="mt-4 rounded-xl border border-border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              <CreditCard size={12} /> {tr('Rekening Payroll', 'Payroll Bank Account')}
            </div>
            {canSeeMoney ? (
              <>
                <div className="mt-1 text-xs font-semibold text-foreground">
                  {emp.bank_name || '-'} · <span className="font-mono">{emp.bank_account_number || '-'}</span>
                </div>
                <div className="text-[11px] text-muted-foreground">{emp.bank_account_holder || '-'}</div>
                {(emp.bank_branch_name || emp.bank_swift_code) && (
                  <div className="mt-1 text-[10px] text-muted-foreground">
                    {emp.bank_branch_name || ''} {emp.bank_swift_code ? `· SWIFT ${emp.bank_swift_code}` : ''}
                  </div>
                )}
              </>
            ) : (
              <div className="mt-1 flex items-start gap-1.5 text-[11px] text-muted-foreground">
                <ShieldCheck size={13} className="mt-0.5 shrink-0" />
                <span>
                  {tr(
                    'Data rekening disembunyikan. Hanya Admin dan Finance yang dapat melihat nomor rekening payroll.',
                    'Bank details are hidden. Only Admin and Finance can view payroll account numbers.'
                  )}
                </span>
              </div>
            )}
          </div>

          {emp.fixed_allowances_detail && emp.fixed_allowances_detail !== '[]' && (
            <div className="mt-3">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                {tr('Rincian Tunjangan Tetap', 'Fixed Allowance Breakdown')}
              </div>
              <ul className="mt-1 space-y-1">
                {(() => {
                  try {
                    const items = JSON.parse(emp.fixed_allowances_detail);
                    if (!Array.isArray(items) || items.length === 0) return <li className="text-[11px] text-muted-foreground">-</li>;
                    return items.map((it: any, i: number) => (
                      <li key={i} className="flex items-center justify-between rounded-lg bg-muted/40 px-2.5 py-1.5 text-[11px]">
                        <span className="text-muted-foreground">{it.name}</span>
                        <span className="font-mono font-semibold tabular-nums text-foreground">{canSeeMoney ? formatCurrency(it.amount) : '•••••'}</span>
                      </li>
                    ));
                  } catch {
                    return <li className="text-[11px] text-muted-foreground">-</li>;
                  }
                })()}
              </ul>
            </div>
          )}
        </Section>

        {/* Leave balances */}
        <Section title={`${tr('Saldo Cuti', 'Leave Balances')} ${new Date().getFullYear()}`} icon={Calendar}>
          {data.leaveBalances.length === 0 ? (
            <p className="text-xs text-muted-foreground">{tr('Belum ada saldo cuti.', 'No leave balances yet.')}</p>
          ) : (
            <div className="space-y-3">
              {data.leaveBalances.map((b: any) => {
                const pct = b.total_entitled > 0 ? Math.min(100, (b.remaining_days / b.total_entitled) * 100) : 0;
                return (
                  <div key={b.id}>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-foreground">{b.leave_type_name}</span>
                      <span className="tabular-nums text-muted-foreground">
                        <span className="font-bold text-foreground">{b.remaining_days}</span> / {b.total_entitled}
                        <span className="ml-1">({tr('terpakai', 'used')} {b.used_days})</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Section>
      </div>

      {/* Payroll history */}
      <Section
        title={tr('Riwayat Payroll', 'Payroll History')}
        icon={Wallet}
        action={
          <Button variant="link" size="sm" asChild className="h-auto p-0 text-xs">
            <Link to="/payroll">{tr('Buka Payroll', 'Open Payroll')}</Link>
          </Button>
        }
      >
        {data.payrollHistory.length === 0 ? (
          <p className="text-xs text-muted-foreground">{tr('Belum ada riwayat payroll.', 'No payroll history yet.')}</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tr('Periode', 'Period')}</TableHead>
                  <TableHead>{tr('Status', 'Status')}</TableHead>
                  <TableHead className="text-center">{tr('Hari', 'Days')}</TableHead>
                  {canSeeMoney && <TableHead className="text-right">{t.payroll.grossEarnings}</TableHead>}
                  {canSeeMoney && <TableHead className="text-right">{t.payroll.totalDeductions}</TableHead>}
                  {canSeeMoney && <TableHead className="text-right">{t.payroll.takeHomePay}</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.payrollHistory.map((p: any) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="font-semibold text-foreground">{p.period_title}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {formatDate(p.period_start)} → {formatDate(p.period_end)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(p.run_status)} className="text-[10px]">
                        {p.run_status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center tabular-nums text-muted-foreground">
                      {p.days_worked ?? '-'} / {p.expected_working_days ?? '-'}
                    </TableCell>
                    {canSeeMoney && (
                      <TableCell className="text-right font-mono tabular-nums text-foreground">{formatCurrency(p.gross_earnings)}</TableCell>
                    )}
                    {canSeeMoney && (
                      <TableCell className="text-right font-mono tabular-nums text-destructive">{formatCurrency(p.total_deductions)}</TableCell>
                    )}
                    {canSeeMoney && (
                      <TableCell className="text-right font-mono font-bold tabular-nums text-foreground">
                        {formatCurrency(p.take_home_pay)}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Kasbon */}
        <Section title={tr('Kasbon / Pinjaman', 'Cash Advances')} icon={Receipt}>
          {data.kasbon.length === 0 ? (
            <p className="text-xs text-muted-foreground">{tr('Tidak ada kasbon aktif.', 'No cash advances.')}</p>
          ) : (
            <div className="space-y-2">
              {data.kasbon.map((k: any) => (
                <div key={k.id} className="rounded-xl border border-border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-foreground">{k.reason}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {formatDate(k.created_at)} · {k.total_instalments}× {tr('cicilan', 'installments')}
                      </div>
                    </div>
                    <Badge variant={statusVariant(k.status)} className="shrink-0 text-[10px]">
                      {k.status}
                    </Badge>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">
                      {tr('Sisa', 'Remaining')}:{' '}
                      <span className="font-mono font-semibold tabular-nums text-foreground">{canSeeMoney ? formatCurrency(k.remaining_amount) : '•••••'}</span>
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {tr('Dari', 'of')} {canSeeMoney ? formatCurrency(k.amount) : '•••••'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>

        {/* Claims */}
        <Section title={tr('Klaim Biaya', 'Expense Claims')} icon={Receipt}>
          {data.claims.length === 0 ? (
            <p className="text-xs text-muted-foreground">{tr('Tidak ada klaim biaya.', 'No expense claims.')}</p>
          ) : (
            <div className="space-y-2">
              {data.claims.map((cl: any) => (
                <div key={cl.id} className="flex items-start justify-between gap-2 rounded-xl border border-border p-3">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-foreground">{cl.description}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {cl.category} · {formatDate(cl.expense_date || cl.created_at)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-xs font-bold tabular-nums text-foreground">{formatCurrency(cl.amount)}</div>
                    <Badge variant={statusVariant(cl.status)} className="mt-1 text-[10px]">
                      {cl.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>

        {/* Recent attendance */}
        <Section title={tr('Presensi Terakhir', 'Recent Attendance')} icon={Clock}>
          {data.recentAttendance.length === 0 ? (
            <p className="text-xs text-muted-foreground">{tr('Belum ada data presensi.', 'No attendance records yet.')}</p>
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
              {data.recentAttendance.map((a: any) => {
                const inStr = a.clock_in_time ? String(a.clock_in_time).slice(0, 5) : '--:--';
                const outStr = a.clock_out_time ? String(a.clock_out_time).slice(0, 5) : '--:--';
                const statusLabel =
                  a.status === 'present'
                    ? tr('Tepat', 'On Time')
                    : a.status === 'late'
                      ? tr('Telat', 'Late')
                      : a.status === 'early_leave'
                        ? tr('Pulang Awal', 'Early')
                        : String(a.status || '-');
                return (
                  <div
                    key={a.date}
                    className="grid grid-cols-[1fr_112px_78px] items-center gap-2 px-3 py-2 text-[11px] hover:bg-muted/40"
                  >
                    <span className="font-medium text-foreground truncate">{formatDate(a.date)}</span>
                    <span className="font-mono tabular-nums text-muted-foreground text-center">
                      {inStr} → {outStr}
                    </span>
                    <div className="flex justify-end">
                      <Badge variant={statusVariant(a.status)} className="text-[10px] whitespace-nowrap">
                        {statusLabel}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Section>

        {/* Documents */}
        <Section title={tr('Dokumen Karyawan', 'Employee Documents')} icon={FileText}>
          {!(isOwnerAdmin || isFinance) ? (
            <p className="text-xs text-muted-foreground">{tr('Hanya admin yang dapat melihat dokumen.', 'Only admins can view documents.')}</p>
          ) : data.documents.length === 0 ? (
            <p className="text-xs text-muted-foreground">{tr('Belum ada dokumen yang diunggah.', 'No documents uploaded yet.')}</p>
          ) : (
            <div className="space-y-1.5">
              {data.documents.map((doc: any) => (
                <a
                  key={doc.id}
                  href={`/api/employees/${emp.id}/documents/${doc.id}?token=${getToken()}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-[11px] transition hover:bg-muted/40"
                >
                  <span className="min-w-0 truncate font-medium text-foreground">
                    {doc.file_name}
                    <span className="ml-1 font-normal text-muted-foreground">· {doc.document_type}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-primary">{tr('Lihat', 'View')}</span>
                </a>
              ))}
            </div>
          )}
        </Section>
      </div>

      <EmployeeIdCardModal
        isOpen={showIdCard}
        onClose={() => setShowIdCard(false)}
        employee={emp}
        canEdit={isOwnerAdmin}
        onLinksUpdated={(cardBio, cardLinks) =>
          setData((prev: any) =>
            prev ? { ...prev, employee: { ...prev.employee, card_bio: cardBio, card_links: cardLinks } } : prev
          )
        }
      />
    </div>
  );
};
