import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Camera,
  ChevronRight,
  FileDown,
  FileText,
  FileSpreadsheet,
  Pencil,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { apiFetch, getLocalDateString, getToken } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { generatePettyCashPdf } from '../utils/pettyCashPdf';
import { MobileDatePicker } from './pickers/MobileDatePicker';
import { MobileSelect } from './pickers/MobileSelect';
import { CameraModal } from './CameraModal';
import { EssFab } from './EssSubpageShell';
import { PettyCashHistory } from './PettyCashHistory';
import { ListSkeleton } from './Skeleton';
import { fileToDownscaledDataUrl } from '../utils/image';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { confirmAction } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

const CATEGORY_OPTIONS = [
  { value: 'transport', id: 'Transport', en: 'Transport' },
  { value: 'meals', id: 'Makan & Konsumsi', en: 'Meals & Catering' },
  { value: 'office_supplies', id: 'Perlengkapan Kantor', en: 'Office Supplies' },
  { value: 'utilities', id: 'Utilitas', en: 'Utilities' },
  { value: 'maintenance', id: 'Perbaikan & Perawatan', en: 'Repairs & Maintenance' },
  { value: 'travel', id: 'Perjalanan Dinas', en: 'Business Travel' },
  { value: 'other', id: 'Lain-lain', en: 'Other' },
];

const STATUS_VARIANTS: Record<string, 'warning' | 'success' | 'destructive' | 'secondary' | 'info'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'destructive',
  cancelled: 'secondary',
  report_submitted: 'info',
  report_approved: 'success',
  report_rejected: 'warning',
};

const STATUS_LABELS: Record<string, { id: string; en: string }> = {
  pending: { id: 'Menunggu Persetujuan', en: 'Awaiting Approval' },
  approved: { id: 'Dana Diterima', en: 'Cash Received' },
  rejected: { id: 'Ditolak', en: 'Rejected' },
  cancelled: { id: 'Dibatalkan', en: 'Cancelled' },
  report_submitted: { id: 'Realisasi Diperiksa', en: 'Report Under Review' },
  report_approved: { id: 'Realisasi Disetujui', en: 'Report Approved' },
  report_rejected: { id: 'Realisasi Dikembalikan', en: 'Report Sent Back' },
};

const isExcelReceipt = (mime?: string, name?: string) => {
  const m = String(mime || '').toLowerCase();
  const n = String(name || '').toLowerCase();
  return (
    m.includes('spreadsheet') ||
    m.includes('excel') ||
    m.includes('csv') ||
    n.endsWith('.xlsx') ||
    n.endsWith('.xls') ||
    n.endsWith('.csv')
  );
};

const isPdfReceipt = (mime?: string, name?: string) => {
  const m = String(mime || '').toLowerCase();
  const n = String(name || '').toLowerCase();
  return m.includes('pdf') || n.endsWith('.pdf');
};

interface PendingReceipt {
  dataUrl: string;
  name: string;
  mime: string;
}

interface PettyCashPanelProps {
  onFormOpenChange?: (open: boolean) => void;
}

export const PettyCashPanel: React.FC<PettyCashPanelProps> = ({ onFormOpenChange }) => {
  const { tr, formatCurrency, formatDate } = useLanguage();
  const { companyName, documentLogoUrl: logoUrl, modules } = useCompany();
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const [requests, setRequests] = useState<any[]>([]);
  const [balanceSummary, setBalanceSummary] = useState<{
    carryForwardBalance: number;
    pendingReturnBalance: number;
    activeFloatBalance: number;
    totalHeldBalance: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [, setRefreshing] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [purpose, setPurpose] = useState('');
  const [amount, setAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [expenseDate, setExpenseDate] = useState(getLocalDateString());
  const [category, setCategory] = useState('office_supplies');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [description, setDescription] = useState('');
  const [vendor, setVendor] = useState('');
  const [receipts, setReceipts] = useState<PendingReceipt[]>([]);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editCategory, setEditCategory] = useState('office_supplies');
  const [editDescription, setEditDescription] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editVendor, setEditVendor] = useState('');

  const categoryLabel = useCallback(
    (code: string) => {
      const option = CATEGORY_OPTIONS.find((item) => item.value === code);
      return option ? tr(option.id, option.en) : code;
    },
    [tr]
  );

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await apiFetch<any>('/petty-cash/requests?scope=mine');
      setRequests(res.requests || []);
      setBalanceSummary(res.balanceSummary || null);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    onFormOpenChange?.(showForm);
  }, [showForm, onFormOpenChange]);

  const openDetail = async (id: string) => {
    setOpenId(id);
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await apiFetch<any>(`/petty-cash/requests/${id}`);
      setDetail(res);
    } catch (err: any) {
      toast.error(err.message);
      setOpenId(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const refreshDetail = async () => {
    if (!openId) return;
    const res = await apiFetch<any>(`/petty-cash/requests/${openId}`);
    setDetail(res);
    if (res?.request) {
      setRequests((prev) =>
        prev.map((r) =>
          r.id === openId
            ? {
                ...r,
                ...res.request,
                total_realized: res.totals?.total_realized ?? r.total_realized,
                expense_count: Array.isArray(res.expenses) ? res.expenses.length : r.expense_count,
              }
            : r
        )
      );
    }
  };

  const submitRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    if (!purpose.trim()) {
      toast.error(tr('Tujuan penggunaan wajib diisi.', 'Purpose is required.'));
      return;
    }
    if (!amount || Number(amount) <= 0) {
      toast.error(tr('Nominal harus lebih dari 0.', 'Amount must be greater than 0.'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<any>('/petty-cash/requests', {
        method: 'POST',
        body: JSON.stringify({ purpose: purpose.trim(), requested_amount: Number(amount) }),
      });
      toast.success(res.message);
      setPurpose('');
      setAmount('');
      setShowForm(false);
      await load(true);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReceiptFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    const next: PendingReceipt[] = [];
    for (const file of files) {
      const dataUrl = await fileToDownscaledDataUrl(file);
      next.push({ dataUrl, name: file.name || 'receipt', mime: file.type || 'image/jpeg' });
    }
    setReceipts((current) => [...current, ...next]);
    event.target.value = '';
  };

  const addExpense = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (!description.trim()) {
      toast.error(tr('Deskripsi pengeluaran wajib diisi.', 'Expense description is required.'));
      return;
    }
    if (!expenseAmount || Number(expenseAmount) <= 0) {
      toast.error(tr('Nominal pengeluaran harus lebih dari 0.', 'Expense amount must be greater than 0.'));
      return;
    }
    setSaving(true);
    try {
      await apiFetch(`/petty-cash/requests/${openId}/expenses`, {
        method: 'POST',
        body: JSON.stringify({
          expense_date: expenseDate,
          category,
          description: description.trim(),
          amount: Number(expenseAmount),
          vendor: vendor.trim() || null,
          receipts: receipts.map((receipt) => ({
            file_name: receipt.name,
            mime_type: receipt.mime,
            base64: receipt.dataUrl,
          })),
        }),
      });
      toast.success(tr('Pengeluaran dicatat.', 'Expense recorded.'));
      setExpenseAmount('');
      setDescription('');
      setVendor('');
      setReceipts([]);
      setExpenseDate(getLocalDateString());
      await refreshDetail();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const startEditExpense = (expense: any) => {
    setEditingExpenseId(expense.id);
    setEditDate(expense.expense_date ? String(expense.expense_date).slice(0, 10) : getLocalDateString());
    setEditCategory(expense.category || 'office_supplies');
    setEditDescription(expense.description || '');
    setEditAmount(String(expense.amount ?? ''));
    setEditVendor(expense.vendor || '');
  };

  const cancelEditExpense = () => {
    setEditingExpenseId(null);
  };

  const updateExpense = async (expenseId: string) => {
    if (!openId) return;
    const parsedAmount = parseFloat(editAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error(tr('Nominal pengeluaran harus lebih dari 0.', 'Expense amount must be greater than 0.'));
      return;
    }
    if (!editDescription.trim()) {
      toast.error(tr('Deskripsi pengeluaran wajib diisi.', 'Expense description is required.'));
      return;
    }

    setSaving(true);
    try {
      await apiFetch(`/petty-cash/requests/${openId}/expenses/${expenseId}`, {
        method: 'PUT',
        body: JSON.stringify({
          expense_date: editDate,
          category: editCategory,
          description: editDescription.trim(),
          amount: parsedAmount,
          vendor: editVendor.trim() || null,
        }),
      });
      setEditingExpenseId(null);
      await refreshDetail();
      toast.success(tr('Pengeluaran berhasil diperbarui.', 'Expense updated successfully.'));
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteExpense = async (expenseId: string) => {
    const ok = await confirmAction({
      title: tr('Hapus Pengeluaran', 'Delete Expense'),
      description: tr('Hapus pengeluaran ini?', 'Delete this expense?'),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    setSaving(true);
    try {
      await apiFetch(`/petty-cash/requests/${openId}/expenses/${expenseId}`, { method: 'DELETE' });
      await refreshDetail();
      toast.success(tr('Pengeluaran dihapus.', 'Expense deleted.'));
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteReceipt = async (expenseId: string, receiptId: string) => {
    const ok = await confirmAction({
      title: tr('Hapus Lampiran', 'Delete Attachment'),
      description: tr('Hapus lampiran ini?', 'Delete this attachment?'),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    setSaving(true);
    try {
      await apiFetch(
        `/petty-cash/requests/${openId}/expenses/${expenseId}/receipts/${receiptId}`,
        { method: 'DELETE' }
      );
      await refreshDetail();
      toast.success(tr('Lampiran dihapus.', 'Attachment deleted.'));
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const submitReport = async () => {
    setSaving(true);
    try {
      const res = await apiFetch<any>(`/petty-cash/requests/${openId}/submit-report`, { method: 'POST' });
      toast.success(res.message);
      await refreshDetail();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const downloadPdfReport = async () => {
    if (!detail?.request) return;
    setDownloadingPdf(true);
    try {
      await generatePettyCashPdf({
        companyName: companyName || 'openHR',
        logoUrl,
        referenceNo: detail.request.reference_no || detail.request.id,
        purpose: detail.request.purpose || 'Petty Cash',
        departmentName: detail.request.department_name || detail.request.department_label || '-',
        employeeName: detail.request.full_name || '-',
        employeeNik: detail.request.nik || '-',
        approverName: detail.request.approver_name || '-',
        reviewerName: detail.request.reviewer_name || '-',
        status: detail.request.status,
        createdAt: detail.request.created_at,
        disbursedAmount: Number(detail.totals?.disbursed_amount ?? detail.totals?.requested_amount ?? 0),
        totalRealized: Number(detail.totals?.total_realized ?? 0),
        variance: Number(detail.totals?.variance ?? 0),
        expenses: detail.expenses || [],
        verifyUrl: detail.verifyPath ? `${window.location.origin}${detail.verifyPath}` : null,
        templateLabels: {
          currencySymbol: modules.template_currency_symbol,
          preparedBy: modules.template_prepared_by,
          checkedBy: modules.template_checked_by,
          approvedBy: modules.template_approved_by,
        },
      });
    } catch (err: any) {
      console.error('Error generating PDF:', err);
      toast.error(tr('Gagal mengunduh laporan PDF.', 'Failed to download PDF report.'));
    } finally {
      setDownloadingPdf(false);
    }
  };

  const cancelRequest = async () => {
    const ok = await confirmAction({
      title: tr('Batalkan Pengajuan', 'Cancel Request'),
      description: tr('Batalkan pengajuan ini?', 'Cancel this request?'),
      confirmLabel: tr('Batalkan', 'Cancel Request'),
      cancelLabel: tr('Kembali', 'Keep'),
      destructive: true,
    });
    if (!ok) return;
    setSaving(true);
    try {
      await apiFetch(`/petty-cash/requests/${openId}/cancel`, { method: 'POST' });
      await refreshDetail();
      toast.success(tr('Pengajuan dibatalkan.', 'Request cancelled.'));
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openReceipt = (receipt: any) => {
    const url = `${receipt.url}?token=${getToken()}`;
    if (isPdfReceipt(receipt.mime_type, receipt.file_name) || isExcelReceipt(receipt.mime_type, receipt.file_name)) {
      window.open(url, '_blank');
      return;
    }
    setPreviewUrl(url);
  };

  const statusBadge = (status: string) => (
    <Badge
      variant={STATUS_VARIANTS[status] || 'warning'}
      className="rounded-full px-2 py-0.5 text-[9px] font-bold"
    >
      {STATUS_LABELS[status] ? tr(STATUS_LABELS[status].id, STATUS_LABELS[status].en) : status}
    </Badge>
  );

  const hasExpenses = Boolean(detail?.expenses?.length);
  const canEditInPanel =
    Boolean(detail?.rights?.canEditExpenses) &&
    ['approved', 'report_rejected'].includes(String(detail?.request?.status || ''));

  return (
    <div className="order-2 space-y-3">
      {!showForm && balanceSummary && (
        <Card className="rounded-2xl">
          <CardContent className="grid grid-cols-3 gap-2 p-3">
            <div className="rounded-xl bg-blue-500/10 p-2.5">
              <p className="text-[9px] font-bold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                {tr('Saldo Carry Forward', 'Carry-Forward')}
              </p>
              <p className="mt-1 truncate text-[12px] font-bold text-foreground">
                {formatCurrency(balanceSummary.carryForwardBalance)}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-500/10 p-2.5">
              <p className="text-[9px] font-bold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                {tr('Dana Aktif', 'Active Float')}
              </p>
              <p className="mt-1 truncate text-[12px] font-bold text-foreground">
                {formatCurrency(balanceSummary.activeFloatBalance)}
              </p>
            </div>
            <div className="rounded-xl bg-amber-500/10 p-2.5">
              <p className="text-[9px] font-bold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                {tr('Belum Disetor', 'Pending Return')}
              </p>
              <p className="mt-1 truncate text-[12px] font-bold text-foreground">
                {formatCurrency(balanceSummary.pendingReturnBalance)}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {showForm && (
        <>
          <div className="flex items-start gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setShowForm(false)}
              className="mt-0.5 h-8 w-8 shrink-0 rounded-xl"
              aria-label={tr('Kembali', 'Back')}
            >
              <ArrowLeft size={15} />
            </Button>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground">
                {tr('Pengajuan Petty Cash Baru', 'New Petty Cash Request')}
              </h3>
              <p className="text-[11px] text-muted-foreground">
                {tr('Ajukan dana kecil untuk kebutuhan operasional.', 'Request a small float for operational expenses.')}
              </p>
            </div>
          </div>

          <Card className="rounded-3xl">
            <CardContent className="p-5">
              <form onSubmit={submitRequest} className="space-y-3 text-xs">
                <h3 className="border-b border-border pb-3 text-xs font-bold uppercase text-foreground">
                  {tr('Form Pengajuan Petty Cash', 'Petty Cash Request Form')}
                </h3>
                {balanceSummary &&
                  (balanceSummary.carryForwardBalance > 0 ||
                    balanceSummary.activeFloatBalance > 0 ||
                    balanceSummary.pendingReturnBalance > 0) && (
                    <div className="space-y-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 p-3 text-[11px] text-foreground">
                      <p className="font-bold text-blue-700 dark:text-blue-300">
                        {tr('Saldo Petty Cash Anda Saat Ini', 'Your Current Petty Cash Balance')}
                      </p>
                      <div className="space-y-1">
                        {balanceSummary.carryForwardBalance > 0 && (
                          <div className="flex items-center justify-between">
                            <span>{tr('Saldo Carry Forward (siap dipakai)', 'Carry-Forward Balance (available)')}</span>
                            <b>{formatCurrency(balanceSummary.carryForwardBalance)}</b>
                          </div>
                        )}
                        {balanceSummary.activeFloatBalance > 0 && (
                          <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-300">
                            <span>{tr('Dana Aktif Dipegang', 'Active Float Held')}</span>
                            <b>{formatCurrency(balanceSummary.activeFloatBalance)}</b>
                          </div>
                        )}
                        {balanceSummary.pendingReturnBalance > 0 && (
                          <div className="flex items-center justify-between text-amber-700 dark:text-amber-300">
                            <span>{tr('Sisa Belum Diselesaikan', 'Pending Settlement')}</span>
                            <b>{formatCurrency(balanceSummary.pendingReturnBalance)}</b>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                <div className="space-y-1">
                  <Label>{tr('Tujuan Penggunaan *', 'Purpose *')}</Label>
                  <Textarea
                    required
                    rows={2}
                    value={purpose}
                    onChange={(event) => setPurpose(event.target.value)}
                    placeholder={tr(
                      'Contoh: kebutuhan konsumsi rapat bulanan, alat tulis kantor...',
                      'Example: monthly meeting catering, office stationery...'
                    )}
                    className="min-h-[60px] text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>{tr('Total Dana Dibutuhkan (Rp) *', 'Total Float Needed (Rp) *')}</Label>
                  <Input
                    type="number"
                    required
                    min="1"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="500000"
                    className="text-xs font-bold"
                  />
                </div>
                {balanceSummary && balanceSummary.carryForwardBalance > 0 && Number(amount) > 0 && (() => {
                  const reqAmt = Number(amount);
                  const cf = balanceSummary.carryForwardBalance;
                  const netCash = Math.max(0, reqAmt - cf);
                  const effectiveFloat = Math.max(reqAmt, cf);
                  return (
                    <div className="space-y-1.5 rounded-xl border border-border bg-muted/30 p-3 text-[11px]">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                        {tr('Simulasi Pencairan', 'Disbursement Calculation')}
                      </p>
                      <div className="flex items-center justify-between text-foreground/85">
                        <span>{tr('Dana Dibutuhkan', 'Requested Float')}</span>
                        <span className="font-semibold">{formatCurrency(reqAmt)}</span>
                      </div>
                      <div className="flex items-center justify-between text-blue-600 dark:text-blue-400">
                        <span>{tr('Dari Saldo Carry Forward', 'From Carry-Forward')}</span>
                        <span className="font-semibold">− {formatCurrency(Math.min(reqAmt, cf))}</span>
                      </div>
                      <div className="flex items-center justify-between border-t border-border pt-1.5 font-bold text-emerald-700 dark:text-emerald-400">
                        <span>{tr('Uang Tunai Baru Dicairkan', 'Net New Cash to Disburse')}</span>
                        <span>{formatCurrency(netCash)}</span>
                      </div>
                      {reqAmt < cf && (
                        <p className="text-[10px] text-blue-600 dark:text-blue-400">
                          {tr(
                            `Saldo carry-forward Anda (${formatCurrency(cf)}) sudah melebihi nominal ini. Total dana tersedia saat disetujui tetap ${formatCurrency(effectiveFloat)} tanpa pencairan tunai baru.`,
                            `Your carry-forward balance (${formatCurrency(cf)}) already covers this amount. Effective float on approval will be ${formatCurrency(effectiveFloat)} with Rp 0 new cash.`
                          )}
                        </p>
                      )}
                    </div>
                  );
                })()}
                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  {submitting ? tr('Mengirim...', 'Submitting...') : tr('Kirim Pengajuan', 'Submit Request')}
                </Button>
              </form>
            </CardContent>
          </Card>
        </>
      )}

      {!showForm && (loading ? (
        <ListSkeleton rows={4} />
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <Wallet size={24} className="mx-auto mb-2 text-muted-foreground/50" />
          <p className="text-xs font-medium text-muted-foreground">
            {tr('Belum ada pengajuan petty cash.', 'No petty cash requests yet.')}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {requests.map((row) => (
            <Button
              key={row.id}
              type="button"
              variant="outline"
              onClick={() => openDetail(row.id)}
              className="flex h-auto w-full items-start justify-start gap-3 whitespace-normal rounded-2xl bg-card p-3.5 text-left font-normal hover:bg-muted/30"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-foreground">{row.purpose}</span>
                  {statusBadge(row.status)}
                </div>
                <p className="font-mono text-[10px] text-muted-foreground">
                  {row.reference_no || '—'} · {row.department_name || '—'}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-muted-foreground">
                  <span>
                    {tr('Diajukan', 'Requested')}: <b className="text-foreground">{formatCurrency(Number(row.requested_amount))}</b>
                  </span>
                  <span>
                    {tr('Realisasi', 'Realized')}: <b className="text-foreground">{formatCurrency(Number(row.total_realized || 0))}</b>
                  </span>
                  <span>
                    {tr('Sisa', 'Remaining')}: <b className="text-foreground">{formatCurrency(Number(row.variance || 0))}</b>
                  </span>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  {row.expense_count || 0} {tr('pengeluaran', 'expenses')} · {row.receipt_count || 0}{' '}
                  {tr('lampiran', 'attachments')}
                </p>
              </div>
              <ChevronRight size={16} className="mt-1 shrink-0 text-muted-foreground" />
            </Button>
          ))}
        </div>
      ))}

      {/* Detail Dialog */}
      <Dialog open={Boolean(openId)} onOpenChange={(open) => !open && setOpenId(null)}>
        <DialogContent className="max-w-lg max-h-[92vh] p-0">
          <DialogHeader className="flex-row items-start justify-between gap-3 space-y-0 pr-12">
            <div className="min-w-0">
              <DialogTitle className="truncate text-sm">
                {detail?.request?.purpose || tr('Petty Cash', 'Petty Cash')}
              </DialogTitle>
              <DialogDescription className="truncate text-[11px]">
                {detail?.request?.reference_no || '—'} · {detail?.request?.department_name || detail?.request?.department_label || '—'}
              </DialogDescription>
            </div>
            {detail && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={downloadPdfReport}
                disabled={downloadingPdf}
                className="h-8 shrink-0 gap-1 text-[11px]"
                title={tr('Unduh Laporan PDF', 'Download PDF Report')}
              >
                <FileDown size={13} className="text-emerald-600" />
                <span>{downloadingPdf ? tr('Mengunduh...', 'Downloading...') : tr('Unduh PDF', 'Download PDF')}</span>
              </Button>
            )}
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 text-xs">
            {detailLoading || !detail ? (
              <p className="py-10 text-center text-muted-foreground">{tr('Memuat...', 'Loading...')}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  {statusBadge(detail.request.status)}
                  <span className="text-[10px] text-muted-foreground">
                    {formatDate(detail.request.created_at)}
                  </span>
                </div>

                {detail.request.rejection_note && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-[11px] text-rose-700 dark:text-rose-300">
                    <b>{tr('Alasan penolakan', 'Rejection note')}:</b> {detail.request.rejection_note}
                  </div>
                )}
                {detail.request.report_note && (
                  <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-3 text-[11px] text-orange-700 dark:text-orange-300">
                    <b>{tr('Catatan pemeriksa', 'Reviewer note')}:</b> {detail.request.report_note}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: tr('Dana', 'Cash'), value: detail.totals.disbursed_amount },
                    { label: tr('Terpakai', 'Spent'), value: detail.totals.total_realized },
                    { label: tr('Sisa', 'Remaining'), value: detail.totals.variance },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-border bg-muted/30 p-2.5">
                      <p className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{item.label}</p>
                      <p className="mt-1 truncate text-[11px] font-bold text-foreground">
                        {formatCurrency(Number(item.value || 0))}
                      </p>
                    </div>
                  ))}
                </div>

                {Number(detail.totals?.carry_forward_amount || 0) > 0 && (
                  <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-[11px] text-blue-700 dark:text-blue-300">
                    {tr('Dari Carry Forward', 'From Carry-Forward')}:{' '}
                    <b>{formatCurrency(Number(detail.totals.carry_forward_amount))}</b> ·{' '}
                    {tr('Tunai Baru Dicairkan', 'Net New Cash')}:{' '}
                    <b>{formatCurrency(Number(detail.totals.net_cash_disbursed || 0))}</b>
                  </div>
                )}

                {detail.request.status === 'report_approved' && Number(detail.totals?.variance || 0) > 0 && (
                  <div
                    className={`rounded-xl border p-3 text-[11px] ${
                      detail.request.settlement_type === 'returned'
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : detail.request.settlement_type === 'carry_forward'
                          ? 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {detail.request.settlement_type === 'returned'
                      ? tr(
                          'Sisa dana telah dikembalikan ke Finance.',
                          'Remaining cash has been returned to Finance.'
                        )
                      : detail.request.settlement_type === 'carry_forward'
                        ? detail.request.carried_to_request_id
                          ? tr(
                              'Sisa dana sudah dibawa dan digunakan pada pengajuan berikutnya.',
                              'Remaining balance has been carried forward and applied to the next request.'
                            )
                          : tr(
                              'Sisa dana dibawa (carry forward) sebagai saldo untuk petty cash berikutnya.',
                              'Remaining balance is carried forward to your next petty cash float.'
                            )
                        : tr(
                            'Sisa dana belum diselesaikan — kembalikan ke Finance atau tunggu konfirmasi carry forward.',
                            'Remaining balance unsettled — return cash to Finance or await carry-forward confirmation.'
                          )}
                    {detail.request.settlement_note && (
                      <p className="mt-1 text-[10px] opacity-80">
                        {tr('Catatan', 'Note')}: {detail.request.settlement_note}
                      </p>
                    )}
                  </div>
                )}

                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      {tr('Pengeluaran', 'Expenses')}
                    </h4>
                    <span className="text-[10px] text-muted-foreground">
                      {detail.expenses.length} {tr('item', 'items')}
                    </span>
                  </div>

                  {detail.expenses.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border p-4 text-center text-[11px] text-muted-foreground">
                      {tr('Belum ada pengeluaran dicatat.', 'No expenses recorded yet.')}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {detail.expenses.map((expense: any) => (
                        <div key={expense.id} className="rounded-xl border border-border bg-card p-3">
                          {editingExpenseId === expense.id ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                updateExpense(expense.id);
                              }}
                              className="space-y-2.5"
                            >
                              <div className="flex items-center justify-between border-b border-border pb-1.5">
                                <span className="text-[11px] font-bold text-foreground">
                                  {tr('Edit Pengeluaran', 'Edit Expense')}
                                </span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={cancelEditExpense}
                                  className="h-6 w-6"
                                >
                                  <X size={14} />
                                </Button>
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div className="min-w-0 space-y-1">
                                  <Label className="text-[10px]">{tr('Tanggal', 'Date')}</Label>
                                  <MobileDatePicker value={editDate} onChange={setEditDate} />
                                </div>
                                <div className="min-w-0 space-y-1">
                                  <Label className="text-[10px]">{tr('Kategori', 'Category')}</Label>
                                  <MobileSelect
                                    value={editCategory}
                                    onChange={setEditCategory}
                                    title={tr('Kategori', 'Category')}
                                    options={CATEGORY_OPTIONS.map((option) => ({
                                      value: option.value,
                                      label: tr(option.id, option.en),
                                    }))}
                                  />
                                </div>
                              </div>

                              <div className="space-y-1">
                                <Label className="text-[10px]">{tr('Deskripsi *', 'Description *')}</Label>
                                <Input
                                  type="text"
                                  required
                                  value={editDescription}
                                  onChange={(e) => setEditDescription(e.target.value)}
                                  placeholder={tr('Deskripsi pengeluaran *', 'Expense description *')}
                                  className="h-8 text-xs"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                  <Label className="text-[10px]">{tr('Nominal (Rp) *', 'Amount (Rp) *')}</Label>
                                  <Input
                                    type="number"
                                    required
                                    min="1"
                                    value={editAmount}
                                    onChange={(e) => setEditAmount(e.target.value)}
                                    placeholder={tr('Nominal (Rp) *', 'Amount (Rp) *')}
                                    className="h-8 text-xs font-bold"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-[10px]">{tr('Toko / Vendor', 'Store / Vendor')}</Label>
                                  <Input
                                    type="text"
                                    value={editVendor}
                                    onChange={(e) => setEditVendor(e.target.value)}
                                    placeholder={tr('Toko / vendor', 'Store / vendor')}
                                    className="h-8 text-xs"
                                  />
                                </div>
                              </div>

                              <div className="flex items-center justify-end gap-2 pt-1">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={cancelEditExpense}
                                  disabled={saving}
                                  className="h-7 text-[11px]"
                                >
                                  {tr('Batal', 'Cancel')}
                                </Button>
                                <Button
                                  type="submit"
                                  size="sm"
                                  disabled={saving}
                                  className="h-7 text-[11px]"
                                >
                                  {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan Perubahan', 'Save Changes')}
                                </Button>
                              </div>
                            </form>
                          ) : (
                            <>
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-[11px] font-bold text-foreground">{expense.description}</p>
                                  <p className="text-[10px] text-muted-foreground">
                                    {formatDate(expense.expense_date)} · {categoryLabel(expense.category)}
                                    {expense.vendor ? ` · ${expense.vendor}` : ''}
                                  </p>
                                </div>
                                <div className="shrink-0 text-right">
                                  <p className="text-[11px] font-bold text-foreground">
                                    {formatCurrency(Number(expense.amount))}
                                  </p>
                                  {canEditInPanel && (
                                    <div className="mt-1 flex items-center justify-end gap-1">
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => startEditExpense(expense)}
                                        disabled={saving}
                                        className="h-6 gap-1 px-1.5 text-[10px] text-blue-600 hover:bg-blue-500/10 hover:text-blue-600"
                                      >
                                        <Pencil size={10} /> {tr('Edit', 'Edit')}
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => deleteExpense(expense.id)}
                                        disabled={saving}
                                        className="h-6 gap-1 px-1.5 text-[10px] text-rose-600 hover:bg-rose-500/10 hover:text-rose-600"
                                      >
                                        <Trash2 size={10} /> {tr('Hapus', 'Delete')}
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              </div>
                              {expense.receipts.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {expense.receipts.map((receipt: any) => (
                                    <div key={receipt.id} className="relative">
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        onClick={() => openReceipt(receipt)}
                                        className="h-12 w-12 overflow-hidden rounded-lg p-0"
                                        title={receipt.file_name}
                                      >
                                        {isPdfReceipt(receipt.mime_type, receipt.file_name) ? (
                                          <FileText size={16} className="text-rose-500" />
                                        ) : isExcelReceipt(receipt.mime_type, receipt.file_name) ? (
                                          <span className="flex flex-col items-center justify-center text-emerald-600">
                                            <FileSpreadsheet size={16} />
                                            <span className="mt-0.5 text-[7px] font-bold uppercase">XLS</span>
                                          </span>
                                        ) : (
                                          <img
                                            src={`${receipt.url}?token=${getToken()}`}
                                            alt={receipt.file_name}
                                            loading="lazy"
                                            className="h-full w-full object-cover"
                                          />
                                        )}
                                      </Button>
                                      {canEditInPanel && (
                                        <Button
                                          type="button"
                                          variant="destructive"
                                          size="icon"
                                          onClick={() => deleteReceipt(expense.id, receipt.id)}
                                          className="absolute -right-1 -top-1 h-4 w-4 rounded-full p-0"
                                          aria-label="Remove receipt"
                                        >
                                          <X size={9} />
                                        </Button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {canEditInPanel && (
                  <form
                    onSubmit={addExpense}
                    className="space-y-2.5 rounded-2xl border border-border bg-muted/30 p-3"
                  >
                    <h4 className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      {tr('Catat Pengeluaran', 'Add Expense')}
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[10px]">{tr('Tanggal', 'Date')}</Label>
                        <MobileDatePicker value={expenseDate} onChange={setExpenseDate} />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[10px]">{tr('Kategori', 'Category')}</Label>
                        <MobileSelect
                          value={category}
                          onChange={setCategory}
                          title={tr('Kategori', 'Category')}
                          options={CATEGORY_OPTIONS.map((option) => ({
                            value: option.value,
                            label: tr(option.id, option.en),
                          }))}
                        />
                      </div>
                    </div>
                    <Input
                      type="text"
                      required
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder={tr('Deskripsi pengeluaran *', 'Expense description *')}
                      className="text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        type="number"
                        required
                        min="1"
                        value={expenseAmount}
                        onChange={(event) => setExpenseAmount(event.target.value)}
                        placeholder={tr('Nominal (Rp) *', 'Amount (Rp) *')}
                        className="text-xs font-bold"
                      />
                      <Input
                        type="text"
                        value={vendor}
                        onChange={(event) => setVendor(event.target.value)}
                        placeholder={tr('Toko / vendor', 'Store / vendor')}
                        className="text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setCameraOpen(true)}
                        className="gap-1.5 border-2 border-dashed text-[11px]"
                      >
                        <Camera size={14} className="text-emerald-600" />
                        {tr('Kamera', 'Camera')}
                      </Button>
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="gap-1.5 border-2 border-dashed text-[11px]"
                      >
                        <label>
                          <Upload size={14} className="text-blue-600" />
                          {tr('Unggah', 'Upload')}
                          <input
                            type="file"
                            accept="image/*,application/pdf,.xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                            multiple
                            onChange={handleReceiptFiles}
                            className="hidden"
                          />
                        </label>
                      </Button>
                    </div>

                    {receipts.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {receipts.map((receipt, index) => (
                          <div key={`${receipt.name}-${index}`} className="relative">
                            {isPdfReceipt(receipt.mime, receipt.name) ? (
                              <span className="flex h-12 w-12 items-center justify-center rounded-lg border border-border bg-card text-rose-500">
                                <FileText size={16} />
                              </span>
                            ) : isExcelReceipt(receipt.mime, receipt.name) ? (
                              <span className="flex h-12 w-12 flex-col items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-600">
                                <FileSpreadsheet size={16} />
                                <span className="mt-0.5 text-[7px] font-bold uppercase">XLS</span>
                              </span>
                            ) : (
                              <img
                                src={receipt.dataUrl}
                                alt={receipt.name}
                                className="h-12 w-12 rounded-lg border border-border object-cover"
                              />
                            )}
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon"
                              onClick={() => setReceipts((current) => current.filter((_, i) => i !== index))}
                              className="absolute -right-1 -top-1 h-4 w-4 rounded-full p-0"
                              aria-label="Remove"
                            >
                              <X size={9} />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}

                    <Button type="submit" disabled={saving} className="w-full text-[11px]">
                      {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan Pengeluaran', 'Save Expense')}
                    </Button>
                  </form>
                )}

                <div className="space-y-2 border-t border-border pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={downloadPdfReport}
                    disabled={downloadingPdf}
                    className="w-full gap-2 text-[11px]"
                  >
                    <FileDown size={14} className="text-emerald-600" />
                    {downloadingPdf
                      ? tr('Menyiapkan Laporan PDF...', 'Preparing PDF Report...')
                      : tr('Unduh Laporan Realisasi (PDF)', 'Download Realization Report (PDF)')}
                  </Button>

                  {detail.rights.canSubmitReport && (
                    <Button
                      type="button"
                      onClick={submitReport}
                      disabled={saving || !hasExpenses}
                      className="w-full bg-emerald-600 text-[11px] text-white hover:bg-emerald-700"
                    >
                      {tr('Kirim Realisasi untuk Persetujuan', 'Submit Realization for Approval')}
                    </Button>
                  )}
                </div>

                {detail.rights.canCancel && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={cancelRequest}
                    disabled={saving}
                    className="w-full border-rose-500/40 text-[11px] text-rose-600 hover:bg-rose-500/10 hover:text-rose-600"
                  >
                    {tr('Batalkan Pengajuan', 'Cancel Request')}
                  </Button>
                )}

                <PettyCashHistory history={detail.history} />
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Receipt Preview Dialog */}
      <Dialog open={Boolean(previewUrl)} onOpenChange={(open) => !open && setPreviewUrl(null)}>
        <DialogContent className="max-w-lg p-0">
          <DialogHeader>
            <DialogTitle className="text-xs uppercase">
              {tr('Bukti Pengeluaran', 'Expense Receipt')}
            </DialogTitle>
          </DialogHeader>
          <div className="p-4">
            <div className="flex max-h-[70vh] items-center justify-center overflow-y-auto rounded-xl bg-muted p-2">
              {previewUrl && (
                <img src={previewUrl} alt="Receipt" className="max-h-[65vh] w-auto rounded object-contain" />
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <CameraModal
        isOpen={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(photo) =>
          setReceipts((current) => [
            ...current,
            { dataUrl: photo, name: `camera-${Date.now()}.jpg`, mime: 'image/jpeg' },
          ])
        }
        title={tr('Ambil Foto Nota / Struk', 'Take Receipt Photo')}
        facingMode="environment"
      />

      {!showForm && !openId && (
        <EssFab
          onClick={() => setShowForm(true)}
          label={tr('Ajukan', 'New')}
        />
      )}
    </div>
  );
};
