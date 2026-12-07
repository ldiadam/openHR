import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  UserPlus,
  FileSpreadsheet,
  Filter,
  Eye,
  Edit,
  Upload,
  CheckCircle2,
  AlertCircle,
  Copy,
  Mail,
  Trash2,
  MoreHorizontal,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { apiFetch, apiFetchMeta, invalidateApiMeta } from '../api';
import { PageSkeleton } from '../components/Skeleton';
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

export const HREmployees: React.FC = () => {
  const { isOwnerAdmin, isManager } = useAuth();
  const { t, tr, formatCurrency } = useLanguage();
  const { isModuleEnabled } = useCompany();
  const location = useLocation();
  const navigate = useNavigate();
  const purelymailEnabled = isModuleEnabled('purelymail');
  const [employees, setEmployees] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [shiftPatterns, setShiftPatterns] = useState<any[]>([]);
  const [deptFilter, setDeptFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // Modals & Actions
  const [showImportModal, setShowImportModal] = useState(false);
  const [levels, setLevels] = useState<any[]>([]);
  const [editingEmp, setEditingEmp] = useState<any>(null);
  const [deletingEmp, setDeletingEmp] = useState<any>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [severanceResult, setSeveranceResult] = useState<any>(null);
  const [calculatingSeverance, setCalculatingSeverance] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [inviteResult, setInviteResult] = useState<any>(null);
  const setMsg = (next: { type: 'success' | 'error' | 'info' | 'warning'; text: string } | null) => {
    if (!next) return;
    if (next.type === 'success') toast.success(next.text);
    else if (next.type === 'error') toast.error(next.text);
    else toast(next.text);
  };

  // Bulk Import State
  const [importRows, setImportRows] = useState<any[]>([]);
  const [importErrors, setImportErrors] = useState<any[]>([]);
  const [importing, setImporting] = useState(false);

  const refreshEmployees = async () => {
    invalidateApiMeta('/employees');
    const empRes = await apiFetch('/employees');
    setEmployees(empRes.employees || []);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [empRes, deptRes, branchRes, spRes, lvlRes] = await Promise.all([
        apiFetch('/employees'),
        apiFetchMeta('/settings/departments'),
        apiFetchMeta('/settings/branches'),
        apiFetchMeta('/shifts/patterns'),
        apiFetchMeta('/levels').catch(() => ({ levels: [] })),
      ]);
      setEmployees(empRes.employees || []);
      setDepartments(deptRes.departments || []);
      setBranches(branchRes.branches || []);
      setShiftPatterns(spRes.patterns || []);
      setLevels(lvlRes.levels || []);
    } catch (err: any) {
      console.warn('Employees err:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const state = location.state as { inviteResult?: any; successMessage?: string } | null;
    if (state?.inviteResult || state?.successMessage) {
      if (state.inviteResult) setInviteResult(state.inviteResult);
      if (state.successMessage) setMsg({ type: 'success', text: state.successMessage });
      navigate(location.pathname, { replace: true, state: null });
    }
    loadData();
  }, []);

  const withBankPrefill = (emp: any) => {
    const prefill = getBankPrefill(emp?.bank_name);
    if (!prefill) return { ...emp };
    return {
      ...emp,
      bank_swift_code: emp.bank_swift_code || prefill.bank_swift_code,
      bank_branch_name: emp.bank_branch_name || prefill.bank_branch_name,
      bank_branch_code: emp.bank_branch_code || prefill.bank_branch_code,
      bank_branch_address: emp.bank_branch_address || prefill.bank_branch_address,
    };
  };




  const handleCalcSeverance = async () => {
    if (!editingEmp?.id) {
      setMsg({ type: 'error', text: tr('Simpan data karyawan terlebih dahulu.', 'Save the employee first.') });
      return;
    }
    setCalculatingSeverance(true);
    setMsg(null);
    try {
      const query = editingEmp.last_working_date ? `?last_working_date=${editingEmp.last_working_date}` : '';
      const res = await apiFetch(`/employees/${editingEmp.id}/severance${query}`);
      setSeveranceResult(res);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal menghitung pesangon', 'Failed to calculate severance') });
    } finally {
      setCalculatingSeverance(false);
    }
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmp) return;
    setSavingEdit(true);
    setMsg(null);
    try {
      const res = await apiFetch<any>(`/employees/${editingEmp.id}`, {
        method: 'PUT',
        body: JSON.stringify(editingEmp),
      });
      setMsg({ type: 'success', text: res.message || tr('Data karyawan berhasil diperbarui', 'Employee data updated successfully') });
      setEditingEmp(null);
      refreshEmployees();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal memperbarui data karyawan', 'Failed to update employee data') });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteEmployee = async () => {
    if (!deletingEmp) return;
    setDeleting(true);
    setMsg(null);
    try {
      const res = await apiFetch<any>(`/employees/${deletingEmp.id}`, {
        method: 'DELETE',
      });
      setMsg({ type: 'success', text: res.message || tr('Karyawan berhasil dihapus', 'Employee deleted successfully') });
      setDeletingEmp(null);
      refreshEmployees();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal menghapus karyawan', 'Failed to delete employee') });
    } finally {
      setDeleting(false);
    }
  };

  const handleResendInvite = async (empId: string) => {
    setResendingId(empId);
    setMsg(null);
    try {
      const res = await apiFetch<any>(`/employees/${empId}/resend-invite`, {
        method: 'POST',
      });
      setInviteResult(res);
      setMsg({ type: 'success', text: res.message || tr('Email aktivasi sedang dikirim ulang', 'Activation email is being resent') });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal mengirim ulang email aktivasi', 'Failed to resend activation email') });
    } finally {
      setResendingId(null);
    }
  };

  // Bulk Excel/CSV Import
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsName = wb.SheetNames[0];
        const ws = wb.Sheets[wsName];
        const data = XLSX.utils.sheet_to_json(ws);
        setImportRows(data);
        setImportErrors([]);
      } catch (err: any) {
        toast.error(tr('Format file tidak didukung: ', 'Unsupported file format: ') + err.message);
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleExecuteImport = async () => {
    if (importRows.length === 0) return;
    setImporting(true);
    setImportErrors([]);
    try {
      const res = await apiFetch('/employees/bulk-import', {
        method: 'POST',
        body: JSON.stringify({ employees: importRows }),
      });

      if (res.errors && res.errors.length > 0) {
        setImportErrors(res.errors);
      }
      setMsg({
        type: 'success',
        text: tr(
          `Berhasil mengimpor ${res.successCount} karyawan. ${res.errorCount > 0 ? `(${res.errorCount} baris memiliki kesalahan)` : ''}`,
          `Successfully imported ${res.successCount} employees. ${res.errorCount > 0 ? `(${res.errorCount} rows have errors)` : ''}`
        ),
      });
      if (res.successCount > 0) {
        refreshEmployees();
        if (res.errorCount === 0) {
          setShowImportModal(false);
        }
      }
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal mengimpor data', 'Failed to import data') });
    } finally {
      setImporting(false);
    }
  };

  const downloadSampleTemplate = () => {
    const sample = [
      {
        nik: 'EMP101',
        full_name: 'Bambang Sudirgo',
        ktp_number: '3171010101900010',
        npwp_number: '09.111.222.3-011.000',
        date_of_birth: '1990-05-10',
        place_of_birth: 'Jakarta',
        gender: 'male',
        religion: 'Islam',
        marital_status: 'married',
        ptkp_status: 'K/1',
        address: 'Jl. Merdeka No. 1, Jakarta',
        phone: '081299887766',
        personal_email: 'bambang@example.com',
        company_email: 'bambang@nusantara.id',
        job_title: 'Fullstack Developer',
        employment_status: 'PKWTT',
        join_date: '2026-01-01',
        base_salary: 10000000,
        fixed_allowances: 1000000,
        bank_name: 'BCA',
        bank_account_number: '1234567890',
        branch_name: 'Kantor Pusat Jakarta',
        department_name: 'Engineering',
      },
      {
        nik: 'EMP102',
        full_name: 'Ratna Sari',
        ktp_number: '3273010101930020',
        npwp_number: '',
        date_of_birth: '1993-08-15',
        place_of_birth: 'Bandung',
        gender: 'female',
        religion: 'Islam',
        marital_status: 'single',
        ptkp_status: 'TK/0',
        address: 'Jl. Dago No. 12, Bandung',
        phone: '081299887755',
        personal_email: 'ratna@example.com',
        company_email: 'ratna@nusantara.id',
        job_title: 'Finance Staff',
        employment_status: 'PKWT',
        join_date: '2026-02-01',
        base_salary: 6000000,
        fixed_allowances: 500000,
        bank_name: 'Mandiri',
        bank_account_number: '1310001122334',
        branch_name: 'Kantor Operasional Bandung',
        department_name: 'Finance & Accounting',
      },
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sample);
    XLSX.utils.book_append_sheet(wb, ws, tr('Template Karyawan', 'Employee Template'));
    XLSX.writeFile(wb, 'Template_Import_Karyawan_openHR.xlsx');
  };

  const filtered = employees.filter((e) => (deptFilter ? e.department_id === deptFilter : true));

  if (loading) return <PageSkeleton cards={0} rows={8} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">{t.employees.title}</h1>
          <p className="text-xs text-muted-foreground">
            {isManager
              ? tr('Menampilkan anggota tim yang berada di bawah supervisi Anda', 'Showing team members under your supervision')
              : t.employees.subtitle}
          </p>
        </div>

        {isOwnerAdmin && (
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setShowImportModal(true)}>
              <FileSpreadsheet size={16} className="text-emerald-600" />
              <span>{t.employees.importExcel}</span>
            </Button>
            <Button asChild>
              <Link to="/employees/add">
                <UserPlus size={16} />
                <span>{t.employees.addEmployee}</span>
              </Link>
            </Button>
          </div>
        )}
      </div>


      {/* Onboarding Invite Card */}
      {inviteResult && (
        <Card className="border-primary/30">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Mail size={16} className="text-primary" />
              <span>
                {inviteResult.emailSent !== undefined
                  ? tr('Email Aktivasi Dikirim Ulang', 'Activation Email Resent')
                  : tr('Onboarding Karyawan Berhasil', 'Employee Onboarding Successful')}
              </span>
            </CardTitle>
            <Button type="button" variant="ghost" size="sm" onClick={() => setInviteResult(null)}>
              <X className="h-3.5 w-3.5" />
              <span>{tr('Tutup', 'Close')}</span>
            </Button>
          </CardHeader>
          <CardContent className="p-5 space-y-4 text-xs">
            <div className="space-y-1 text-muted-foreground">
              {inviteResult.emailSent !== undefined ? (
                <div className="font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 size={15} />
                  <span>{tr('Email aktivasi sedang dikirim ulang ke email karyawan via server SMTP Purelymail.', 'The account activation email is being resent to the employee email via the Purelymail SMTP server.')}</span>
                </div>
              ) : inviteResult.purelymail && (inviteResult.purelymail.provisioned || purelymailEnabled) ? (
                <div className="font-semibold text-foreground">
                  {tr('Status Mailbox: ', 'Mailbox Status: ')}
                  {inviteResult.purelymail.provisioned
                    ? tr(
                        `Mailbox Purelymail (${inviteResult.purelymail.companyEmail}) berhasil dibuat aktif.`,
                        `Purelymail Mailbox (${inviteResult.purelymail.companyEmail}) has been created and activated.`
                      )
                    : inviteResult.purelymail.notes || tr('Mailbox disiapkan', 'Mailbox prepared')}
                </div>
              ) : null}
              <p>
                {tr('Karyawan dapat langsung login sekarang dengan kredensial default, atau menggunakan tautan aktivasi mandiri di bawah.', 'The employee can log in right away using the default credentials, or use the self-service activation link below.')}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                  {tr('Akun / Email Login', 'Login Account / Email')}
                </span>
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono font-semibold text-foreground text-sm truncate">
                    {inviteResult.loginEmail || inviteResult.nik}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => navigator.clipboard.writeText(inviteResult.loginEmail || inviteResult.nik)}
                    title={tr('Salin email', 'Copy email')}
                  >
                    <Copy size={13} />
                  </Button>
                </div>
                <span className="text-[10px] text-muted-foreground block">
                  {tr(`Bisa juga login menggunakan NIK (${inviteResult.nik})`, `You can also log in using NIK (${inviteResult.nik})`)}
                </span>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                  {tr('Kata Sandi Awal (Sementara)', 'Initial Password (Temporary)')}
                </span>
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 text-sm">
                    {inviteResult.defaultPassword || 'Password123!'}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => navigator.clipboard.writeText(inviteResult.defaultPassword || 'Password123!')}
                    title={tr('Salin kata sandi', 'Copy password')}
                  >
                    <Copy size={13} />
                  </Button>
                </div>
                <span className="text-[10px] text-muted-foreground block">
                  {tr('Karyawan dapat mengganti kata sandi setelah masuk', 'The employee can change the password after logging in')}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1.5">
              <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                {tr('Tautan Aktivasi Mandiri', 'Self-Service Activation Link')}
              </span>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-foreground truncate select-all">
                  {inviteResult.inviteLink}
                </span>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => navigator.clipboard.writeText(inviteResult.inviteLink)}
                >
                  <Copy size={13} />
                  <span>{tr('Salin Tautan', 'Copy Link')}</span>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Employee Directory DataTable */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          <DataTable
            data={filtered}
            getRowKey={(emp) => emp.id}
            searchPlaceholder={tr('Cari nama, NIK, jabatan...', 'Search name, NIK, job title...')}
            searchText={(emp) =>
              `${emp.full_name || ''} ${emp.nik || ''} ${emp.passport_number || ''} ${emp.job_title || ''} ${emp.department_name || ''} ${emp.branch_name || ''}`
            }
            emptyMessage={tr('Tidak ada data karyawan yang sesuai.', 'No employee data matches your filter.')}
            toolbar={
              <div className="flex items-center gap-2">
                <Filter size={15} className="text-muted-foreground shrink-0" />
                <Select value={deptFilter || '__all__'} onValueChange={(v) => setDeptFilter(v === '__all__' ? '' : v)}>
                  <SelectTrigger className="w-[180px] h-9 text-xs">
                    <SelectValue placeholder={`${t.common.all} ${t.employees.department}`} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">{t.common.all} {t.employees.department}</SelectItem>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            }
            columns={[
              {
                id: 'name',
                header: `${t.employees.nik} & ${t.employees.fullName}`,
                sortValue: (emp) => emp.full_name || '',
                cell: (emp) => (
                  <div>
                    <div className="font-semibold text-foreground flex items-center gap-1.5">
                      <span>{emp.full_name}</span>
                      {emp.is_foreign_worker === 1 && (
                        <Badge variant="warning" className="text-[9px] px-1.5 py-0">
                          TKA ({emp.nationality || 'WNA'})
                        </Badge>
                      )}
                    </div>
                    <div className="text-[11px] text-muted-foreground font-mono">
                      {emp.nik} {emp.passport_number ? `• ${t.employees.passportNumber}: ${emp.passport_number}` : ''}
                    </div>
                  </div>
                ),
              },
              {
                id: 'job',
                header: `${t.employees.jobTitle} & ${t.employees.department}`,
                sortValue: (emp) => emp.job_title || '',
                cell: (emp) => (
                  <div>
                    <div className="font-medium text-foreground flex items-center gap-1.5 flex-wrap">
                      <span>{emp.job_title}</span>
                      {emp.level_code && (
                        <Badge
                          className="text-[10px] px-1.5 py-0 border-transparent text-white"
                          style={{ backgroundColor: emp.level_color || '#2563EB' }}
                          title={emp.level_name || emp.level_code}
                        >
                          {emp.level_code}
                        </Badge>
                      )}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {emp.department_name || '-'}
                      {emp.level_name ? ` · ${emp.level_name}` : ''}
                    </div>
                  </div>
                ),
              },
              {
                id: 'branch',
                header: t.employees.branch,
                sortValue: (emp) => emp.branch_name || '',
                cell: (emp) => <span className="text-foreground/85">{emp.branch_name || '-'}</span>,
              },
              {
                id: 'status',
                header: t.employees.employmentStatus,
                sortValue: (emp) => emp.employment_status || '',
                cell: (emp) => (
                  <Badge variant="secondary" className="text-[10px]">
                    {emp.employment_status}
                  </Badge>
                ),
              },
              {
                id: 'ptkp',
                header: t.employees.ptkpStatus,
                sortValue: (emp) => emp.ptkp_status || '',
                cell: (emp) => <span className="font-semibold text-foreground/85">{emp.ptkp_status}</span>,
              },
              ...(isOwnerAdmin
                ? [
                    {
                      id: 'salary',
                      header: t.employees.baseSalary,
                      sortValue: (emp) => Number(emp.base_salary || 0),
                      cell: (emp) => (
                        <span className="font-mono font-semibold text-foreground">{formatCurrency(emp.base_salary)}</span>
                      ),
                    } as DataTableColumn<any>,
                  ]
                : []),
              {
                id: 'actions',
                header: t.common.action,
                headerClassName: 'text-right',
                className: 'text-right',
                cell: (emp) => (
                  <div className="flex items-center justify-end gap-1">
                    <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                      <Link to={`/employees/${emp.id}`} title={tr('Lihat Detail Karyawan', 'View Employee Details')}>
                        <Eye size={14} />
                      </Link>
                    </Button>
                    {isOwnerAdmin && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal size={15} />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => navigate(`/employees/${emp.id}/edit`)}>
                            <Edit size={14} className="mr-2 text-muted-foreground" />
                            {tr('Edit Data Karyawan', 'Edit Employee Data')}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={resendingId === emp.id}
                            onClick={() => handleResendInvite(emp.id)}
                          >
                            <Mail size={14} className="mr-2 text-muted-foreground" />
                            {tr('Kirim Ulang Email Aktivasi', 'Resend Activation Email')}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setDeletingEmp(emp)}
                          >
                            <Trash2 size={14} className="mr-2" />
                            {tr('Hapus Karyawan', 'Delete Employee')}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </CardContent>
      </Card>


      {/* DELETE CONFIRMATION MODAL */}
      <Dialog open={Boolean(deletingEmp)} onOpenChange={(open) => !open && setDeletingEmp(null)}>
        <DialogContent className="max-w-md p-0">
          {deletingEmp && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-destructive">
                  <Trash2 className="h-4 w-4" />
                  <span>{tr('Hapus Data Karyawan?', 'Delete Employee Data?')}</span>
                </DialogTitle>
                <DialogDescription className="font-mono">NIK: {deletingEmp.nik}</DialogDescription>
              </DialogHeader>

              <div className="px-6 py-4 text-xs text-muted-foreground leading-relaxed">
                {tr('Apakah Anda yakin ingin menghapus karyawan', 'Are you sure you want to delete employee')}{' '}
                <strong className="text-foreground">{deletingEmp.full_name}</strong>
                {tr('? Tindakan ini akan menghapus akun portal login, data absensi, pengajuan cuti, dan riwayat dokumen terkait.', '? This action will delete the login portal account, attendance data, leave requests, and related document history.')}
              </div>

              <DialogFooter className="bg-muted/30">
                <Button type="button" variant="outline" onClick={() => setDeletingEmp(null)}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button type="button" variant="destructive" disabled={deleting} onClick={handleDeleteEmployee}>
                  {deleting ? tr('Menghapus...', 'Deleting...') : tr('Ya, Hapus Karyawan', 'Yes, Delete Employee')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* BULK IMPORT MODAL */}
      <Dialog open={showImportModal} onOpenChange={(open) => !open && setShowImportModal(false)}>
        <DialogContent className="max-w-2xl p-0">
          <DialogHeader>
            <DialogTitle>{tr('Bulk Import Karyawan dari Excel / CSV', 'Bulk Import Employees from Excel / CSV')}</DialogTitle>
            <DialogDescription>
              {tr('Unggah file spreadsheet berisikan data awal karyawan. Sistem akan memvalidasi status PTKP, NIK, dan nomor KTP per baris.', 'Upload a spreadsheet file containing initial employee data. The system will validate PTKP status, NIK, and KTP number for each row.')}
            </DialogDescription>
          </DialogHeader>

          <div className="p-6 space-y-4 overflow-y-auto max-h-[65vh]">
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" onClick={downloadSampleTemplate}>
                <FileSpreadsheet size={15} className="text-emerald-600" />
                <span>{tr('Unduh Template Excel Resmi', 'Download Official Excel Template')}</span>
              </Button>
              <Button asChild>
                <label className="cursor-pointer">
                  <Upload size={15} />
                  <span>{tr('Pilih File Excel (.xlsx / .csv)', 'Choose Excel File (.xlsx / .csv)')}</span>
                  <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} className="hidden" />
                </label>
              </Button>
            </div>

            {importRows.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-foreground">
                  {tr(
                    `${importRows.length} baris data karyawan terbaca dari file.`,
                    `${importRows.length} rows of employee data read from the file.`
                  )}
                </p>
                <div className="max-h-44 overflow-y-auto rounded-xl border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>NIK</TableHead>
                        <TableHead>{tr('Nama Lengkap', 'Full Name')}</TableHead>
                        <TableHead>PTKP</TableHead>
                        <TableHead>{tr('Jabatan', 'Job Title')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {importRows.slice(0, 10).map((r, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-mono text-xs">{r.nik}</TableCell>
                          <TableCell className="font-medium text-xs">{r.full_name}</TableCell>
                          <TableCell className="text-xs">{r.ptkp_status}</TableCell>
                          <TableCell className="text-xs">{r.job_title}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {importRows.length > 10 && (
                  <p className="text-[11px] text-muted-foreground">
                    {tr(`Menampilkan 10 dari ${importRows.length} baris.`, `Showing 10 of ${importRows.length} rows.`)}
                  </p>
                )}
              </div>
            )}

            {importErrors.length > 0 && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs text-destructive space-y-1 max-h-36 overflow-y-auto">
                <strong className="block">{tr('Kesalahan Validasi:', 'Validation Errors:')}</strong>
                {importErrors.map((err, i) => (
                  <p key={i} className="text-[11px]">• {err.error}</p>
                ))}
              </div>
            )}
          </div>

          <DialogFooter className="bg-muted/30">
            <Button type="button" variant="outline" onClick={() => setShowImportModal(false)}>
              {tr('Batal', 'Cancel')}
            </Button>
            <Button
              type="button"
              disabled={importRows.length === 0 || importing}
              onClick={handleExecuteImport}
            >
              {importing
                ? tr('Mengimpor...', 'Importing...')
                : tr(`Proses Impor ${importRows.length} Karyawan`, `Import ${importRows.length} Employees`)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};