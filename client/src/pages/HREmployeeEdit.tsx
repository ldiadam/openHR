import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageSkeleton } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiFetch, apiFetchMeta, invalidateApiMeta } from '../api';
import { BANK_DIRECTORY, getBankPrefill } from '../utils/banks';

const RELIGION_OPTIONS = [
  'Islam',
  'Kristen Protestan',
  'Katolik',
  'Hindu',
  'Buddha',
  'Khonghucu',
  'Lainnya',
];

const MARITAL_OPTIONS = [
  { value: 'single', label: 'Lajang (Belum Menikah)', labelEn: 'Single (Never Married)' },
  { value: 'married', label: 'Menikah', labelEn: 'Married' },
  { value: 'widowed', label: 'Duda / Janda (Cerai Mati)', labelEn: 'Widowed (Death of Spouse)' },
  { value: 'divorced', label: 'Cerai Hidup', labelEn: 'Divorced' },
];

const RELIGION_LABEL_EN: Record<string, string> = {
  Islam: 'Islam',
  'Kristen Protestan': 'Protestant Christian',
  Katolik: 'Catholic',
  Hindu: 'Hindu',
  Buddha: 'Buddhist',
  Khonghucu: 'Confucian',
  Lainnya: 'Other',
};

function withBankPrefill(emp: any) {
  const prefill = getBankPrefill(emp?.bank_name);
  if (!prefill) return { ...emp };
  return {
    ...emp,
    bank_swift_code: emp.bank_swift_code || prefill.bank_swift_code,
    bank_branch_name: emp.bank_branch_name || prefill.bank_branch_name,
    bank_branch_code: emp.bank_branch_code || prefill.bank_branch_code,
    bank_branch_address: emp.bank_branch_address || prefill.bank_branch_address,
  };
}

export const HREmployeeEdit: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { isOwnerAdmin } = useAuth();
  const { tr, formatCurrency } = useLanguage();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingEmp, setEditingEmp] = useState<any>(null);

  const [employees, setEmployees] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [shiftPatterns, setShiftPatterns] = useState<any[]>([]);
  const [levels, setLevels] = useState<any[]>([]);

  const [severanceResult, setSeveranceResult] = useState<any>(null);
  const [calculatingSeverance, setCalculatingSeverance] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [empRes, deptRes, branchRes, spRes, lvlRes] = await Promise.all([
          apiFetch('/employees'),
          apiFetchMeta('/settings/departments'),
          apiFetchMeta('/settings/branches'),
          apiFetchMeta('/shifts/patterns'),
          apiFetchMeta('/levels').catch(() => ({ levels: [] })),
        ]);
        const empList = empRes.employees || [];
        setEmployees(empList);
        setDepartments(deptRes.departments || []);
        setBranches(branchRes.branches || []);
        setShiftPatterns(spRes.patterns || []);
        setLevels(lvlRes.levels || []);

        const matched = empList.find((e: any) => String(e.id) === String(id));
        if (matched) {
          setEditingEmp(withBankPrefill(matched));
        } else {
          const singleRes = await apiFetch(`/employees/${id}`);
          const emp = singleRes.employee || singleRes;
          if (!emp?.id) throw new Error(tr('Karyawan tidak ditemukan.', 'Employee not found.'));
          setEditingEmp(withBankPrefill(emp));
        }
      } catch (err: any) {
        setError(err.message || tr('Gagal memuat data karyawan.', 'Failed to load employee data.'));
      } finally {
        setLoading(false);
      }
    };
    if (id) load();
  }, [id]);

  const handleCalcSeverance = async () => {
    if (!editingEmp?.id) return;
    setCalculatingSeverance(true);
    setError(null);
    try {
      const query = editingEmp.last_working_date ? `?last_working_date=${editingEmp.last_working_date}` : '';
      const res = await apiFetch(`/employees/${editingEmp.id}/severance${query}`);
      setSeveranceResult(res);
    } catch (err: any) {
      setError(err.message || tr('Gagal menghitung pesangon', 'Failed to calculate severance'));
    } finally {
      setCalculatingSeverance(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmp) return;
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch<any>(`/employees/${editingEmp.id}`, {
        method: 'PUT',
        body: JSON.stringify(editingEmp),
      });
      invalidateApiMeta('/employees');
      navigate('/employees', {
        state: {
          successMessage: res.message || tr('Data karyawan berhasil diperbarui', 'Employee data updated successfully'),
        },
      });
    } catch (err: any) {
      setError(err.message || tr('Gagal memperbarui data karyawan', 'Failed to update employee data'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageSkeleton cards={0} rows={6} />;

  if (!editingEmp) {
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error || tr('Data karyawan tidak ditemukan.', 'Employee not found.')}</span>
        </div>
        <Button variant="outline" asChild>
          <Link to="/employees">{tr('Kembali', 'Back')}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Page Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {tr('Edit Data Karyawan', 'Edit Employee Data')}
        </h1>
        <p className="text-xs text-muted-foreground font-mono">
          NIK: {editingEmp.nik} • {editingEmp.full_name}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1 font-medium">{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. Personal Data & Identity */}
        <Card>
          <CardHeader>
            <CardTitle>{tr('1. Data Pribadi & Identitas Karyawan', '1. Personal Data & Employee Identity')}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>{tr('NIK (Nomor Induk Karyawan) *', 'NIK (Employee ID Number) *')}</Label>
              <Input
                type="text"
                required
                value={editingEmp.nik || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, nik: e.target.value })}
                className="font-mono"
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Nama Lengkap *', 'Full Name *')}</Label>
              <Input
                type="text"
                required
                value={editingEmp.full_name || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, full_name: e.target.value })}
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Jenis Kelamin *', 'Gender *')}</Label>
              <Select
                value={editingEmp.gender || 'male'}
                onValueChange={(v) => setEditingEmp({ ...editingEmp, gender: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">{tr('Laki-laki (Pria)', 'Male')}</SelectItem>
                  <SelectItem value="female">{tr('Perempuan (Wanita)', 'Female')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Status Pernikahan *', 'Marital Status *')}</Label>
              <Select
                value={editingEmp.marital_status || 'single'}
                onValueChange={(v) => setEditingEmp({ ...editingEmp, marital_status: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MARITAL_OPTIONS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>{tr(m.label, m.labelEn)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Tempat Lahir *', 'Place of Birth *')}</Label>
              <Input
                type="text"
                required
                value={editingEmp.place_of_birth || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, place_of_birth: e.target.value })}
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Tanggal Lahir *', 'Date of Birth *')}</Label>
              <DatePicker
                required
                value={editingEmp.date_of_birth || ''}
                onChange={(v) => setEditingEmp({ ...editingEmp, date_of_birth: v })}
                fromYear={1950}
                toYear={new Date().getFullYear()}
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Agama *', 'Religion *')}</Label>
              <Select
                value={editingEmp.religion || 'Islam'}
                onValueChange={(v) => setEditingEmp({ ...editingEmp, religion: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {RELIGION_OPTIONS.map((r) => (
                    <SelectItem key={r} value={r}>{tr(r, RELIGION_LABEL_EN[r] ?? r)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Status PTKP (Pajak) *', 'PTKP Status (Tax) *')}</Label>
              <Select
                value={editingEmp.ptkp_status || 'TK/0'}
                onValueChange={(v) => setEditingEmp({ ...editingEmp, ptkp_status: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="TK/0">{tr('TK/0 (Lajang tanpa tanggungan - TER A)', 'TK/0 (Single, no dependents - TER A)')}</SelectItem>
                  <SelectItem value="TK/1">{tr('TK/1 (Lajang 1 tanggungan - TER A)', 'TK/1 (Single, 1 dependent - TER A)')}</SelectItem>
                  <SelectItem value="K/0">{tr('K/0 (Menikah tanpa tanggungan - TER A)', 'K/0 (Married, no dependents - TER A)')}</SelectItem>
                  <SelectItem value="K/1">{tr('K/1 (Menikah 1 tanggungan - TER B)', 'K/1 (Married, 1 dependent - TER B)')}</SelectItem>
                  <SelectItem value="K/2">{tr('K/2 (Menikah 2 tanggungan - TER B)', 'K/2 (Married, 2 dependents - TER B)')}</SelectItem>
                  <SelectItem value="TK/2">{tr('TK/2 (Lajang 2 tanggungan - TER B)', 'TK/2 (Single, 2 dependents - TER B)')}</SelectItem>
                  <SelectItem value="TK/3">{tr('TK/3 (Lajang 3 tanggungan - TER B)', 'TK/3 (Single, 3 dependents - TER B)')}</SelectItem>
                  <SelectItem value="K/3">{tr('K/3 (Menikah 3 tanggungan - TER C)', 'K/3 (Married, 3 dependents - TER C)')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Nomor KTP', 'KTP Number')}</Label>
              <Input
                type="text"
                maxLength={16}
                value={editingEmp.ktp_number || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, ktp_number: e.target.value })}
                className="font-mono"
              />
            </div>

            <div className="grid gap-1.5">
              <Label>NPWP</Label>
              <Input
                type="text"
                value={editingEmp.npwp_number || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, npwp_number: e.target.value })}
                className="font-mono"
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Nomor WhatsApp / HP *', 'WhatsApp / Mobile Number *')}</Label>
              <Input
                type="tel"
                required
                value={editingEmp.phone || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, phone: e.target.value })}
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Email Pribadi *', 'Personal Email *')}</Label>
              <Input
                type="email"
                required
                value={editingEmp.personal_email || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, personal_email: e.target.value })}
              />
            </div>

            <div className="grid gap-1.5 md:col-span-2">
              <Label>{tr('Alamat Lengkap / Domisili *', 'Full Address / Domicile *')}</Label>
              <Textarea
                required
                rows={2}
                value={editingEmp.address || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, address: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        {/* 2. Work Placement, Job Title & Status */}
        <Card>
          <CardHeader>
            <CardTitle>{tr('2. Penempatan Kerja, Jabatan & Status', '2. Work Placement, Job Title & Status')}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>{tr('Cabang Penempatan *', 'Placement Branch *')}</Label>
              <Select
                value={editingEmp.branch_id || ''}
                onValueChange={(v) => setEditingEmp({ ...editingEmp, branch_id: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Departemen *', 'Department *')}</Label>
              <Select
                value={editingEmp.department_id || ''}
                onValueChange={(v) => setEditingEmp({ ...editingEmp, department_id: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Pola Shift Kerja / Jam Masuk *', 'Work Shift Pattern / Check-in Time *')}</Label>
              <Select
                value={editingEmp.shift_pattern_id || 'shift-reg'}
                onValueChange={(v) => setEditingEmp({ ...editingEmp, shift_pattern_id: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {shiftPatterns.map((sp) => (
                    <SelectItem key={sp.id} value={sp.id}>
                      {sp.name} ({sp.start_time} - {sp.end_time})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Jabatan (Job Title) *', 'Job Title *')}</Label>
              <Input
                type="text"
                required
                value={editingEmp.job_title || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, job_title: e.target.value })}
              />
              <span className="text-[11px] text-muted-foreground">
                {tr(
                  "Isi 'Director' jika akun ini menyetujui (APPROVED BY) di Claim Excel.",
                  "Use 'Director' if this account signs off as APPROVED BY on Claim Excel."
                )}
              </span>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Level Karyawan', 'Employee Level')}</Label>
              <Select
                value={editingEmp.level_id || '__none__'}
                onValueChange={(v) => setEditingEmp({ ...editingEmp, level_id: v === '__none__' ? null : v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">{tr('Default / Tanpa Level Khusus', 'Default / No Custom Level')}</SelectItem>
                  {levels.map((lvl) => (
                    <SelectItem key={lvl.id} value={lvl.id}>
                      {lvl.code} · {lvl.name} (Rank {lvl.rank})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Atasan Langsung (Manager)', 'Direct Supervisor (Manager)')}</Label>
              <Select
                value={editingEmp.manager_id || '__none__'}
                onValueChange={(v) => setEditingEmp({ ...editingEmp, manager_id: v === '__none__' ? null : v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">{tr('Tanpa Atasan / Melapor ke Direksi', 'No Supervisor / Reports to Directors')}</SelectItem>
                  {employees.filter((em) => em.id !== editingEmp.id).map((em) => (
                    <SelectItem key={em.id} value={em.id}>{em.full_name} ({em.job_title})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {isOwnerAdmin && (
              <div className="grid gap-1.5">
                <Label>{tr('Hak Akses Akun (Portal Role)', 'Account Access (Portal Role)')}</Label>
                <Select
                  value={editingEmp.user_role || 'employee'}
                  onValueChange={(v) => setEditingEmp({ ...editingEmp, user_role: v })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="employee">{tr('Karyawan / Staff (ESS Mobile)', 'Employee / Staff (ESS Mobile)')}</SelectItem>
                    <SelectItem value="manager">{tr('Supervisor / Manager', 'Supervisor / Manager')}</SelectItem>
                    <SelectItem value="finance">{tr('Finance / Payroll', 'Finance / Payroll')}</SelectItem>
                    <SelectItem value="owner_admin">{tr('Admin / Director (Akses Penuh)', 'Admin / Director (Full Access)')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid gap-1.5">
              <Label>{tr('Status Kepegawaian *', 'Employment Status *')}</Label>
              <Select
                value={editingEmp.employment_status || 'PKWTT'}
                onValueChange={(v) => setEditingEmp({ ...editingEmp, employment_status: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="PKWTT">{tr('PKWTT (Karyawan Tetap)', 'PKWTT (Permanent Employee)')}</SelectItem>
                  <SelectItem value="PKWT">{tr('PKWT (Karyawan Kontrak)', 'PKWT (Contract Employee)')}</SelectItem>
                  <SelectItem value="probation">{tr('Masa Percobaan (Probation)', 'Probation Period')}</SelectItem>
                  <SelectItem value="intern">{tr('Magang (Internship)', 'Internship')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Status Siklus Kerja (Lifecycle) *', 'Lifecycle Status *')}</Label>
              <Select
                value={editingEmp.lifecycle_status || 'active'}
                onValueChange={(v) => setEditingEmp({ ...editingEmp, lifecycle_status: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">{tr('Active (Aktif Bekerja)', 'Active (Currently Working)')}</SelectItem>
                  <SelectItem value="probation">{tr('Probation (Percobaan)', 'Probation')}</SelectItem>
                  <SelectItem value="on_leave">{tr('On Leave (Cuti Panjang)', 'On Leave (Extended Leave)')}</SelectItem>
                  <SelectItem value="resigned">{tr('Resigned (Mengundurkan Diri)', 'Resigned')}</SelectItem>
                  <SelectItem value="terminated">{tr('Terminated (Diberhentikan / PHK)', 'Terminated (Dismissed / Layoff)')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Tanggal Masuk (Join Date) *', 'Join Date *')}</Label>
              <DatePicker
                required
                value={editingEmp.join_date || ''}
                onChange={(v) => setEditingEmp({ ...editingEmp, join_date: v })}
              />
            </div>

            {editingEmp.employment_status !== 'PKWTT' && (
              <>
                <div className="grid gap-1.5">
                  <Label>{tr('Mulai Kontrak', 'Contract Start')}</Label>
                  <DatePicker
                    value={editingEmp.contract_start_date || ''}
                    onChange={(v) => setEditingEmp({ ...editingEmp, contract_start_date: v })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>{tr('Berakhir Kontrak', 'Contract End')}</Label>
                  <DatePicker
                    value={editingEmp.contract_end_date || ''}
                    onChange={(v) => setEditingEmp({ ...editingEmp, contract_end_date: v })}
                  />
                </div>
              </>
            )}

            <div className="grid gap-1.5">
              <Label>{tr('Tanggal Pengunduran Diri', 'Resignation Date')}</Label>
              <DatePicker
                value={editingEmp.resignation_date || ''}
                onChange={(v) => setEditingEmp({ ...editingEmp, resignation_date: v })}
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Hari Kerja Terakhir', 'Last Working Date')}</Label>
              <DatePicker
                value={editingEmp.last_working_date || ''}
                onChange={(v) => setEditingEmp({ ...editingEmp, last_working_date: v })}
              />
            </div>

            <div className="md:col-span-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    {tr('Offboarding & Estimasi Pesangon', 'Offboarding & Severance Estimate')}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {tr('Estimasi berdasarkan PP 35/2021 (UP + UPMK + UPH 15%).', 'Estimate based on PP 35/2021 (UP + UPMK + 15% UPH).')}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCalcSeverance}
                  disabled={calculatingSeverance}
                >
                  {calculatingSeverance
                    ? tr('Menghitung...', 'Calculating...')
                    : tr('Hitung Pesangon', 'Calculate Severance')}
                </Button>
              </div>

              {severanceResult && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  <div className="rounded-lg border border-border bg-card px-2.5 py-2">
                    <span className="block text-[10px] uppercase text-muted-foreground">{tr('Masa Kerja', 'Service')}</span>
                    <span className="font-semibold text-foreground">{severanceResult.months_of_service} {tr('bulan', 'months')}</span>
                  </div>
                  <div className="rounded-lg border border-border bg-card px-2.5 py-2">
                    <span className="block text-[10px] uppercase text-muted-foreground">{tr('Upah Bulanan', 'Monthly Wage')}</span>
                    <span className="font-mono font-semibold text-foreground">{formatCurrency(severanceResult.monthly_wage)}</span>
                  </div>
                  <div className="rounded-lg border border-border bg-card px-2.5 py-2">
                    <span className="block text-[10px] uppercase text-muted-foreground">{tr('Uang Pesangon', 'Severance')}</span>
                    <span className="font-mono font-semibold text-foreground">{formatCurrency(severanceResult.uang_pesangon)}</span>
                  </div>
                  <div className="rounded-lg border border-border bg-card px-2.5 py-2">
                    <span className="block text-[10px] uppercase text-muted-foreground">UPMK</span>
                    <span className="font-mono font-semibold text-foreground">{formatCurrency(severanceResult.uang_penghargaan_masa_kerja)}</span>
                  </div>
                  <div className="rounded-lg border border-border bg-card px-2.5 py-2">
                    <span className="block text-[10px] uppercase text-muted-foreground">UPH 15%</span>
                    <span className="font-mono font-semibold text-foreground">{formatCurrency(severanceResult.uang_penggantian_hak)}</span>
                  </div>
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-2">
                    <span className="block text-[10px] uppercase text-muted-foreground">{tr('Total', 'Total')}</span>
                    <span className="font-mono font-bold text-foreground">{formatCurrency(severanceResult.total)}</span>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 3. Compensation & Payroll Bank Account */}
        <Card>
          <CardHeader>
            <CardTitle>{tr('3. Kompensasi & Rekening Bank Payroll', '3. Compensation & Payroll Bank Account')}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>{tr('Gaji Pokok (Rp) *', 'Base Salary (Rp) *')}</Label>
              <Input
                type="number"
                step="100000"
                required
                value={editingEmp.base_salary || 0}
                onChange={(e) => setEditingEmp({ ...editingEmp, base_salary: parseFloat(e.target.value) || 0 })}
                className="font-mono font-semibold"
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Tunjangan Tetap (Rp)', 'Fixed Allowances (Rp)')}</Label>
              <Input
                type="number"
                step="50000"
                value={editingEmp.fixed_allowances || 0}
                onChange={(e) => setEditingEmp({ ...editingEmp, fixed_allowances: parseFloat(e.target.value) || 0 })}
                className="font-mono font-semibold"
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Nama Bank Payroll', 'Payroll Bank Name')}</Label>
              <Select
                value={editingEmp.bank_name || 'BCA'}
                onValueChange={(name) => {
                  const prefill = getBankPrefill(name);
                  setEditingEmp({
                    ...editingEmp,
                    bank_name: name,
                    bank_swift_code: prefill?.bank_swift_code || '',
                    bank_branch_name: prefill?.bank_branch_name || '',
                    bank_branch_code: prefill?.bank_branch_code || '',
                    bank_branch_address: prefill?.bank_branch_address || '',
                  });
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {BANK_DIRECTORY.map((bk) => (
                    <SelectItem key={bk.name} value={bk.name}>{bk.name}</SelectItem>
                  ))}
                  {editingEmp.bank_name && !BANK_DIRECTORY.some((bk) => bk.name === editingEmp.bank_name) && (
                    <SelectItem value={editingEmp.bank_name}>{editingEmp.bank_name}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Nomor Rekening Bank', 'Bank Account Number')}</Label>
              <Input
                type="text"
                value={editingEmp.bank_account_number || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, bank_account_number: e.target.value })}
                className="font-mono"
              />
            </div>

            <div className="grid gap-1.5 md:col-span-2">
              <Label>{tr('Nama Pemilik Rekening', 'Account Holder Name')}</Label>
              <Input
                type="text"
                value={editingEmp.bank_account_holder || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, bank_account_holder: e.target.value })}
              />
            </div>

            <div className="grid gap-1.5">
              <Label>Swift Code</Label>
              <Input
                type="text"
                value={editingEmp.bank_swift_code || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, bank_swift_code: e.target.value })}
                placeholder="JAGBIDJA / JAGBIDJAXXX"
                className="font-mono"
              />
            </div>

            <div className="grid gap-1.5">
              <Label>Branch Name</Label>
              <Input
                type="text"
                value={editingEmp.bank_branch_name || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, bank_branch_name: e.target.value })}
                placeholder="Head Office Jakarta"
              />
            </div>

            <div className="grid gap-1.5">
              <Label>Branch Code</Label>
              <Input
                type="text"
                value={editingEmp.bank_branch_code || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, bank_branch_code: e.target.value })}
                placeholder="XXX"
                className="font-mono"
              />
            </div>

            <div className="grid gap-1.5 md:col-span-2">
              <Label>Branch Address</Label>
              <Input
                type="text"
                value={editingEmp.bank_branch_address || ''}
                onChange={(e) => setEditingEmp({ ...editingEmp, bank_branch_address: e.target.value })}
                placeholder="FLOOR 46 JL. DR. IDE ANAK AGUNG"
              />
            </div>
          </CardContent>
        </Card>

        {/* 4. BPJS & PPh 21 Tax Policy */}
        <Card>
          <CardHeader>
            <CardTitle>{tr('4. Kebijakan BPJS & Pajak PPh 21', '4. BPJS & PPh 21 Tax Policy')}</CardTitle>
            <CardDescription>{tr('Dapat disesuaikan per karyawan.', 'Adjustable per employee.')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="editHasBpjsTk" className="cursor-pointer">
                  {tr('Ikut Program BPJS Ketenagakerjaan (JHT, JP, JKK, JKM)', 'Enrolled in BPJS Ketenagakerjaan (JHT, JP, JKK, JKM)')}
                </Label>
                <Switch
                  id="editHasBpjsTk"
                  checked={editingEmp.has_bpjs_tk === 1 || editingEmp.has_bpjs_tk === true}
                  onCheckedChange={(checked) => setEditingEmp({ ...editingEmp, has_bpjs_tk: checked ? 1 : 0 })}
                />
              </div>
              {(editingEmp.has_bpjs_tk === 1 || editingEmp.has_bpjs_tk === true) && (
                <div className="grid gap-1.5">
                  <Label className="text-[11px] text-muted-foreground">{tr('Nomor KPJ BPJS TK', 'BPJS TK KPJ Number')}</Label>
                  <Input
                    type="text"
                    value={editingEmp.bpjs_tk_number || ''}
                    onChange={(e) => setEditingEmp({ ...editingEmp, bpjs_tk_number: e.target.value })}
                    className="font-mono"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2.5 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="editHasBpjsKes" className="cursor-pointer">
                  {tr('Ikut Program BPJS Kesehatan', 'Enrolled in BPJS Kesehatan')}
                </Label>
                <Switch
                  id="editHasBpjsKes"
                  checked={editingEmp.has_bpjs_kes === 1 || editingEmp.has_bpjs_kes === true}
                  onCheckedChange={(checked) => setEditingEmp({ ...editingEmp, has_bpjs_kes: checked ? 1 : 0 })}
                />
              </div>
              {(editingEmp.has_bpjs_kes === 1 || editingEmp.has_bpjs_kes === true) && (
                <div className="grid gap-1.5">
                  <Label className="text-[11px] text-muted-foreground">{tr('Nomor Kartu BPJS Kesehatan', 'BPJS Kesehatan Card Number')}</Label>
                  <Input
                    type="text"
                    value={editingEmp.bpjs_kesehatan_number || ''}
                    onChange={(e) => setEditingEmp({ ...editingEmp, bpjs_kesehatan_number: e.target.value })}
                    className="font-mono"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-border pt-4">
              <Label>{tr('Skema Pembayaran PPh 21', 'PPh 21 Payment Scheme')}</Label>
              <Select
                value={editingEmp.tax_scheme || 'company_withheld'}
                onValueChange={(scheme) =>
                  setEditingEmp({
                    ...editingEmp,
                    tax_scheme: scheme,
                    pays_own_tax: scheme === 'self_paid' ? 1 : 0,
                  })
                }
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="company_withheld">{tr('Dipotong oleh Perusahaan via Slip Gaji (Standar TER / DJP)', 'Withheld by the Company via Payslip (Standard TER / DJP)')}</SelectItem>
                  <SelectItem value="self_paid">{tr('Karyawan Bayar Pajak Sendiri (PPh 21 Mandiri - Tanpa Potongan Slip Gaji)', 'Employee Pays Own Tax (Self-Paid PPh 21 - No Payslip Deduction)')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="editExcludeFromPayrollCheck" className="cursor-pointer">
                  {tr('Kecualikan dari Penggajian (Payroll)', 'Exclude from Payroll')}
                </Label>
                <Switch
                  id="editExcludeFromPayrollCheck"
                  checked={editingEmp.exclude_from_payroll === 1 || editingEmp.exclude_from_payroll === true}
                  onCheckedChange={(checked) => setEditingEmp({ ...editingEmp, exclude_from_payroll: checked ? 1 : 0 })}
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                {tr('Karyawan tetap aktif (mis. Direktur) namun tidak akan ditarik ke dalam periode payroll.', 'The employee remains active (e.g. Director) but will not be pulled into payroll periods.')}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Submit Actions */}
        <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" asChild>
            <Link to="/employees">{tr('Batal', 'Cancel')}</Link>
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>{saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan Perubahan', 'Save Changes')}</span>
          </Button>
        </div>
      </form>
    </div>
  );
};
