import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import {
  DollarSign,
  Plus,
  RefreshCw,
  Lock,
  AlertTriangle,
  CheckCircle2,
  Archive,
  Download,
  Eye,
  Edit,
  Send,
  Trash2,
  Calendar,
  Users,
  TrendingUp,
  ChevronRight,
  ChevronLeft,
  Clock,
  FileSpreadsheet,
  AlertCircle,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { confirmAction } from '@/components/ui/confirm-dialog';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
import { apiFetch, downloadFile, getLocalDateString } from '../api';
import { TableSkeleton } from '../components/Skeleton';
import { PayslipModal } from '../components/PayslipModal';
import { PayrollAdjustModal } from '../components/payroll/PayrollAdjustModal';
import { MobileMonthPicker } from '../components/pickers/MobileMonthPicker';

export const HRPayroll: React.FC = () => {
  const { isOwnerAdmin, isFinance } = useAuth();
  const { t, tr, lang, formatCurrency, formatDate } = useLanguage();

  const statusLabel = (status?: string) => {
    switch (status) {
      case 'draft':
        return tr('Draf', 'Draft');
      case 'inputs_pulled':
        return tr('Input Ditarik', 'Inputs Pulled');
      case 'calculating':
        return tr('Menghitung', 'Calculating');
      case 'calculated':
        return tr('Sudah Dihitung', 'Calculated');
      case 'locked':
        return tr('Terkunci', 'Locked');
      case 'paid':
        return tr('Sudah Dibayar', 'Paid');
      default:
        return status || '';
    }
  };

  const statusBadgeVariant = (status?: string): 'success' | 'info' | 'warning' | 'secondary' => {
    switch (status) {
      case 'paid':
        return 'success';
      case 'locked':
        return 'info';
      case 'calculated':
        return 'info';
      case 'draft':
        return 'warning';
      default:
        return 'secondary';
    }
  };

  const statusPillClass = (status?: string) => {
    if (status === 'locked') {
      return 'border-purple-500/30 bg-purple-500/15 text-purple-700 dark:text-purple-300';
    }
    return '';
  };

  const exceptionTypeLabel = (type?: string) => {
    switch (type) {
      case 'missing_attendance':
        return tr('Presensi Tidak Ditemukan', 'Missing Attendance');
      case 'unapproved_overtime':
        return tr('Lembur Belum Disetujui', 'Unapproved Overtime');
      case 'below_umk':
        return tr('Di Bawah UMK', 'Below UMK');
      case 'new_joiner':
        return tr('Karyawan Baru', 'New Joiner');
      case 'resignation':
        return tr('Resign', 'Resignation');
      case 'salary_change':
        return tr('Perubahan Gaji', 'Salary Change');
      default:
        return type || '';
    }
  };

  const resolutionOptionsFor = (type?: string) => {
    if (type === 'missing_attendance') {
      return [
        {
          code: 'attendance_completed',
          label: tr('Presensi sudah dilengkapi', 'Attendance completed'),
          desc: tr('Log presensi sudah diperbaiki atau ditambahkan di menu Presensi.', 'Attendance logs were fixed or added in the Attendance menu.'),
        },
        {
          code: 'approved_leave',
          label: tr('Cuti / izin disetujui', 'Approved leave'),
          desc: tr('Hari yang kosong adalah cuti atau izin yang sudah disetujui.', 'The missing day is approved leave or permission.'),
        },
        {
          code: 'alpha',
          label: tr('Alpa — potong otomatis', 'Alpha — deduct automatically'),
          desc: tr('Tidak ada alasan. Gaji dipotong 1 hari kerja pada perhitungan payroll.', 'No justification. One working day is deducted from payroll.'),
        },
        {
          code: 'accepted_as_is',
          label: tr('Diterima apa adanya', 'Accepted as is'),
          desc: tr('Selisih presensi diketahui dan diterima untuk periode ini.', 'The attendance gap is known and accepted for this period.'),
        },
      ];
    }
    if (type === 'unapproved_overtime') {
      return [
        {
          code: 'overtime_approved',
          label: tr('Lembur sudah disetujui', 'Overtime approved'),
          desc: tr('Pengajuan lembur sudah disetujui dan akan dihitung.', 'The overtime request is approved and will be counted.'),
        },
        {
          code: 'accepted_as_is',
          label: tr('Tidak dihitung', 'Not counted'),
          desc: tr('Lembur tidak dimasukkan ke payroll periode ini.', 'Overtime will not be included in this payroll period.'),
        },
      ];
    }
    if (type === 'below_umk') {
      return [
        {
          code: 'salary_adjusted',
          label: tr('Gaji sudah disesuaikan', 'Salary adjusted'),
          desc: tr('Gaji pokok sudah dinaikkan sesuai UMK cabang.', 'Base salary has been raised to the branch minimum wage.'),
        },
        {
          code: 'accepted_as_is',
          label: tr('Diterima di bawah UMK', 'Accepted below UMK'),
          desc: tr('Selisih UMK diketahui dan diterima untuk periode ini.', 'The minimum-wage gap is known and accepted for this period.'),
        },
      ];
    }
    return [
      {
        code: 'accepted_as_is',
        label: tr('Diterima apa adanya', 'Accepted as is'),
        desc: tr('Pengecualian diketahui dan tidak perlu tindakan lain.', 'The exception is known and needs no further action.'),
      },
      {
        code: 'other',
        label: tr('Lainnya', 'Other'),
        desc: tr('Tambahkan catatan untuk menjelaskan penyelesaiannya.', 'Add a note to explain the resolution.'),
      },
    ];
  };

  const resolutionLabel = (code?: string) => {
    switch (code) {
      case 'attendance_completed':
        return tr('Presensi dilengkapi', 'Attendance completed');
      case 'approved_leave':
        return tr('Cuti / izin', 'Approved leave');
      case 'overtime_approved':
        return tr('Lembur disetujui', 'Overtime approved');
      case 'salary_adjusted':
        return tr('Gaji disesuaikan', 'Salary adjusted');
      case 'accepted_as_is':
        return tr('Diterima apa adanya', 'Accepted as is');
      case 'alpha':
        return tr('Alpa (dipotong)', 'Alpha (deducted)');
      case 'other':
        return tr('Lainnya', 'Other');
      default:
        return '';
    }
  };

  const [runs, setRuns] = useState<any[]>([]);
  const [selectedRun, setSelectedRun] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [exceptions, setExceptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [view, setView] = useState<'list' | 'detail'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Modals
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showThrModal, setShowThrModal] = useState(false);
  const [thrPaymentDate, setThrPaymentDate] = useState(getLocalDateString());
  const [creatingThr, setCreatingThr] = useState(false);
  const [periodStart, setPeriodStart] = useState('2026-09-25');
  const [periodEnd, setPeriodEnd] = useState('2026-10-25');
  const [paymentDate, setPaymentDate] = useState('2026-10-25');
  const [periodMonth, setPeriodMonth] = useState('2026-10');
  const [runTitle, setRunTitle] = useState(tr('Gaji Periode Oktober 2026', 'October 2026 Payroll Period'));

  const handlePeriodMonthChange = (month: string) => {
    setPeriodMonth(month);
    const [yearStr, monthStr] = month.split('-');
    const year = Number(yearStr);
    const monthNumber = Number(monthStr);
    const prev = new Date(year, monthNumber - 2, 1);
    const prevMonth = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
    const label = new Date(year, monthNumber - 1, 1).toLocaleDateString(
      lang === 'id' ? 'id-ID' : 'en-US',
      { month: 'long', year: 'numeric' }
    );

    setPeriodStart(`${prevMonth}-25`);
    setPeriodEnd(`${month}-25`);
    setPaymentDate(`${month}-25`);
    setRunTitle(`${tr('Gaji Periode', 'Payroll Period')} ${label}`);
  };

  // Adjust item modal
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [adjustItem, setAdjustItem] = useState<any>(null);
  const [attBonus, setAttBonus] = useState('0');
  const [commBonus, setCommBonus] = useState('0');
  const [otherDed, setOtherDed] = useState('0');
  const [otherReason, setOtherReason] = useState('');
  const [payFullMonth, setPayFullMonth] = useState(false);

  // Payslip detail modal
  const [selectedPayslip, setSelectedPayslip] = useState<any>(null);
  const setMsg = (next: { type: 'success' | 'error' | 'info' | 'warning'; text: string } | null) => {
    if (!next) return;
    if (next.type === 'success') toast.success(next.text);
    else if (next.type === 'error') toast.error(next.text);
    else toast(next.text);
  };

  // Resolve exception modal
  const [resolveException, setResolveException] = useState<any>(null);
  const [resolutionCode, setResolutionCode] = useState('accepted_as_is');
  const [showExceptionCalendar, setShowExceptionCalendar] = useState(false);
  const [calendarEmployeeId, setCalendarEmployeeId] = useState<string>('all');
  const [selectedExceptionIds, setSelectedExceptionIds] = useState<string[]>([]);
  const [bulkResolving, setBulkResolving] = useState(false);
  const [bulkResolutionCode, setBulkResolutionCode] = useState('attendance_completed');
  const [resolutionNote, setResolutionNote] = useState('');

  // Drag-to-select on the exception calendar. `anchor` is where the press
  // started; the range ref tracks the live span while dragging. The state copy
  // exists only to repaint the preview — reading state inside the pointerup
  // handler would see a stale value, since state updates are async.
  const dragAnchorRef = useRef<string | null>(null);
  const dragMovedRef = useRef(false);
  const justDraggedRef = useRef(false);
  const dragRangeRef = useRef<{ from: string; to: string } | null>(null);
  const [dragRange, setDragRange] = useState<{ from: string; to: string } | null>(null);

  const setDrag = (range: { from: string; to: string } | null) => {
    dragRangeRef.current = range;
    setDragRange(range);
  };

  const scrollTop = () => {
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loadRuns = async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await apiFetch('/payroll/runs');
      setRuns(res.runs || []);
    } catch (err: any) {
      console.warn('Payroll runs err:', err.message);
    } finally {
      if (silent) setRefreshing(false);
      else setLoading(false);
    }
  };

  const loadRunData = async (run: any) => {
    try {
      const [recapRes, excRes] = await Promise.all([
        apiFetch(`/payroll/runs/${run.id}/recap`),
        apiFetch(`/payroll/runs/${run.id}/exceptions`),
      ]);
      setItems(recapRes.items || []);
      setExceptions(excRes.exceptions || []);
    } catch (err: any) {
      console.warn('Load run items err:', err.message);
    }
  };

  const selectRun = async (run: any) => {
    setSelectedRun(run);
    setView('detail');
    await loadRunData(run);
  };

  const openRun = (run: any) => {
    scrollTop();
    selectRun(run);
  };

  const backToList = () => {
    setView('list');
    setSelectedRun(null);
    setItems([]);
    setExceptions([]);
    scrollTop();
  };

  useEffect(() => {
    loadRuns();
  }, []);

  // Step 1: Open Period
  const handleOpenRun = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/payroll/runs', {
        method: 'POST',
        body: JSON.stringify({
          period_start: periodStart,
          period_end: periodEnd,
          payment_date: paymentDate,
          title: runTitle,
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowOpenModal(false);
      const list = await apiFetch('/payroll/runs');
      const nextRuns = list.runs || [];
      setRuns(nextRuns);
      const created = nextRuns.find((run: any) => run.id === res.runId);
      if (created) openRun(created);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  // Step 2: Pull Inputs
  const handlePullInputs = async () => {
    if (!selectedRun) return;
    try {
      const res = await apiFetch(`/payroll/runs/${selectedRun.id}/pull-inputs`, { method: 'POST' });
      setMsg({ type: 'success', text: res.message });
      selectRun({ ...selectedRun, status: 'calculated' });
      loadRuns(true);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  // Step 3: Resolve Exception
  const openResolveException = (exc: any) => {
    setResolveException(exc);
    setResolutionCode(resolutionOptionsFor(exc.exception_type)[0].code);
    setResolutionNote('');
  };

  const handleResolveException = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!resolveException) return;
    try {
      await apiFetch(`/payroll/runs/${selectedRun.id}/exceptions/${resolveException.id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({
          resolution_code: resolutionCode,
          resolution_note: resolutionNote || null,
        }),
      });
      setMsg({
        type: 'success',
        text: tr('Pengecualian berhasil diselesaikan.', 'Exception resolved successfully.'),
      });
      setResolveException(null);
      // Reload the run in place so the calendar (and its month grid) stays open.
      await loadRunData(selectedRun);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  // Clear a stale multi-select whenever the calendar switches employee.
  const changeCalendarEmployee = (employeeId: string) => {
    setCalendarEmployeeId(employeeId);
    setSelectedExceptionIds([]);
    setDrag(null);
    dragAnchorRef.current = null;
  };

  const handleBulkResolve = async (employeeId: string) => {
    if (selectedExceptionIds.length === 0) return;
    setBulkResolving(true);
    try {
      const res = await apiFetch(`/payroll/runs/${selectedRun.id}/exceptions/bulk-resolve`, {
        method: 'POST',
        body: JSON.stringify({
          employee_id: employeeId,
          exception_ids: selectedExceptionIds,
          resolution_code: bulkResolutionCode,
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setSelectedExceptionIds([]);
      await loadRunData(selectedRun);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setBulkResolving(false);
    }
  };

  // Step 4: Adjust Item
  const handleSaveAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem || !selectedRun) return;
    try {
      const res = await apiFetch(`/payroll/runs/${selectedRun.id}/adjust-item`, {
        method: 'POST',
        body: JSON.stringify({
          item_id: adjustItem.id,
          attendance_bonus: attBonus,
          commission_bonus: commBonus,
          other_deductions: otherDed,
          other_deductions_reason: otherReason || (payFullMonth ? 'Full month pay override (no prorate)' : ''),
          pay_full_month: payFullMonth,
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowAdjustModal(false);
      selectRun(selectedRun);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleToggleFullMonth = async (it: any) => {
    if (!selectedRun) return;
    const currentlyFull = Number(it.prorated_salary) >= Number(it.base_salary);
    const nextFull = !currentlyFull;
    try {
      const res = await apiFetch(`/payroll/runs/${selectedRun.id}/adjust-item`, {
        method: 'POST',
        body: JSON.stringify({
          item_id: it.id,
          pay_full_month: nextFull,
          other_deductions_reason: nextFull
            ? 'Full month pay override (no prorate)'
            : 'Reverted to prorated salary',
        }),
      });
      setMsg({ type: 'success', text: res.message });
      selectRun(selectedRun);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  // Delete a period (from list or detail)
  const deleteRun = async (run: any) => {
    if (!run) return;
    const confirmed = await confirmAction({
      title: tr('Hapus Periode Payroll', 'Delete Payroll Period'),
      description: tr(
        `Hapus periode "${run.title}"? Semua item payroll dan pengecualian pada periode ini akan dihapus.`,
        `Delete period "${run.title}"? All payroll items and exceptions in this period will be removed.`
      ),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!confirmed) return;

    try {
      const res = await apiFetch(`/payroll/runs/${run.id}`, { method: 'DELETE' });
      setMsg({ type: 'success', text: res.message });
      if (selectedRun?.id === run.id) {
        setSelectedRun(null);
        setItems([]);
        setExceptions([]);
        setView('list');
      }
      const list = await apiFetch('/payroll/runs');
      setRuns(list.runs || []);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  // Step 5: Lock Run
  const handleLockRun = async () => {
    if (!selectedRun) return;
    const confirmed = await confirmAction({
      title: tr('Kunci Periode Payroll', 'Lock Payroll Period'),
      description: tr(
        'Apakah Anda yakin ingin mengunci periode penggajian ini? Payroll yang sudah dikunci TIDAK DAPAT diubah lagi.',
        'Are you sure you want to lock this payroll period? A locked payroll CANNOT be changed anymore.'
      ),
      confirmLabel: tr('Kunci Periode', 'Lock Period'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!confirmed) return;

    try {
      const res = await apiFetch(`/payroll/runs/${selectedRun.id}/lock`, { method: 'POST' });
      setMsg({ type: 'success', text: res.message });
      selectRun({ ...selectedRun, status: 'locked' });
      loadRuns(true);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  // Step 6: Finance Pays & Sends Email
  const handlePayRun = async () => {
    if (!selectedRun) return;
    const confirmed = await confirmAction({
      title: tr('Konfirmasi Pembayaran Gaji', 'Confirm Salary Payment'),
      description: tr(
        'Konfirmasi pembayaran gaji? Sistem akan mengirimkan notifikasi slip gaji otomatis via email ke seluruh karyawan.',
        'Confirm salary payment? The system will automatically email payslip notifications to all employees.'
      ),
      confirmLabel: tr('Konfirmasi Pembayaran', 'Confirm Payment'),
      cancelLabel: tr('Batal', 'Cancel'),
    });
    if (!confirmed) return;

    try {
      const res = await apiFetch(`/payroll/runs/${selectedRun.id}/pay`, { method: 'POST' });
      setMsg({ type: 'success', text: res.message });
      selectRun({ ...selectedRun, status: 'paid' });
      loadRuns(true);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleCreateThr = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreatingThr(true);
    setMsg(null);
    try {
      const res = await apiFetch('/payroll/runs/thr', {
        method: 'POST',
        body: JSON.stringify({ payment_date: thrPaymentDate }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowThrModal(false);
      const runsRes = await apiFetch('/payroll/runs');
      setRuns(runsRes.runs || []);
      const created = (runsRes.runs || []).find((run: any) => run.id === res.runId);
      if (created) openRun(created);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setCreatingThr(false);
    }
  };

  const downloadBankFile = async (format: 'BCA' | 'MANDIRI') => {
    if (!selectedRun) return;
    try {
      const filename = `${format === 'BCA' ? 'KlikBCA' : 'Mandiri_MCM'}_${selectedRun.period_end || 'export'}.csv`;
      await downloadFile(`/payroll/runs/${selectedRun.id}/bank-file?format=${format}`, filename);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal mengunduh file bank transfer', 'Failed to download bank transfer file'));
    }
  };

  const handleExportClaimZip = async () => {
    if (!selectedRun) return;
    const month = (selectedRun.period_end || selectedRun.period_start || '').slice(0, 7);
    try {
      await downloadFile(
        `/kasbon/claims/export-all-zip?month=${month}&include_salary=true&salary_only=true`,
        `Claim_Expenses_All_Employees_${month}.zip`
      );
    } catch (err: any) {
      toast.error(
        err.message ||
          tr('Gagal mengunduh ZIP Claim Sheet Karyawan', 'Failed to download the Employee Claim Sheet ZIP')
      );
    }
  };

  const isLocked = selectedRun?.status === 'locked' || selectedRun?.status === 'paid';
  const isPaid = selectedRun?.status === 'paid';
  const unresolvedExceptions = exceptions.filter((e) => !e.resolved).length;

  const initials = (name?: string) =>
    (name || '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0])
      .join('')
      .toUpperCase();

  const filteredRuns = runs.filter((run) => {
    const matchesStatus = statusFilter === 'all' || run.status === statusFilter;
    const matchesSearch =
      !search.trim() || String(run.title || '').toLowerCase().includes(search.trim().toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const statusFilters = [
    { key: 'all', label: tr('Semua', 'All'), count: runs.length },
    { key: 'draft', label: tr('Draf', 'Draft'), count: runs.filter((r) => r.status === 'draft').length },
    {
      key: 'calculated',
      label: tr('Dihitung', 'Calculated'),
      count: runs.filter((r) => r.status === 'calculated').length,
    },
    { key: 'locked', label: tr('Terkunci', 'Locked'), count: runs.filter((r) => r.status === 'locked').length },
    { key: 'paid', label: tr('Dibayar', 'Paid'), count: runs.filter((r) => r.status === 'paid').length },
  ];

  const steps = [
    { n: 1, label: tr('Buka Periode', 'Open Period'), done: !!selectedRun, warn: false },
    { n: 2, label: tr('Tarik & Hitung', 'Pull & Calculate'), done: items.length > 0, warn: false },
    {
      n: 3,
      label: tr('Pengecualian', 'Exceptions'),
      done: items.length > 0 && (unresolvedExceptions === 0 || isLocked),
      warn: !isLocked && unresolvedExceptions > 0,
    },
    { n: 4, label: tr('Kunci', 'Lock'), done: isLocked, warn: false },
    { n: 5, label: tr('Bayar', 'Pay'), done: isPaid, warn: false },
  ];
  const currentStepIndex = steps.findIndex((step) => !step.done);

  const nextAction = (() => {
    if (!selectedRun) return null;
    if (isPaid) {
      return {
        tone: 'emerald' as const,
        icon: CheckCircle2,
        title: tr('Payroll selesai', 'Payroll completed'),
        desc: tr(
          'Slip gaji sudah dirilis ke seluruh karyawan pada periode ini.',
          'Payslips have been released to all employees for this period.'
        ),
        label: null as string | null,
        onClick: undefined as (() => void) | undefined,
        disabled: false,
      };
    }
    if (isLocked) {
      return {
        tone: 'emerald' as const,
        icon: Send,
        title: tr('Siap dibayar', 'Ready for payment'),
        desc: tr(
          'Periode sudah terkunci. Konfirmasi pembayaran untuk merilis slip gaji.',
          'The period is locked. Confirm payment to release payslips.'
        ),
        label: tr('Konfirmasi Pembayaran', 'Confirm Payment'),
        onClick: handlePayRun,
        disabled: !(isOwnerAdmin || isFinance),
      };
    }
    if (items.length === 0) {
      return {
        tone: 'blue' as const,
        icon: RefreshCw,
        title: tr('Tarik data penggajian', 'Pull payroll inputs'),
        desc: tr(
          'Tarik presensi, lembur, kasbon, dan klaim yang disetujui untuk periode ini.',
          'Pull attendance, overtime, advances, and approved claims for this period.'
        ),
        label: tr('Tarik & Hitung', 'Pull & Calculate'),
        onClick: handlePullInputs,
        disabled: !isOwnerAdmin,
      };
    }
    return {
      tone: 'purple' as const,
      icon: Lock,
      title:
        unresolvedExceptions > 0
          ? tr(`${unresolvedExceptions} pengecualian belum selesai`, `${unresolvedExceptions} unresolved exceptions`)
          : tr('Siap dikunci', 'Ready to lock'),
      desc:
        unresolvedExceptions > 0
          ? tr(
              'Anda tetap bisa mengunci, tetapi tinjau peringatan di bawah terlebih dahulu.',
              'You can still lock, but review the warnings below first.'
            )
          : tr(
              'Tinjau perhitungan lalu kunci periode agar tidak bisa diubah lagi.',
              'Review the calculations, then lock the period to make it immutable.'
            ),
      label: tr('Kunci Payroll Run', 'Lock Payroll Run'),
      onClick: handleLockRun,
      disabled: !isOwnerAdmin,
    };
  })();

  const toneShell = {
    blue: 'border-blue-500/30 bg-blue-500/10',
    purple: 'border-purple-500/30 bg-purple-500/10',
    emerald: 'border-emerald-500/30 bg-emerald-500/10',
  };
  const toneTile = {
    blue: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
    purple: 'bg-purple-500/15 text-purple-600 dark:text-purple-400',
    emerald: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  };
  const toneButton = {
    blue: 'bg-blue-600 hover:bg-blue-700 text-white',
    purple: 'bg-purple-600 hover:bg-purple-700 text-white',
    emerald: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  };

  const netRatio =
    selectedRun?.total_gross > 0
      ? Math.max(0, Math.min(100, Math.round((selectedRun.total_take_home / selectedRun.total_gross) * 100)))
      : 0;

  const metrics = selectedRun
    ? [
        {
          label: tr('Karyawan', 'Employees'),
          value: String(items.length),
          sub: tr('dalam run ini', 'in this run'),
          icon: Users,
          valueClass: 'text-foreground',
          iconClass: 'bg-muted text-muted-foreground',
        },
        {
          label: t.payroll.grossEarnings,
          value: formatCurrency(selectedRun.total_gross),
          sub: tr('sebelum potongan', 'before deductions'),
          icon: TrendingUp,
          valueClass: 'text-foreground',
          iconClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        },
        {
          label: t.payroll.totalDeductions,
          value: formatCurrency(selectedRun.total_deductions),
          sub: tr('BPJS, PPh 21, kasbon', 'BPJS, PPh 21, advances'),
          icon: AlertCircle,
          valueClass: 'text-rose-600 dark:text-rose-400',
          iconClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
        },
        {
          label: t.payroll.takeHomePay,
          value: formatCurrency(selectedRun.total_take_home),
          sub: tr('Beban perusahaan', 'Employer cost') + `: ${formatCurrency(selectedRun.total_employer_cost)}`,
          icon: DollarSign,
          valueClass: 'text-blue-600 dark:text-blue-400',
          iconClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
        },
      ]
    : [];

  return (
    <div className="space-y-6">

      {view === 'list' || !selectedRun ? (
        /* ============================= LIST ============================= */
        <>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h1 className="text-2xl font-black tracking-tight text-foreground">{t.payroll.title}</h1>
              <p className="text-xs text-muted-foreground">{t.payroll.subtitle}</p>
            </div>
            {isOwnerAdmin && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  onClick={() => {
                    setPeriodMonth(periodEnd.slice(0, 7));
                    setShowOpenModal(true);
                  }}
                  className="gap-2"
                >
                  <Plus size={16} />
                  <span>{t.payroll.openPeriod}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowThrModal(true)}
                  className="gap-2"
                >
                  <Plus size={16} />
                  <span>{tr('Proses THR', 'Process THR')}</span>
                </Button>
              </div>
            )}
          </div>

          <Card className="overflow-hidden rounded-3xl">
            {/* Toolbar */}
            <div className="flex flex-col gap-3 border-b border-border p-4 md:p-5">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="relative w-full md:max-w-xs">
                  <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={tr('Cari periode...', 'Search period...')}
                    className="pl-9 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    {filteredRuns.length} {tr('dari', 'of')} {runs.length} {tr('periode', 'periods')}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => loadRuns(true)}
                    disabled={refreshing}
                    title={tr('Muat ulang', 'Refresh')}
                    className="h-8 w-8"
                  >
                    <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {statusFilters.map((filter) => (
                  <Button
                    key={filter.key}
                    type="button"
                    size="sm"
                    variant={statusFilter === filter.key ? 'default' : 'secondary'}
                    onClick={() => setStatusFilter(filter.key)}
                    className="h-7 gap-1 rounded-full px-3 text-[10px] font-bold"
                  >
                    <span>{filter.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[9px] ${
                        statusFilter === filter.key ? 'bg-primary-foreground/20' : 'bg-background/80'
                      }`}
                    >
                      {filter.count}
                    </span>
                  </Button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableSkeleton rows={6} columns={8} />
                </Table>
              </div>
            ) : runs.length === 0 ? (
              <div className="p-10 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <DollarSign size={28} />
                </div>
                <h3 className="mt-4 text-lg font-black text-foreground">
                  {tr('Belum ada periode payroll', 'No payroll period yet')}
                </h3>
                <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
                  {tr(
                    'Buka periode pertama untuk menarik presensi, lembur, kasbon, dan klaim yang disetujui.',
                    'Open your first period to pull attendance, overtime, advances, and approved claims.'
                  )}
                </p>
                {isOwnerAdmin && (
                  <Button
                    type="button"
                    onClick={() => setShowOpenModal(true)}
                    className="mt-5 gap-2"
                  >
                    <Plus size={16} />
                    {t.payroll.openPeriod}
                  </Button>
                )}
              </div>
            ) : filteredRuns.length === 0 ? (
              <div className="p-10 text-center text-xs text-muted-foreground">
                {tr('Tidak ada periode yang cocok dengan filter.', 'No periods match the current filter.')}
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden overflow-x-auto md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="px-5">{tr('Periode', 'Period')}</TableHead>
                        <TableHead>{tr('Tanggal Periode', 'Period Dates')}</TableHead>
                        <TableHead>{tr('Tanggal Bayar', 'Payment Date')}</TableHead>
                        <TableHead className="text-center">{tr('Karyawan', 'Employees')}</TableHead>
                        <TableHead className="text-right">{t.payroll.grossEarnings}</TableHead>
                        <TableHead className="text-right text-blue-600 dark:text-blue-400">{t.payroll.takeHomePay}</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                        <TableHead className="px-5 text-right">{t.common.action}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {refreshing ? (
                        Array.from({ length: 4 }).map((_, index) => (
                          <TableRow key={`skeleton-${index}`} className="animate-pulse">
                            <TableCell className="px-5"><div className="h-3 w-32 rounded bg-muted" /></TableCell>
                            <TableCell><div className="h-3 w-28 rounded bg-muted/60" /></TableCell>
                            <TableCell><div className="h-3 w-20 rounded bg-muted/60" /></TableCell>
                            <TableCell><div className="mx-auto h-3 w-8 rounded bg-muted/60" /></TableCell>
                            <TableCell><div className="ml-auto h-3 w-24 rounded bg-muted/60" /></TableCell>
                            <TableCell><div className="ml-auto h-3 w-24 rounded bg-muted" /></TableCell>
                            <TableCell><div className="mx-auto h-5 w-16 rounded-full bg-muted/60" /></TableCell>
                            <TableCell className="px-5"><div className="ml-auto h-6 w-14 rounded bg-muted/60" /></TableCell>
                          </TableRow>
                        ))
                      ) : (
                        filteredRuns.map((run) => (
                        <TableRow
                          key={run.id}
                          onClick={() => openRun(run)}
                          className="cursor-pointer"
                        >
                          <TableCell className="px-5">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-foreground">{run.title}</span>
                              {run.run_type === 'thr' && (
                                <Badge variant="success" className="px-1.5 py-0 text-[9px] uppercase">
                                  THR
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            {formatDate(run.period_start)} → {formatDate(run.period_end)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(run.payment_date)}</TableCell>
                          <TableCell className="text-center font-semibold text-foreground/85">
                            {run.employee_count || 0}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right tabular-nums text-foreground/85">
                            {formatCurrency(run.total_gross)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right font-black tabular-nums text-blue-600 dark:text-blue-400">
                            {formatCurrency(run.total_take_home)}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge
                              variant={statusBadgeVariant(run.status)}
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusPillClass(run.status)}`}
                            >
                              {statusLabel(run.status)}
                            </Badge>
                          </TableCell>
                          <TableCell className="px-5">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openRun(run);
                                }}
                                className="h-7 w-7 text-blue-600 hover:bg-blue-500/10 hover:text-blue-600"
                                title={tr('Buka periode', 'Open period')}
                              >
                                <ChevronRight size={15} />
                              </Button>
                              {isOwnerAdmin && run.status !== 'locked' && run.status !== 'paid' && (
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteRun(run);
                                  }}
                                  className="h-7 w-7 text-rose-600 hover:bg-rose-500/10 hover:text-rose-600"
                                  title={tr('Hapus periode', 'Delete period')}
                                >
                                  <Trash2 size={15} />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile cards */}
                <div className="divide-y divide-border md:hidden">
                  {refreshing ? (
                    Array.from({ length: 3 }).map((_, index) => (
                      <div key={`skeleton-mobile-${index}`} className="animate-pulse space-y-2 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1.5">
                            <div className="h-3 w-40 rounded bg-muted" />
                            <div className="h-2.5 w-28 rounded bg-muted/60" />
                          </div>
                          <div className="h-5 w-16 rounded-full bg-muted/60" />
                        </div>
                        <div className="h-12 rounded-xl bg-muted/40" />
                        <div className="h-8 rounded-xl bg-muted/60" />
                      </div>
                    ))
                  ) : (
                    filteredRuns.map((run) => (
                    <div key={run.id} onClick={() => openRun(run)} className="cursor-pointer space-y-2 p-4 active:bg-muted/30">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-black text-foreground">{run.title}</span>
                            {run.run_type === 'thr' && (
                              <Badge variant="success" className="px-1.5 py-0 text-[9px] uppercase">
                                THR
                              </Badge>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {formatDate(run.period_start)} → {formatDate(run.period_end)}
                          </div>
                        </div>
                        <Badge
                          variant={statusBadgeVariant(run.status)}
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusPillClass(run.status)}`}
                        >
                          {statusLabel(run.status)}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/30 p-2.5 text-[10px]">
                        <div>
                          <div className="font-semibold text-muted-foreground">{tr('Karyawan', 'Employees')}</div>
                          <div className="mt-0.5 font-bold text-foreground">{run.employee_count || 0}</div>
                        </div>
                        <div>
                          <div className="font-semibold text-muted-foreground">{t.payroll.grossEarnings}</div>
                          <div className="mt-0.5 truncate font-bold tabular-nums text-foreground">
                            {formatCurrency(run.total_gross)}
                          </div>
                        </div>
                        <div>
                          <div className="font-semibold text-muted-foreground">{tr('Bersih', 'Net')}</div>
                          <div className="mt-0.5 truncate font-bold tabular-nums text-blue-600 dark:text-blue-400">
                            {formatCurrency(run.total_take_home)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="h-8 flex-1 gap-1.5 text-[11px]"
                        >
                          <ChevronRight size={13} />
                          {tr('Buka Periode', 'Open Period')}
                        </Button>
                        {isOwnerAdmin && run.status !== 'locked' && run.status !== 'paid' && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteRun(run);
                            }}
                            className="h-8 w-8 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 hover:text-rose-600"
                          >
                            <Trash2 size={13} />
                          </Button>
                        )}
                      </div>
                    </div>
                    ))
                  )}
                </div>
              </>
            )}
          </Card>
        </>
      ) : (
        /* ============================= DETAIL ============================= */
        <>
          <div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={backToList}
              className="gap-1.5 px-2 text-muted-foreground hover:text-foreground"
            >
              <ChevronLeft size={15} />
              {tr('Kembali ke Daftar Payroll', 'Back to Payroll List')}
            </Button>

            <Card className="mt-3 rounded-3xl">
              <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    <Calendar size={20} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="truncate text-lg font-black tracking-tight text-foreground">{selectedRun.title}</h1>
                      <Badge
                        variant={statusBadgeVariant(selectedRun.status)}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusPillClass(selectedRun.status)}`}
                      >
                        {statusLabel(selectedRun.status)}
                      </Badge>
                      {selectedRun.run_type === 'thr' && (
                        <Badge variant="success" className="px-2 py-0.5 text-[9px] uppercase">
                          THR
                        </Badge>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={12} />
                        {formatDate(selectedRun.period_start)} → {formatDate(selectedRun.period_end)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} />
                        {tr('Bayar', 'Pay')} {formatDate(selectedRun.payment_date)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users size={12} />
                        {items.length} {tr('karyawan', 'employees')}
                      </span>
                    </div>
                  </div>
                </div>

                {!isLocked && isOwnerAdmin && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteRun(selectedRun)}
                    className="shrink-0 gap-1.5 self-start text-rose-600 hover:bg-rose-500/10 hover:text-rose-600"
                  >
                    <Trash2 size={14} />
                    {tr('Hapus Periode', 'Delete Period')}
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>

          {/* WORKFLOW + NEXT ACTION */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="rounded-3xl lg:col-span-2">
              <CardContent className="p-5">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-foreground">{tr('Alur Payroll', 'Payroll Workflow')}</h3>
                    <p className="text-[11px] text-muted-foreground">
                      {tr('Klik langkah demi langkah sampai periode dibayar.', 'Move step by step until the period is paid.')}
                    </p>
                  </div>
                  <Badge variant="secondary" className="rounded-full px-3 py-1 text-[10px] font-bold">
                    {tr('Langkah', 'Step')} {currentStepIndex === -1 ? steps.length : currentStepIndex + 1}/{steps.length}
                  </Badge>
                </div>

                <div className="flex min-w-0 items-start gap-1 overflow-x-auto pb-1">
                  {steps.map((step, index) => {
                    const isCurrent = index === currentStepIndex;
                    return (
                      <React.Fragment key={step.n}>
                        {index > 0 && (
                          <div
                            className={`mt-4 h-0.5 min-w-4 flex-1 rounded-full ${
                              steps[index - 1].done ? 'bg-emerald-500' : 'bg-border'
                            }`}
                          />
                        )}
                        <div className="flex w-20 shrink-0 flex-col items-center gap-1.5 text-center">
                          <div
                            className={`flex h-9 w-9 items-center justify-center rounded-full border text-xs font-black ${
                              step.done
                                ? 'border-emerald-500/40 bg-emerald-500 text-white'
                                : step.warn
                                ? 'border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                : isCurrent
                                ? 'border-blue-500/40 bg-blue-600 text-white ring-4 ring-blue-500/20'
                                : 'border-border bg-muted text-muted-foreground'
                            }`}
                          >
                            {step.done ? <CheckCircle2 size={16} /> : step.warn ? <AlertTriangle size={16} /> : step.n}
                          </div>
                          <span
                            className={`text-[10px] font-bold leading-tight ${
                              step.done
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : step.warn
                                ? 'text-amber-600 dark:text-amber-400'
                                : isCurrent
                                ? 'text-blue-600 dark:text-blue-400'
                                : 'text-muted-foreground'
                            }`}
                          >
                            {step.label}
                          </span>
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                  {!isLocked && isOwnerAdmin && (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handlePullInputs}
                        className="gap-1.5 border-blue-500/30 bg-blue-500/10 text-blue-700 hover:bg-blue-500/20 dark:text-blue-300"
                      >
                        <RefreshCw size={14} />
                        <span>{items.length > 0 ? tr('Tarik Ulang Input', 'Re-pull Inputs') : tr('Tarik Data Input', 'Pull Inputs')}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleLockRun}
                        disabled={items.length === 0}
                        className="gap-1.5 bg-purple-600 text-white hover:bg-purple-700"
                      >
                        <Lock size={14} />
                        <span>{tr('Kunci Periode', 'Lock Period')}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteRun(selectedRun)}
                        className="ml-auto gap-1.5 text-rose-600 hover:bg-rose-500/10 hover:text-rose-600"
                      >
                        <Trash2 size={14} />
                        <span>{tr('Hapus', 'Delete')}</span>
                      </Button>
                    </>
                  )}
                  {isLocked && (
                    <span className="flex items-center gap-1.5 rounded-xl bg-purple-500/10 px-3 py-2 text-xs font-bold text-purple-700 dark:text-purple-300">
                      <Lock size={14} />
                      {tr('Periode terkunci permanen', 'Period permanently locked')}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>

            <div className="flex flex-col gap-4">
              {nextAction && (
                <div className={`rounded-3xl border p-5 shadow-2xs ${toneShell[nextAction.tone]}`}>
                  <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${toneTile[nextAction.tone]}`}>
                    <nextAction.icon size={20} />
                  </div>
                  <h3 className="mt-3 text-sm font-black text-foreground">{nextAction.title}</h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{nextAction.desc}</p>
                  {nextAction.label && (
                    <Button
                      type="button"
                      onClick={nextAction.onClick}
                      disabled={nextAction.disabled}
                      className={`mt-4 w-full gap-1.5 ${toneButton[nextAction.tone]}`}
                    >
                      <nextAction.icon size={15} />
                      <span>{nextAction.label}</span>
                    </Button>
                  )}
                </div>
              )}

              <Card className="rounded-3xl">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-foreground">{tr('Unduhan & Ekspor', 'Downloads & Exports')}</h3>
                      <p className="text-[11px] text-muted-foreground">
                        {tr('File transfer bank & claim', 'Bank transfer & claim files')}
                      </p>
                    </div>
                    <FileSpreadsheet size={18} className="text-muted-foreground/50" />
                  </div>

                  <div className="mt-3 space-y-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => downloadBankFile('BCA')}
                      disabled={items.length === 0}
                      className="w-full justify-start gap-2 bg-muted/30"
                    >
                      <Download size={14} className="text-muted-foreground" />
                      <span className="flex-1 text-left">BCA (KlikBCA)</span>
                      <ChevronRight size={14} className="text-muted-foreground" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => downloadBankFile('MANDIRI')}
                      disabled={items.length === 0}
                      className="w-full justify-start gap-2 bg-muted/30"
                    >
                      <Download size={14} className="text-muted-foreground" />
                      <span className="flex-1 text-left">Mandiri (MCM)</span>
                      <ChevronRight size={14} className="text-muted-foreground" />
                    </Button>
                    <Button
                      type="button"
                      onClick={handleExportClaimZip}
                      disabled={items.length === 0}
                      className="w-full justify-start gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <Archive size={14} />
                      <span className="flex-1 text-left">{tr('Semua Claim (ZIP)', 'All Claims (ZIP)')}</span>
                      <ChevronRight size={14} className="text-emerald-100" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* METRICS */}
          {selectedRun && (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {metrics.map((metric) => (
                <Card key={metric.label} className="rounded-3xl">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-semibold text-muted-foreground">{metric.label}</span>
                      <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${metric.iconClass}`}>
                        <metric.icon size={15} />
                      </span>
                    </div>
                    <div className={`mt-2 truncate text-lg font-black tabular-nums md:text-xl ${metric.valueClass}`}>
                      {metric.value}
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-muted-foreground">{metric.sub}</div>
                    {metric.label === t.payroll.takeHomePay && (
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-blue-500/15">
                        <div className="h-full rounded-full bg-blue-600" style={{ width: `${netRatio}%` }} />
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* EXCEPTIONS */}
          {exceptions.length > 0 && (
            <div className="rounded-3xl border border-amber-500/40 bg-amber-500/10 p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-amber-800 dark:text-amber-300">
                  <AlertTriangle size={18} className="text-amber-600 dark:text-amber-400" />
                  <span>{tr('Pengecualian Payroll', 'Payroll Exceptions')}</span>
                  <Badge variant="warning" className="rounded-full px-2 py-0.5 text-[10px] font-black">
                    {exceptions.length}
                  </Badge>
                </div>
                <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  {tr(
                    `${exceptions.length - unresolvedExceptions} dari ${exceptions.length} diselesaikan`,
                    `${exceptions.length - unresolvedExceptions} of ${exceptions.length} resolved`
                  )}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
                {Array.from(
                  exceptions.reduce((map, exc) => {
                    const key = exc.employee_id || exc.full_name;
                    const entry = map.get(key) || {
                      employeeId: exc.employee_id || exc.full_name,
                      fullName: exc.full_name,
                      total: 0,
                      resolved: 0,
                      openDates: [] as string[],
                    };
                    entry.total += 1;
                    if (exc.resolved) entry.resolved += 1;
                    else if (exc.exception_date) entry.openDates.push(exc.exception_date);
                    map.set(key, entry);
                    return map;
                  }, new Map<string, { employeeId: string; fullName: string; total: number; resolved: number; openDates: string[] }>())
                ).map(([key, summary]) => {
                  const open = summary.total - summary.resolved;
                  const pct = summary.total > 0 ? Math.round((summary.resolved / summary.total) * 100) : 0;
                  return (
                    <Button
                      key={key}
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setCalendarEmployeeId(summary.employeeId);
                        setShowExceptionCalendar(true);
                      }}
                      className="block h-auto whitespace-normal rounded-2xl border-amber-500/30 bg-card p-3 text-left font-normal hover:border-amber-500 hover:bg-muted/30"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-foreground">{summary.fullName}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {open > 0
                              ? tr(`${open} hari belum diselesaikan`, `${open} days unresolved`)
                              : tr('Semua diselesaikan', 'All resolved')}
                          </div>
                        </div>
                        <Badge
                          variant={open === 0 ? 'success' : 'warning'}
                          className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black"
                        >
                          {summary.resolved}/{summary.total}
                        </Badge>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-amber-500/20">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                    </Button>
                  );
                })}
              </div>

              {!isLocked && unresolvedExceptions > 0 && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setCalendarEmployeeId('all');
                    setShowExceptionCalendar(true);
                  }}
                  className="mt-3 gap-1.5 bg-amber-600 text-white hover:bg-amber-700"
                >
                  <Calendar size={14} />
                  {tr('Buka Kalender Presensi', 'Open Attendance Calendar')}
                </Button>
              )}
            </div>
          )}

          {/* EMPLOYEES */}
          <Card className="overflow-hidden rounded-3xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-5">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  {tr('Rincian Karyawan', 'Employee Details')} <span className="text-muted-foreground">({items.length})</span>
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  {tr('Klik ikon mata untuk melihat slip gaji resmi.', 'Click the eye icon to view the official payslip.')}
                </p>
              </div>
              {unresolvedExceptions > 0 && (
                <Badge variant="warning" className="rounded-full px-3 py-1 text-[10px] font-bold">
                  {unresolvedExceptions} {tr('perlu ditinjau', 'need review')}
                </Badge>
              )}
            </div>

            {items.length === 0 ? (
              <div className="p-10 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                  <Users size={22} />
                </div>
                <p className="mt-3 text-xs font-semibold text-foreground/85">
                  {tr('Belum ada data karyawan pada periode ini.', 'No employee data in this period yet.')}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {tr('Tarik data input untuk mulai menghitung.', 'Pull inputs to start calculating.')}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden overflow-x-auto md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="px-5">{tr('Karyawan', 'Employee')}</TableHead>
                        <TableHead className="text-center">PTKP</TableHead>
                        <TableHead className="text-center">{tr('Hari', 'Days')}</TableHead>
                        <TableHead className="text-right">{tr('Gaji Pokok', 'Base Salary')}</TableHead>
                        <TableHead className="text-right">{t.payroll.grossEarnings}</TableHead>
                        <TableHead className="text-right">{t.payroll.totalDeductions}</TableHead>
                        <TableHead className="text-right text-blue-600 dark:text-blue-400">{t.payroll.takeHomePay}</TableHead>
                        <TableHead className="px-5 text-right">{t.common.action}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((it) => (
                        <TableRow key={it.id}>
                          <TableCell className="px-5 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-black text-muted-foreground">
                                {initials(it.employee_name)}
                              </span>
                              <div className="min-w-0">
                                <div className="truncate font-bold text-foreground">{it.employee_name}</div>
                                <div className="truncate text-[10px] text-muted-foreground">{it.job_title}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="px-3 py-3 text-center font-semibold text-foreground/85">{it.ptkp_status}</TableCell>
                          <TableCell className="whitespace-nowrap px-3 py-3 text-center font-medium text-muted-foreground">
                            <div>
                              {it.days_worked} / {it.expected_working_days}
                            </div>
                            {Number(it.days_worked) < Number(it.expected_working_days) && Number(it.base_salary) > 0 && (
                              !isLocked && isOwnerAdmin ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleToggleFullMonth(it)}
                                  className={`mt-1 h-5 px-1.5 text-[9px] font-bold ${
                                    Number(it.prorated_salary) >= Number(it.base_salary)
                                      ? 'bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300'
                                      : 'bg-amber-500/15 text-amber-700 hover:bg-amber-500/25 dark:text-amber-300'
                                  }`}
                                  title={
                                    Number(it.prorated_salary) >= Number(it.base_salary)
                                      ? tr('Klik untuk kembali ke prorate', 'Click to revert to prorated')
                                      : tr('Klik untuk bayar penuh 1 bulan', 'Click to pay full month (no prorate)')
                                  }
                                >
                                  {Number(it.prorated_salary) >= Number(it.base_salary)
                                    ? tr('Full Month', 'Full Month')
                                    : tr('Prorate · Set Full', 'Prorate · Set Full')}
                                </Button>
                              ) : Number(it.prorated_salary) >= Number(it.base_salary) ? (
                                <Badge variant="success" className="mt-0.5 px-1.5 py-0 text-[9px]">
                                  Full Month
                                </Badge>
                              ) : null
                            )}
                            {Number(it.alpha_days) > 0 && (
                              <Badge variant="destructive" className="mt-0.5 px-1.5 py-0 text-[9px]">
                                {tr('Alpa', 'Alpha')} {Math.min(Number(it.alpha_days), Number(it.expected_working_days) || Number(it.alpha_days))}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-foreground/85">
                            {formatCurrency(it.base_salary)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums text-foreground">
                            {formatCurrency(it.gross_earnings)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-rose-600 dark:text-rose-400">
                            <div>{formatCurrency(it.total_deductions)}</div>
                            {Number(it.alpha_deduction) > 0 && (
                              <div className="text-[9px] font-semibold text-rose-500">
                                {tr('alpa', 'alpha')} {formatCurrency(it.alpha_deduction)}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-3 py-3 text-right text-sm font-black tabular-nums text-blue-600 dark:text-blue-400">
                            {formatCurrency(it.take_home_pay)}
                          </TableCell>
                          <TableCell className="px-5 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={async () => {
                                  const res = await apiFetch(`/payroll/items/${it.id}/payslip`);
                                  setSelectedPayslip(res.payslip);
                                }}
                                className="h-7 w-7 bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 hover:text-blue-600"
                                title={tr('Lihat Slip Gaji', 'View Payslip')}
                              >
                                <Eye size={14} />
                              </Button>
                              {!isLocked && isOwnerAdmin && (
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="icon"
                                  onClick={() => {
                                    setAdjustItem(it);
                                    setAttBonus(String(it.attendance_bonus || 0));
                                    setCommBonus(String(it.commission_bonus || 0));
                                    setOtherDed(String(it.other_deductions || 0));
                                    setOtherReason(it.other_deductions_reason || '');
                                    setPayFullMonth(Number(it.prorated_salary) >= Number(it.base_salary));
                                    setShowAdjustModal(true);
                                  }}
                                  className="h-7 w-7"
                                  title={tr('Sesuaikan Item', 'Adjust Item')}
                                >
                                  <Edit size={14} />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile cards */}
                <div className="divide-y divide-border md:hidden">
                  {items.map((it) => (
                    <div key={it.id} className="space-y-2.5 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-black text-muted-foreground">
                            {initials(it.employee_name)}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-foreground">{it.employee_name}</div>
                            <div className="truncate text-[10px] text-muted-foreground">
                              {it.job_title} · {it.ptkp_status}
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-sm font-black tabular-nums text-blue-600 dark:text-blue-400">{formatCurrency(it.take_home_pay)}</div>
                          <div className="text-[10px] text-muted-foreground">{tr('Gaji Bersih', 'Net Pay')}</div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/30 p-2.5 text-[10px]">
                        <div>
                          <div className="font-semibold text-muted-foreground">{t.payroll.grossEarnings}</div>
                          <div className="mt-0.5 font-bold tabular-nums text-foreground">{formatCurrency(it.gross_earnings)}</div>
                        </div>
                        <div>
                          <div className="font-semibold text-muted-foreground">{t.payroll.totalDeductions}</div>
                          <div className="mt-0.5 font-bold tabular-nums text-rose-600 dark:text-rose-400">{formatCurrency(it.total_deductions)}</div>
                        </div>
                        <div>
                          <div className="font-semibold text-muted-foreground">{tr('Hari', 'Days')}</div>
                          <div className="mt-0.5 font-bold text-foreground">
                            {it.days_worked} / {it.expected_working_days}
                          </div>
                          {Number(it.days_worked) < Number(it.expected_working_days) && Number(it.base_salary) > 0 && !isLocked && isOwnerAdmin && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleFullMonth(it)}
                              className={`mt-1 h-5 px-1.5 text-[9px] font-bold ${
                                Number(it.prorated_salary) >= Number(it.base_salary)
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {Number(it.prorated_salary) >= Number(it.base_salary) ? 'Full Month' : 'Set Full'}
                            </Button>
                          )}
                          {Number(it.alpha_days) > 0 && (
                            <Badge variant="destructive" className="mt-0.5 px-1.5 py-0 text-[9px]">
                              {tr('Alpa', 'Alpha')} {it.alpha_days}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={async () => {
                            const res = await apiFetch(`/payroll/items/${it.id}/payslip`);
                            setSelectedPayslip(res.payslip);
                          }}
                          className="h-8 flex-1 gap-1.5 border-blue-500/30 bg-blue-500/10 text-[11px] text-blue-700 hover:bg-blue-500/20 dark:text-blue-300"
                        >
                          <Eye size={13} />
                          {tr('Slip Gaji', 'Payslip')}
                        </Button>
                        {!isLocked && isOwnerAdmin && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setAdjustItem(it);
                              setAttBonus(String(it.attendance_bonus || 0));
                              setCommBonus(String(it.commission_bonus || 0));
                              setOtherDed(String(it.other_deductions || 0));
                              setOtherReason(it.other_deductions_reason || '');
                              setPayFullMonth(Number(it.prorated_salary) >= Number(it.base_salary));
                              setShowAdjustModal(true);
                            }}
                            className="h-8 flex-1 gap-1.5 text-[11px]"
                          >
                            <Edit size={13} />
                            {tr('Sesuaikan', 'Adjust')}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </>
      )}

      {/* OPEN PERIOD MODAL */}
      <Dialog open={showOpenModal} onOpenChange={(open) => !open && setShowOpenModal(false)}>
        <DialogContent className="max-w-md p-0">
          <DialogHeader className="flex-row items-center gap-3 space-y-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
              <Calendar size={18} />
            </div>
            <div>
              <DialogTitle>
                {tr('Buka Periode Payroll Baru', 'Open New Payroll Period')}
              </DialogTitle>
              <DialogDescription className="text-[11px]">
                {tr('Periode otomatis mengikuti siklus 25 → 25.', 'Periods follow the 25 → 25 cycle automatically.')}
              </DialogDescription>
            </div>
          </DialogHeader>

          <form onSubmit={handleOpenRun} className="flex flex-col">
            <div className="space-y-3 px-6 py-4 text-xs">
              <div className="space-y-1">
                <Label>{tr('Bulan Periode *', 'Payroll Month *')}</Label>
                <MobileMonthPicker value={periodMonth} onChange={handlePeriodMonthChange} />
                <p className="text-[10px] text-muted-foreground">
                  {tr(
                    'Awal & akhir periode serta tanggal bayar terisi otomatis. Anda tetap bisa menyesuaikannya.',
                    'Period start/end and payment date are filled automatically. You can still adjust them.'
                  )}
                </p>
              </div>

              <div className="space-y-1">
                <Label>{tr('Judul Periode *', 'Period Title *')}</Label>
                <Input
                  type="text"
                  required
                  value={runTitle}
                  onChange={(e) => setRunTitle(e.target.value)}
                  className="text-xs font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>{tr('Awal Periode *', 'Period Start *')}</Label>
                  <DatePicker value={periodStart} onChange={setPeriodStart} required />
                </div>
                <div className="space-y-1">
                  <Label>{tr('Akhir Periode *', 'Period End *')}</Label>
                  <DatePicker value={periodEnd} onChange={setPeriodEnd} required />
                </div>
              </div>

              <div className="space-y-1">
                <Label>{tr('Tanggal Bayar Gaji *', 'Salary Payment Date *')}</Label>
                <DatePicker value={paymentDate} onChange={setPaymentDate} required />
              </div>
            </div>

            <DialogFooter className="bg-muted/30">
              <Button type="button" variant="outline" onClick={() => setShowOpenModal(false)}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit">
                {tr('Buka Periode', 'Open Period')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* THR MODAL */}
      <Dialog open={showThrModal} onOpenChange={(open) => !open && setShowThrModal(false)}>
        <DialogContent className="max-w-md p-0">
          <DialogHeader className="flex-row items-center gap-3 space-y-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <DollarSign size={18} />
            </div>
            <div>
              <DialogTitle>
                {tr('Proses THR (Tunjangan Hari Raya)', 'Process THR (Holiday Allowance)')}
              </DialogTitle>
              <DialogDescription className="text-[11px]">
                {tr('Dihitung proporsional dari masa kerja.', 'Prorated by length of service.')}
              </DialogDescription>
            </div>
          </DialogHeader>

          <form onSubmit={handleCreateThr} className="flex flex-col">
            <div className="space-y-3 px-6 py-4 text-xs">
              <div className="space-y-1">
                <Label>{tr('Tanggal Pembayaran THR *', 'THR Payment Date *')}</Label>
                <DatePicker value={thrPaymentDate} onChange={setThrPaymentDate} required />
                <p className="text-[10px] text-muted-foreground">
                  {tr(
                    'THR dihitung proporsional dari masa kerja (maksimal 1x upah pokok + tunjangan tetap).',
                    'THR is prorated by length of service (max 1x base salary + fixed allowances).'
                  )}
                </p>
              </div>
            </div>
            <DialogFooter className="bg-muted/30">
              <Button type="button" variant="outline" onClick={() => setShowThrModal(false)}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit" disabled={creatingThr}>
                {creatingThr ? tr('Memproses...', 'Processing...') : tr('Proses THR', 'Process THR')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ATTENDANCE EXCEPTION CALENDAR */}
      {showExceptionCalendar && (() => {
        const employeeOptions = Array.from(
          exceptions.reduce((map, exc) => {
            const key = exc.employee_id || exc.full_name;
            if (!map.has(key)) map.set(key, exc.full_name);
            return map;
          }, new Map<string, string>())
        );

        const visible = exceptions.filter(
          (exc) => calendarEmployeeId === 'all' || (exc.employee_id || exc.full_name) === calendarEmployeeId
        );

        // Group by date so a day with several employees is one cell.
        const byDate = visible.reduce((map, exc) => {
          if (!exc.exception_date) return map;
          const list = map.get(exc.exception_date) || [];
          list.push(exc);
          map.set(exc.exception_date, list);
          return map;
        }, new Map<string, any[]>());

        const dates = (Array.from(byDate.keys()) as string[]).sort();
        const months = (Array.from(new Set(dates.map((d) => d.slice(0, 7)))) as string[]).sort();

        const monthLabel = (ym: string) => {
          const [y, m] = ym.split('-').map(Number);
          return new Date(y, m - 1, 1).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
            month: 'long',
            year: 'numeric',
          });
        };

        const weekdayLabels = lang === 'id'
          ? ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
          : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

        const buildMonthGrid = (ym: string) => {
          const [year, month] = ym.split('-').map(Number);
          const first = new Date(year, month - 1, 1);
          const daysInMonth = new Date(year, month, 0).getDate();
          // Monday-first offset
          const offset = (first.getDay() + 6) % 7;
          const cells: Array<{ date: string | null; day: number | null }> = [];
          for (let i = 0; i < offset; i++) cells.push({ date: null, day: null });
          for (let d = 1; d <= daysInMonth; d++) {
            cells.push({
              date: `${ym}-${String(d).padStart(2, '0')}`,
              day: d,
            });
          }
          return cells;
        };

        const resolvedCount = visible.filter((e) => e.resolved).length;

        // Multi-select is only meaningful for a single employee: a bulk decision
        // must never mix different people's attendance.
        const singleEmployee = calendarEmployeeId !== 'all';
        const selectableIds = visible.filter((exc) => !exc.resolved).map((exc) => exc.id);
        const allSelected =
          selectableIds.length > 0 && selectableIds.every((id) => selectedExceptionIds.includes(id));

        const toggleSelected = (date: string) => {
          const ids = (byDate.get(date) || []).filter((exc) => !exc.resolved).map((exc) => exc.id);
          if (ids.length === 0) return;
          setSelectedExceptionIds((prev) => {
            const hasAll = ids.every((id) => prev.includes(id));
            return hasAll
              ? prev.filter((id) => !ids.includes(id))
              : Array.from(new Set([...prev, ...ids]));
          });
        };

        /* ---- drag to select a run of days ------------------------------- */

        // Every day in grid order, so a range is a slice of this list.
        const orderedDates = months.flatMap((ym) =>
          buildMonthGrid(ym)
            .map((cell) => cell.date)
            .filter((d): d is string => Boolean(d))
        );

        const datesInRange = (from: string, to: string): string[] => {
          const a = orderedDates.indexOf(from);
          const b = orderedDates.indexOf(to);
          if (a === -1 || b === -1) return [from];
          const [start, end] = a <= b ? [a, b] : [b, a];
          return orderedDates.slice(start, end + 1);
        };

        const isSelectableDate = (date: string) =>
          (byDate.get(date) || []).some((exc) => !exc.resolved);

        const beginDrag = (date: string) => {
          if (!singleEmployee || isLocked) return;
          dragAnchorRef.current = date;
          dragMovedRef.current = false;
          setDrag({ from: date, to: date });
        };

        const extendDrag = (date: string) => {
          const anchor = dragAnchorRef.current;
          if (!anchor || anchor === date) return;
          dragMovedRef.current = true;
          setDrag({ from: anchor, to: date });
        };

        // Days highlighted by the in-progress drag, for immediate feedback.
        const previewDates = dragRange ? new Set(datesInRange(dragRange.from, dragRange.to)) : null;

        /** Which day cell is under the pointer right now. */
        const dateUnderPointer = (event: React.PointerEvent): string | null => {
          const el = document.elementFromPoint(event.clientX, event.clientY);
          const cell = el?.closest('[data-exc-date]') as HTMLElement | null;
          return cell?.dataset.excDate || null;
        };

        /**
         * Finish a drag: a real sweep commits the whole run of days, while a
         * plain press-release leaves it to the day's own click handler so
         * tapping still toggles a single date.
         */
        const finishDrag = () => {
          if (!dragAnchorRef.current) return;
          const moved = dragMovedRef.current;
          const range = dragRangeRef.current;
          dragAnchorRef.current = null;
          setDrag(null);
          if (!moved || !range) return;

          const ids = datesInRange(range.from, range.to)
            .flatMap((date) => byDate.get(date) || [])
            .filter((exc) => !exc.resolved)
            .map((exc) => exc.id);

          justDraggedRef.current = true;
          window.setTimeout(() => {
            justDraggedRef.current = false;
          }, 0);

          if (ids.length > 0) {
            setSelectedExceptionIds((prev) => Array.from(new Set([...prev, ...ids])));
          }
        };

        return (
          <Dialog
            open={showExceptionCalendar}
            onOpenChange={(open) => {
              if (!open) {
                setSelectedExceptionIds([]);
                setShowExceptionCalendar(false);
              }
            }}
          >
            <DialogContent className="max-w-3xl max-h-[92vh] p-0">
              <DialogHeader className="pr-12">
                <DialogTitle>
                  {tr('Kalender Pengecualian Presensi', 'Attendance Exception Calendar')}
                </DialogTitle>
                <DialogDescription className="text-[11px]">
                  {singleEmployee
                    ? tr(
                        'Tarik (drag) melintasi tanggal untuk memilih beberapa hari sekaligus, atau klik satu tanggal.',
                        'Drag across dates to select several days at once, or click a single date.'
                      )
                    : tr(
                        'Klik tanggal untuk menandai alpa (potong otomatis) atau melampirkan alasan.',
                        'Click a date to mark alpha (automatic deduction) or attach a reason.'
                      )}
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3 text-xs">
                <Select value={calendarEmployeeId} onValueChange={changeCalendarEmployee}>
                  <SelectTrigger className="h-8 w-52 text-xs font-semibold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{tr('Semua karyawan', 'All employees')}</SelectItem>
                    {employeeOptions.map(([id, name]) => (
                      <SelectItem key={id} value={String(id)}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                  {visible.length - resolvedCount} {tr('belum', 'open')}
                </Badge>
                <Badge variant="success" className="rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                  {resolvedCount} {tr('selesai', 'resolved')}
                </Badge>
                {singleEmployee && selectableIds.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setSelectedExceptionIds(allSelected ? [] : selectableIds)
                    }
                    className="ml-auto h-7 px-2.5 text-[11px]"
                  >
                    {allSelected ? tr('Batal pilih', 'Clear selection') : tr('Pilih semua', 'Select all')}
                  </Button>
                )}
              </div>

              {!singleEmployee && (
                <div className="border-b border-amber-500/20 bg-amber-500/10 px-5 py-2 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  {tr(
                    'Pilih satu karyawan untuk menyelesaikan beberapa tanggal sekaligus.',
                    'Select a single employee to resolve several dates at once.'
                  )}
                </div>
              )}

              <div
                className="flex-1 space-y-6 overflow-y-auto p-5"
                onPointerMove={(event) => {
                  if (!dragAnchorRef.current) return;
                  const date = dateUnderPointer(event);
                  if (date) extendDrag(date);
                }}
                onPointerUp={finishDrag}
                onPointerLeave={finishDrag}
                onPointerCancel={finishDrag}
              >
                {months.length === 0 ? (
                  <p className="py-10 text-center text-xs text-muted-foreground">
                    {tr('Tidak ada pengecualian presensi.', 'No attendance exceptions.')}
                  </p>
                ) : (
                  months.map((ym) => (
                    <div key={ym}>
                      <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                        {monthLabel(ym)}
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        {weekdayLabels.map((label) => (
                          <div key={label} className="pb-1 text-center text-[9px] font-bold uppercase text-muted-foreground">
                            {label}
                          </div>
                        ))}
                        {buildMonthGrid(ym).map((cell, index) => {
                          if (!cell.date) return <div key={`empty-${index}`} />;

                          const dayExceptions = byDate.get(cell.date) || [];
                          const hasOpen = dayExceptions.some((exc) => !exc.resolved);
                          const allResolved = dayExceptions.length > 0 && !hasOpen;

                          const base =
                            'flex aspect-square h-auto w-full flex-col items-center justify-center gap-0 rounded-lg border p-0 text-[11px] font-bold transition';

                          if (dayExceptions.length === 0) {
                            return (
                              <div
                                key={cell.date}
                                className={`${base} border-transparent bg-muted/30 text-muted-foreground/40`}
                              >
                                {cell.day}
                              </div>
                            );
                          }

                          const selectedHere =
                            dayExceptions.length > 0 &&
                            dayExceptions
                              .filter((exc) => !exc.resolved)
                              .every((exc) => selectedExceptionIds.includes(exc.id)) &&
                            dayExceptions.some((exc) => !exc.resolved);

                          const previewHere =
                            singleEmployee &&
                            previewDates !== null &&
                            previewDates.has(cell.date) &&
                            isSelectableDate(cell.date);

                          return (
                            <Button
                              key={cell.date}
                              type="button"
                              variant="ghost"
                              data-exc-date={cell.date}
                              disabled={isLocked}
                              onPointerDown={(event) => {
                                if (!singleEmployee || isLocked) return;
                                // Only the primary button starts a drag.
                                if (event.button !== 0) return;
                                beginDrag(cell.date);
                              }}
                              onClick={() => {
                                // A sweep already handled this release.
                                if (justDraggedRef.current) return;
                                if (singleEmployee) {
                                  // Multi-select mode: toggle the day instead of opening one dialog.
                                  toggleSelected(cell.date);
                                  return;
                                }
                                if (dayExceptions.length === 1) {
                                  openResolveException(dayExceptions[0]);
                                } else {
                                  // Multiple employees on the same day: pick the first open one.
                                  const target = dayExceptions.find((exc) => !exc.resolved) || dayExceptions[0];
                                  openResolveException(target);
                                }
                              }}
                              title={dayExceptions
                                .map((exc) => `${exc.full_name}: ${exc.resolved ? resolutionLabel(exc.resolution_code) || 'resolved' : 'open'}`)
                                .join('\n')}
                              className={`${base} ${
                                selectedHere || previewHere
                                  ? 'border-blue-500 bg-blue-500/15 text-blue-700 ring-2 ring-blue-500/40 hover:bg-blue-500/20 dark:text-blue-300'
                                  : hasOpen
                                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-700 hover:border-amber-500 hover:bg-amber-500/20 dark:text-amber-300'
                                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300'
                              } ${isLocked ? 'cursor-default opacity-70' : singleEmployee ? 'cursor-pointer select-none touch-none' : 'cursor-pointer'}`}
                            >
                              {cell.day}
                              <span className={`mt-0.5 text-[8px] font-semibold ${selectedHere || previewHere ? 'text-blue-600 dark:text-blue-400' : hasOpen ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                {selectedHere || previewHere
                                  ? tr('dipilih', 'selected')
                                  : hasOpen
                                  ? `${dayExceptions.filter((exc) => !exc.resolved).length} ${tr('buka', 'open')}`
                                  : allResolved
                                  ? '✓'
                                  : ''}
                              </span>
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {singleEmployee && selectedExceptionIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-t border-blue-500/20 bg-blue-500/10 px-5 py-3">
                  <span className="text-[11px] font-bold text-blue-700 dark:text-blue-300">
                    {selectedExceptionIds.length} {tr('tanggal dipilih', 'dates selected')}
                  </span>
                  <Select value={bulkResolutionCode} onValueChange={setBulkResolutionCode}>
                    <SelectTrigger className="h-8 w-56 text-[11px] font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="attendance_completed">
                        {tr('Presensi sudah dilengkapi', 'Attendance completed')}
                      </SelectItem>
                      <SelectItem value="approved_leave">{tr('Cuti / izin disetujui', 'Approved leave')}</SelectItem>
                      <SelectItem value="alpha">{tr('Alpa — potong otomatis', 'Alpha — deduct automatically')}</SelectItem>
                      <SelectItem value="accepted_as_is">{tr('Diterima apa adanya', 'Accepted as is')}</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    disabled={bulkResolving}
                    onClick={() => handleBulkResolve(calendarEmployeeId)}
                    className="h-8 px-3 text-[11px]"
                  >
                    {bulkResolving
                      ? tr('Memproses...', 'Processing...')
                      : tr(
                          `Selesaikan ${selectedExceptionIds.length} tanggal`,
                          `Resolve ${selectedExceptionIds.length} dates`
                        )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedExceptionIds([])}
                    className="h-8 px-2 text-[11px]"
                  >
                    {tr('Batal', 'Cancel')}
                  </Button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4">
                <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-3 w-3 rounded border border-amber-500/40 bg-amber-500/15" /> {tr('Belum diselesaikan', 'Unresolved')}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-3 w-3 rounded border border-emerald-500/30 bg-emerald-500/10" /> {tr('Selesai', 'Resolved')}
                  </span>
                  {singleEmployee && (
                    <span className="inline-flex items-center gap-1">
                      <span className="h-3 w-3 rounded border border-blue-500 bg-blue-500/15" /> {tr('Dipilih', 'Selected')}
                    </span>
                  )}
                </div>
                <Button
                  type="button"
                  onClick={() => {
                    setSelectedExceptionIds([]);
                    setShowExceptionCalendar(false);
                  }}
                >
                  {tr('Tutup', 'Close')}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        );
      })()}

      {/* RESOLVE EXCEPTION MODAL */}
      <Dialog open={Boolean(resolveException)} onOpenChange={(open) => !open && setResolveException(null)}>
        <DialogContent className="max-w-md max-h-[90vh] p-0">
          {resolveException && (
            <>
              <DialogHeader className="flex-row items-center gap-3 space-y-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <AlertTriangle size={18} />
                </div>
                <div>
                  <DialogTitle>
                    {tr('Selesaikan Pengecualian', 'Resolve Exception')}
                  </DialogTitle>
                  <DialogDescription className="text-[11px]">
                    {tr('Pilih alasan penyelesaian yang sesuai.', 'Choose the matching resolution reason.')}
                  </DialogDescription>
                </div>
              </DialogHeader>

              <form onSubmit={handleResolveException} className="flex min-h-0 flex-1 flex-col">
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-6 py-4 text-xs">
                  <div className="rounded-xl bg-muted/40 p-3 text-xs">
                    <div className="font-bold text-foreground">{resolveException.full_name}</div>
                    <div className="mt-0.5 text-[10px] font-semibold uppercase text-amber-600 dark:text-amber-400">
                      {exceptionTypeLabel(resolveException.exception_type)}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{resolveException.description}</p>
                  </div>

                  <div className="space-y-2" role="radiogroup">
                    {resolutionOptionsFor(resolveException.exception_type).map((option) => {
                      const selected = resolutionCode === option.code;
                      return (
                        <Button
                          key={option.code}
                          type="button"
                          variant="outline"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setResolutionCode(option.code)}
                          className={`flex h-auto w-full items-start justify-start gap-3 whitespace-normal rounded-xl p-3 text-left font-normal ${
                            selected
                              ? 'border-blue-500 bg-blue-500/10 hover:bg-blue-500/15'
                              : 'border-border hover:bg-muted/40'
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                              selected ? 'border-blue-600 bg-blue-600' : 'border-muted-foreground/50'
                            }`}
                          >
                            {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                          </span>
                          <span>
                            <span className="block font-bold text-foreground">{option.label}</span>
                            <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">{option.desc}</span>
                          </span>
                        </Button>
                      );
                    })}
                  </div>

                  <div className="space-y-1">
                    <Label>{tr('Catatan (opsional)', 'Note (optional)')}</Label>
                    <Textarea
                      rows={2}
                      value={resolutionNote}
                      onChange={(e) => setResolutionNote(e.target.value)}
                      placeholder={tr(
                        'Contoh: presensi 19 hari sudah diinput manual oleh HR.',
                        'Example: the 19 missing days were entered manually by HR.'
                      )}
                      className="min-h-[60px] text-xs"
                    />
                  </div>
                </div>

                <DialogFooter className="bg-muted/30">
                  <Button type="button" variant="outline" onClick={() => setResolveException(null)}>
                    {tr('Batal', 'Cancel')}
                  </Button>
                  <Button type="submit">
                    {tr('Tandai Selesai', 'Mark as Resolved')}
                  </Button>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ADJUST ITEM MODAL */}
      <PayrollAdjustModal
        isOpen={showAdjustModal}
        adjustItem={adjustItem}
        attBonus={attBonus}
        setAttBonus={setAttBonus}
        commBonus={commBonus}
        setCommBonus={setCommBonus}
        otherDed={otherDed}
        setOtherDed={setOtherDed}
        otherReason={otherReason}
        setOtherReason={setOtherReason}
        payFullMonth={payFullMonth}
        setPayFullMonth={setPayFullMonth}
        onClose={() => setShowAdjustModal(false)}
        onSubmit={handleSaveAdjust}
        formatCurrency={formatCurrency}
        tr={tr}
      />

      {/* PAYSLIP DETAIL MODAL */}
      <PayslipModal isOpen={!!selectedPayslip} onClose={() => setSelectedPayslip(null)} payslip={selectedPayslip} />
    </div>
  );
};
