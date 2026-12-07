import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { useCompany } from '../context/CompanyContext';
import { apiFetch, apiFetchMeta, getLocalDateString, invalidateApiMeta } from '../api';
import { BANK_DIRECTORY, getBankPrefill } from '../utils/banks';

const DEFAULT_BANK_PREFILL = getBankPrefill('BCA');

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

export const HREmployeeAdd: React.FC = () => {
  const { isOwnerAdmin } = useAuth();
  const { tr } = useLanguage();
  const { company, isModuleEnabled } = useCompany();
  const navigate = useNavigate();
  const purelymailEnabled = isModuleEnabled('purelymail');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [employees, setEmployees] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [shiftPatterns, setShiftPatterns] = useState<any[]>([]);
  const [levels, setLevels] = useState<any[]>([]);

  const [formData, setFormData] = useState({
    nik: '',
    full_name: '',
    ktp_number: '',
    npwp_number: '',
    date_of_birth: '1995-01-01',
    place_of_birth: 'Jakarta',
    gender: 'male',
    religion: 'Islam',
    marital_status: 'single',
    ptkp_status: 'TK/0',
    address: '',
    phone: '',
    personal_email: '',
    join_date: getLocalDateString(),
    employment_status: 'PKWTT',
    lifecycle_status: 'active',
    contract_start_date: '',
    contract_end_date: '',
    job_title: '',
    level_id: '',
    user_role: 'employee',
    department_id: '',
    branch_id: '',
    manager_id: '',
    shift_pattern_id: 'shift-reg',
    base_salary: 6000000,
    fixed_allowances: 500000,
    bank_name: 'BCA',
    bank_account_number: '',
    bank_account_holder: '',
    bank_swift_code: DEFAULT_BANK_PREFILL?.bank_swift_code || '',
    bank_branch_name: DEFAULT_BANK_PREFILL?.bank_branch_name || '',
    bank_branch_code: DEFAULT_BANK_PREFILL?.bank_branch_code || '',
    bank_branch_address: DEFAULT_BANK_PREFILL?.bank_branch_address || '',
    bpjs_kesehatan_number: '',
    bpjs_tk_number: '',
    bpjs_wage_basis: '',
    has_bpjs_tk: false,
    has_bpjs_kes: true,
    pays_own_tax: false,
    tax_scheme: 'company_withheld',
    exclude_from_payroll: false,
    is_foreign_worker: false,
    nationality: 'Indonesia',
    passport_number: '',
    passport_expiry_date: '',
    kitas_kitap_number: '',
    tax_id_type: 'NPWP',
    provision_company_email: true,
    company_email_username: '',
  });

  useEffect(() => {
    const loadMeta = async () => {
      setLoading(true);
      try {
        const [empRes, deptRes, branchRes, spRes, lvlRes] = await Promise.all([
          apiFetch('/employees'),
          apiFetchMeta('/settings/departments'),
          apiFetchMeta('/settings/branches'),
          apiFetchMeta('/shifts/patterns'),
          apiFetchMeta('/levels').catch(() => ({ levels: [] })),
        ]);
        const deptList = deptRes.departments || [];
        const branchList = branchRes.branches || [];
        const spList = spRes.patterns || [];
        const lvlList = lvlRes.levels || [];

        setEmployees(empRes.employees || []);
        setDepartments(deptList);
        setBranches(branchList);
        setShiftPatterns(spList);
        setLevels(lvlList);

        const defaultLvl = lvlList.find((l: any) => l.is_default)?.id || '';
        setFormData((prev) => ({
          ...prev,
          department_id: prev.department_id || deptList[0]?.id || '',
          branch_id: prev.branch_id || branchList[0]?.id || '',
          shift_pattern_id: spList.some((s: any) => s.id === prev.shift_pattern_id)
            ? prev.shift_pattern_id
            : spList[0]?.id || prev.shift_pattern_id,
          level_id: prev.level_id || defaultLvl,
        }));
      } catch (err: any) {
        setError(err.message || tr('Gagal memuat data referensi.', 'Failed to load reference data.'));
      } finally {
        setLoading(false);
      }
    };
    loadMeta();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (formData.is_foreign_worker && !formData.passport_number.trim()) {
      setError(
        tr(
          'Nomor paspor wajib diisi untuk Tenaga Kerja Asing (TKA / Foreign Worker)',
          'Passport number is required for Foreign Workers (TKA / Foreign Worker)'
        )
      );
      return;
    }
    if (!formData.is_foreign_worker && !formData.ktp_number.trim()) {
      setError(tr('Nomor KTP wajib diisi untuk karyawan WNI', 'KTP number is required for Indonesian citizens (WNI)'));
      return;
    }
    if (!formData.address?.trim()) {
      setError(tr('Alamat lengkap domisili karyawan wajib diisi', 'The employee full domicile address is required'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch('/employees', {
        method: 'POST',
        body: JSON.stringify({
          ...formData,
          provision_company_email: purelymailEnabled ? formData.provision_company_email : false,
        }),
      });
      invalidateApiMeta('/employees');
      navigate('/employees', {
        state: {
          inviteResult: res,
          successMessage: res.message,
        },
      });
    } catch (err: any) {
      setError(err.message || tr('Gagal menambahkan karyawan', 'Failed to add employee'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <PageSkeleton cards={0} rows={6} />;

  return (
    <div className="space-y-6 pb-10">
      {/* Page Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {tr('Pendaftaran Karyawan Baru', 'Add New Employee')}
        </h1>
        <p className="text-xs text-muted-foreground">
          {tr(
            'Lengkapi data identitas, penempatan kerja, kompensasi, dan kebijakan BPJS / pajak karyawan.',
            'Complete identity, work placement, compensation, and BPJS / tax policy details.'
          )}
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
        {/* Citizenship */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>{tr('Status Kewarganegaraan', 'Citizenship Status')}</CardTitle>
            <CardDescription>
              {tr('Pilih WNI atau Tenaga Kerja Asing (TKA) untuk menyesuaikan dokumen identitas.', 'Choose WNI or Foreign Worker (TKA) to configure required identity fields.')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Tabs
              value={formData.is_foreign_worker ? 'wna' : 'wni'}
              onValueChange={(v) => {
                if (v === 'wna') {
                  setFormData({ ...formData, is_foreign_worker: true, nationality: 'WNA', ptkp_status: 'TK/0' });
                } else {
                  setFormData({ ...formData, is_foreign_worker: false, nationality: 'Indonesia' });
                }
              }}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="wni">{tr('Warga Negara Indonesia (WNI)', 'Indonesian Citizen (WNI)')}</TabsTrigger>
                <TabsTrigger value="wna">{tr('Tenaga Kerja Asing (TKA)', 'Foreign Worker (TKA)')}</TabsTrigger>
              </TabsList>
            </Tabs>

            {formData.is_foreign_worker && (
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 md:grid-cols-3">
                <div className="grid gap-1.5">
                  <Label>{tr('Nomor Paspor *', 'Passport Number *')}</Label>
                  <Input
                    type="text"
                    required={formData.is_foreign_worker}
                    value={formData.passport_number}
                    onChange={(e) => setFormData({ ...formData, passport_number: e.target.value })}
                    placeholder={tr('Contoh: TR1234567', 'e.g. TR1234567')}
                    className="font-mono"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>{tr('Negara Asal / Kewarganegaraan *', 'Country of Origin / Nationality *')}</Label>
                  <Input
                    type="text"
                    required={formData.is_foreign_worker}
                    value={formData.nationality}
                    onChange={(e) => setFormData({ ...formData, nationality: e.target.value })}
                    placeholder={tr('Contoh: Jepang, Singapura', 'e.g. Japan, Singapore')}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>{tr('Nomor KITAS / KITAP (Opsional)', 'KITAS / KITAP Number (Optional)')}</Label>
                  <Input
                    type="text"
                    value={formData.kitas_kitap_number}
                    onChange={(e) => setFormData({ ...formData, kitas_kitap_number: e.target.value })}
                    placeholder={tr('Contoh: 2C21...', 'e.g. 2C21...')}
                    className="font-mono"
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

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
                value={formData.nik}
                onChange={(e) => setFormData({ ...formData, nik: e.target.value })}
                placeholder={tr('Contoh: EMP001', 'e.g. EMP001')}
              />
            </div>

            <div className="grid gap-1.5">
              <Label>
                {tr('Nama Lengkap', 'Full Name')} (
                {formData.is_foreign_worker ? tr('Sesuai Paspor', 'As per Passport') : tr('Sesuai KTP', 'As per KTP')}) *
              </Label>
              <Input
                type="text"
                required
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                placeholder={tr('Contoh: Hendra Kurniawan', 'e.g. Hendra Kurniawan')}
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Jenis Kelamin *', 'Gender *')}</Label>
              <Select
                value={formData.gender}
                onValueChange={(v) => setFormData({ ...formData, gender: v as any })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">{tr('Laki-laki (Pria)', 'Male')}</SelectItem>
                  <SelectItem value="female">{tr('Perempuan (Wanita)', 'Female')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Status Pernikahan *', 'Marital Status *')}</Label>
              <Select
                value={formData.marital_status}
                onValueChange={(v) => setFormData({ ...formData, marital_status: v as any })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MARITAL_OPTIONS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {tr(m.label, m.labelEn)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Tempat Lahir *', 'Place of Birth *')}</Label>
              <Input
                type="text"
                required
                value={formData.place_of_birth}
                onChange={(e) => setFormData({ ...formData, place_of_birth: e.target.value })}
                placeholder={tr('Kota kelahiran, misal: Jakarta', 'City of birth, e.g. Jakarta')}
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Tanggal Lahir *', 'Date of Birth *')}</Label>
              <DatePicker
                required
                value={formData.date_of_birth}
                onChange={(v) => setFormData({ ...formData, date_of_birth: v })}
                placeholder={tr('Pilih tanggal lahir', 'Pick birth date')}
                fromYear={1950}
                toYear={new Date().getFullYear()}
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Agama *', 'Religion *')}</Label>
              <Select
                value={formData.religion}
                onValueChange={(v) => setFormData({ ...formData, religion: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RELIGION_OPTIONS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {tr(r, RELIGION_LABEL_EN[r] ?? r)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Status PTKP (Pajak) *', 'PTKP Status (Tax) *')}</Label>
              <Select
                value={formData.ptkp_status}
                onValueChange={(v) => setFormData({ ...formData, ptkp_status: v as any })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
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
              <Label>
                {formData.is_foreign_worker
                  ? tr('Nomor KTP (Opsional untuk WNA)', 'KTP Number (Optional for Foreign Nationals)')
                  : tr('Nomor KTP *', 'KTP Number *')}
              </Label>
              <Input
                type="text"
                required={!formData.is_foreign_worker}
                maxLength={16}
                value={formData.ktp_number}
                onChange={(e) => setFormData({ ...formData, ktp_number: e.target.value })}
                placeholder={formData.is_foreign_worker ? tr('Kosongkan jika hanya menggunakan paspor', 'Leave blank if using passport only') : '31710101019...'}
                className="font-mono"
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('NPWP (Nomor Pokok Wajib Pajak)', 'NPWP (Tax Identification Number)')}</Label>
              <Input
                type="text"
                value={formData.npwp_number}
                onChange={(e) => setFormData({ ...formData, npwp_number: e.target.value })}
                placeholder={tr('00.000.000.0-000.000 (Opsional)', '00.000.000.0-000.000 (Optional)')}
                className="font-mono"
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Nomor WhatsApp / HP *', 'WhatsApp / Mobile Number *')}</Label>
              <Input
                type="tel"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="081234567890"
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Email Pribadi *', 'Personal Email *')}</Label>
              <Input
                type="email"
                required
                value={formData.personal_email}
                onChange={(e) => setFormData({ ...formData, personal_email: e.target.value })}
                placeholder="karyawan@gmail.com"
              />
            </div>

            <div className="grid gap-1.5 md:col-span-2">
              <Label>{tr('Alamat Lengkap / Domisili *', 'Full Address / Domicile *')}</Label>
              <Textarea
                required
                rows={2}
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder={tr('Jl. Nama Jalan No. XX, RT/RW, Kelurahan, Kecamatan, Kota / Kabupaten...', 'Street Name No. XX, RT/RW, Village, District, City / Regency...')}
              />
            </div>
          </CardContent>
        </Card>

        {/* 2. Work Placement & Contract */}
        <Card>
          <CardHeader>
            <CardTitle>{tr('2. Penempatan Kerja & Kontrak', '2. Work Placement & Contract')}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>{tr('Cabang Penempatan *', 'Placement Branch *')}</Label>
              <Select
                value={formData.branch_id}
                onValueChange={(v) => setFormData({ ...formData, branch_id: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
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
                value={formData.department_id}
                onValueChange={(v) => setFormData({ ...formData, department_id: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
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
                value={formData.shift_pattern_id}
                onValueChange={(v) => setFormData({ ...formData, shift_pattern_id: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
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
                value={formData.job_title}
                onChange={(e) => setFormData({ ...formData, job_title: e.target.value })}
                placeholder={tr('Misal: Staff Finance, Senior Developer, Director', 'e.g. Finance Staff, Senior Developer, Director')}
              />
              <span className="text-[11px] text-muted-foreground">
                {tr(
                  "Isi 'Director' jika akun ini bertugas menyetujui (APPROVED BY) pada Claim Excel.",
                  "Use 'Director' if this account signs off as APPROVED BY on Claim Excel sheets."
                )}
              </span>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Level Karyawan', 'Employee Level')}</Label>
              <Select
                value={formData.level_id || '__none__'}
                onValueChange={(v) => setFormData({ ...formData, level_id: v === '__none__' ? '' : v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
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
                value={formData.manager_id || '__none__'}
                onValueChange={(v) => setFormData({ ...formData, manager_id: v === '__none__' ? '' : v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">{tr('Tanpa Atasan / Melapor ke Direksi', 'No Supervisor / Reports to Directors')}</SelectItem>
                  {employees.map((em) => (
                    <SelectItem key={em.id} value={em.id}>{em.full_name} ({em.job_title})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {isOwnerAdmin && (
              <div className="grid gap-1.5">
                <Label>{tr('Hak Akses Akun (Portal Role)', 'Account Access (Portal Role)')}</Label>
                <Select
                  value={formData.user_role}
                  onValueChange={(v) => setFormData({ ...formData, user_role: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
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
                value={formData.employment_status}
                onValueChange={(v) => setFormData({ ...formData, employment_status: v as any })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PKWTT">{tr('PKWTT (Karyawan Tetap)', 'PKWTT (Permanent Employee)')}</SelectItem>
                  <SelectItem value="PKWT">{tr('PKWT (Karyawan Kontrak)', 'PKWT (Contract Employee)')}</SelectItem>
                  <SelectItem value="probation">{tr('Masa Percobaan (Probation)', 'Probation Period')}</SelectItem>
                  <SelectItem value="intern">{tr('Magang (Internship)', 'Internship')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Tanggal Masuk (Join Date) *', 'Join Date *')}</Label>
              <DatePicker
                required
                value={formData.join_date}
                onChange={(v) => setFormData({ ...formData, join_date: v })}
                placeholder={tr('Pilih tanggal masuk', 'Pick join date')}
              />
            </div>

            {formData.employment_status !== 'PKWTT' && (
              <>
                <div className="grid gap-1.5">
                  <Label>{tr('Mulai Kontrak', 'Contract Start')}</Label>
                  <DatePicker
                    value={formData.contract_start_date}
                    onChange={(v) => setFormData({ ...formData, contract_start_date: v })}
                    placeholder={tr('Pilih mulai kontrak', 'Pick start date')}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>{tr('Berakhir Kontrak', 'Contract End')}</Label>
                  <DatePicker
                    value={formData.contract_end_date}
                    onChange={(v) => setFormData({ ...formData, contract_end_date: v })}
                    placeholder={tr('Pilih akhir kontrak', 'Pick end date')}
                  />
                </div>
              </>
            )}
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
                value={formData.base_salary}
                onChange={(e) => setFormData({ ...formData, base_salary: parseFloat(e.target.value) || 0 })}
                className="font-mono font-semibold"
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Tunjangan Tetap (Rp)', 'Fixed Allowances (Rp)')}</Label>
              <Input
                type="number"
                step="50000"
                value={formData.fixed_allowances}
                onChange={(e) => setFormData({ ...formData, fixed_allowances: parseFloat(e.target.value) || 0 })}
                className="font-mono font-semibold"
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Nama Bank Payroll', 'Payroll Bank Name')}</Label>
              <Select
                value={formData.bank_name}
                onValueChange={(name) => {
                  const prefill = getBankPrefill(name);
                  setFormData({
                    ...formData,
                    bank_name: name,
                    bank_swift_code: prefill?.bank_swift_code || '',
                    bank_branch_name: prefill?.bank_branch_name || '',
                    bank_branch_code: prefill?.bank_branch_code || '',
                    bank_branch_address: prefill?.bank_branch_address || '',
                  });
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BANK_DIRECTORY.map((bk) => (
                    <SelectItem key={bk.name} value={bk.name}>{bk.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Nomor Rekening Bank', 'Bank Account Number')}</Label>
              <Input
                type="text"
                value={formData.bank_account_number}
                onChange={(e) => setFormData({ ...formData, bank_account_number: e.target.value })}
                placeholder={tr('Contoh: 1234567890', 'e.g. 1234567890')}
                className="font-mono"
              />
            </div>

            <div className="grid gap-1.5 md:col-span-2">
              <Label>{tr('Nama Pemilik Rekening', 'Account Holder Name')}</Label>
              <Input
                type="text"
                value={formData.bank_account_holder}
                onChange={(e) => setFormData({ ...formData, bank_account_holder: e.target.value })}
                placeholder={tr('Sesuai buku tabungan (misal: Hendra Kurniawan)', 'As shown on the passbook (e.g. Hendra Kurniawan)')}
              />
            </div>
          </CardContent>
        </Card>

        {/* 4. BPJS & Tax Policy */}
        <Card>
          <CardHeader>
            <CardTitle>{tr('4. Kebijakan BPJS & Pajak Karyawan', '4. Employee BPJS & Tax Policy')}</CardTitle>
            <CardDescription>{tr('Dapat disesuaikan per karyawan.', 'Adjustable per employee.')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* BPJS TK */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Label htmlFor="hasBpjsTkCheck" className="cursor-pointer">
                    {tr('Ikut Program BPJS Ketenagakerjaan (JHT, JP, JKK, JKM)', 'Enrolled in BPJS Ketenagakerjaan (JHT, JP, JKK, JKM)')}
                  </Label>
                  <Badge variant="secondary" className="text-[10px]">{tr('Opsional', 'Optional')}</Badge>
                </div>
                <Switch
                  id="hasBpjsTkCheck"
                  checked={formData.has_bpjs_tk}
                  onCheckedChange={(checked) => setFormData({ ...formData, has_bpjs_tk: checked })}
                />
              </div>
              {formData.has_bpjs_tk ? (
                <div className="grid gap-1.5">
                  <Label className="text-[11px] text-muted-foreground">
                    {tr('Nomor KPJ BPJS Ketenagakerjaan (Opsional)', 'BPJS Ketenagakerjaan KPJ Number (Optional)')}
                  </Label>
                  <Input
                    type="text"
                    value={formData.bpjs_tk_number}
                    onChange={(e) => setFormData({ ...formData, bpjs_tk_number: e.target.value })}
                    placeholder={tr('Contoh: 12345678901 (11 Digit)', 'e.g. 12345678901 (11 Digits)')}
                    className="font-mono"
                  />
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  {tr('Karyawan tidak memiliki BPJS Ketenagakerjaan. Iuran JHT, JP, JKK, & JKM tidak akan dipotong atau dibebankan.', 'The employee is not enrolled in BPJS Ketenagakerjaan. JHT, JP, JKK, & JKM contributions will not be deducted or charged.')}
                </p>
              )}
            </div>

            {/* BPJS Kesehatan */}
            <div className="space-y-2.5 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Label htmlFor="hasBpjsKesCheck" className="cursor-pointer">
                    {tr('Ikut Program BPJS Kesehatan', 'Enrolled in BPJS Kesehatan')}
                  </Label>
                  <Badge variant="secondary" className="text-[10px]">{tr('Opsional', 'Optional')}</Badge>
                </div>
                <Switch
                  id="hasBpjsKesCheck"
                  checked={formData.has_bpjs_kes}
                  onCheckedChange={(checked) => setFormData({ ...formData, has_bpjs_kes: checked })}
                />
              </div>
              {formData.has_bpjs_kes && (
                <div className="grid gap-1.5">
                  <Label className="text-[11px] text-muted-foreground">
                    {tr('Nomor Kartu BPJS Kesehatan (Opsional)', 'BPJS Kesehatan Card Number (Optional)')}
                  </Label>
                  <Input
                    type="text"
                    value={formData.bpjs_kesehatan_number}
                    onChange={(e) => setFormData({ ...formData, bpjs_kesehatan_number: e.target.value })}
                    placeholder={tr('Contoh: 0001234567890 (13 Digit)', 'e.g. 0001234567890 (13 Digits)')}
                    className="font-mono"
                  />
                </div>
              )}
            </div>

            {/* PPh 21 */}
            <div className="space-y-2 border-t border-border pt-4">
              <Label>{tr('Skema Pembayaran PPh 21 (Pajak Penghasilan)', 'PPh 21 Payment Scheme (Income Tax)')}</Label>
              <Select
                value={formData.tax_scheme}
                onValueChange={(scheme) =>
                  setFormData({
                    ...formData,
                    tax_scheme: scheme,
                    pays_own_tax: scheme === 'self_paid',
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="company_withheld">{tr('Dipotong oleh Perusahaan via Slip Gaji (Standar TER / DJP)', 'Withheld by the Company via Payslip (Standard TER / DJP)')}</SelectItem>
                  <SelectItem value="self_paid">{tr('Karyawan Bayar Pajak Sendiri (PPh 21 Mandiri - Tanpa Potongan Slip Gaji)', 'Employee Pays Own Tax (Self-Paid PPh 21 - No Payslip Deduction)')}</SelectItem>
                </SelectContent>
              </Select>
              {formData.tax_scheme === 'self_paid' ? (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-700 dark:text-amber-300">
                  {tr('PPh 21 tidak akan dipotong dari gaji take home pay karyawan. Karyawan menyetor pajaknya secara mandiri.', 'PPh 21 will not be deducted from the employee take home pay. The employee pays the tax independently.')}
                </p>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  {tr('PPh 21 dihitung otomatis menggunakan formula TER berdasarkan penghasilan bruto bulanan & status PTKP.', 'PPh 21 is calculated automatically using the TER formula based on monthly gross income & PTKP status.')}
                </p>
              )}
            </div>

            {/* Payroll Exemption */}
            <div className="space-y-1.5 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Label htmlFor="excludeFromPayrollCheck" className="cursor-pointer">
                    {tr('Kecualikan dari Penggajian (Payroll)', 'Exclude from Payroll')}
                  </Label>
                  <Badge variant="secondary" className="text-[10px]">{tr('Opsional', 'Optional')}</Badge>
                </div>
                <Switch
                  id="excludeFromPayrollCheck"
                  checked={formData.exclude_from_payroll}
                  onCheckedChange={(checked) => setFormData({ ...formData, exclude_from_payroll: checked })}
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                {tr('Karyawan tetap aktif (mis. Direktur) namun tidak akan ditarik ke dalam periode payroll.', 'The employee remains active (e.g. Director) but will not be pulled into payroll periods.')}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Purelymail Provisioning */}
        {purelymailEnabled && (
          <Card>
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="purelymailCheck" className="cursor-pointer">
                  {tr('Buat Kotak Surat Resmi via Purelymail API v0', 'Create Official Mailbox via Purelymail API v0')}
                </Label>
                <Switch
                  id="purelymailCheck"
                  checked={formData.provision_company_email}
                  onCheckedChange={(checked) => setFormData({ ...formData, provision_company_email: checked })}
                />
              </div>
              {formData.provision_company_email && (
                <div className="grid gap-1.5">
                  <Label className="text-[11px] text-muted-foreground">
                    {tr('Username Email Perusahaan (Opsional)', 'Company Email Username (Optional)')}
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="text"
                      placeholder={tr('contoh: hendra.kurniawan', 'e.g. hendra.kurniawan')}
                      value={formData.company_email_username}
                      onChange={(e) => setFormData({ ...formData, company_email_username: e.target.value })}
                      className="flex-1"
                    />
                    <span className="font-mono text-xs text-muted-foreground">
                      @{company?.purelymail_domain || 'company.id'}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Submit Actions */}
        <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" asChild>
            <Link to="/employees">{tr('Batal', 'Cancel')}</Link>
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            <span>
              {submitting
                ? tr('Mendaftarkan...', 'Registering...')
                : tr('Daftarkan Karyawan & Kirim Undangan', 'Register Employee & Send Invitation')}
            </span>
          </Button>
        </div>
      </form>
    </div>
  );
};
