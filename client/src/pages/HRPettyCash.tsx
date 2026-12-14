import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Eye,
  FileDown,
  FileText,
  FileSpreadsheet,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { apiFetch, downloadFile, getLocalMonthString, getToken } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { generatePettyCashPdf } from '../utils/pettyCashPdf';
import { PettyCashHistory } from '../components/PettyCashHistory';
import { TableSkeleton } from '../components/Skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { confirmAction } from '@/components/ui/confirm-dialog';
import { DataTable } from '@/components/ui/data-table';
import { DatePicker } from '@/components/ui/date-picker';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';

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

const CATEGORY_LABELS: Record<string, { id: string; en: string }> = {
  transport: { id: 'Transport', en: 'Transport' },
  meals: { id: 'Makan & Konsumsi', en: 'Meals & Catering' },
  office_supplies: { id: 'Perlengkapan Kantor', en: 'Office Supplies' },
  utilities: { id: 'Utilitas', en: 'Utilities' },
  maintenance: { id: 'Perbaikan & Perawatan', en: 'Repairs & Maintenance' },
  travel: { id: 'Perjalanan Dinas', en: 'Business Travel' },
  other: { id: 'Lain-lain', en: 'Other' },
};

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

const FILTERS = [
  { key: 'open', id: 'Perlu tindakan', en: 'Needs action' },
  { key: 'all', id: 'Semua', en: 'All' },
  { key: 'approved', id: 'Disetujui', en: 'Approved' },
  { key: 'rejected', id: 'Ditolak', en: 'Rejected' },
];

const OPEN_STATUSES = ['pending', 'report_submitted'];
const APPROVED_STATUSES = ['approved', 'report_approved'];
const REJECTED_STATUSES = ['rejected', 'report_rejected', 'cancelled'];

export const HRPettyCash: React.FC = () => {
  const { tr, formatCurrency, formatDate } = useLanguage();
  const { companyName, documentLogoUrl: logoUrl, modules } = useCompany();
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [exportMonth, setExportMonth] = useState(() => getLocalMonthString());
  const [exportingLedger, setExportingLedger] = useState(false);

  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('open');
  const [search, setSearch] = useState('');

  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [editingExpense, setEditingExpense] = useState<any | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editCategory, setEditCategory] = useState('office_supplies');
  const [editDescription, setEditDescription] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editVendor, setEditVendor] = useState('');

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await apiFetch<any>('/petty-cash/requests');
      setRequests(res.requests || []);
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

  const filtered = useMemo(() => {
    return requests.filter((row) => {
      if (filter === 'open' && !OPEN_STATUSES.includes(row.status)) return false;
      if (filter === 'approved' && !APPROVED_STATUSES.includes(row.status)) return false;
      if (filter === 'rejected' && !REJECTED_STATUSES.includes(row.status)) return false;

      if (search.trim()) {
        const needle = search.trim().toLowerCase();
        const haystack = [row.full_name, row.nik, row.reference_no, row.purpose, row.department_name]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [requests, filter, search]);

  const openDetail = async (id: string) => {
    setOpenId(id);
    setDetail(null);
    setDetailLoading(true);
    setNote('');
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

  const closeDetail = () => {
    setOpenId(null);
    setDetail(null);
    setNote('');
  };

  const runAction = async (path: string, body: Record<string, unknown> | null, successText: string) => {
    setSaving(true);
    try {
      await apiFetch(path, {
        method: 'POST',
        body: body ? JSON.stringify(body) : undefined,
      });
      toast.success(successText);
      setNote('');
      await load(true);
      if (openId) {
        const refreshed = await apiFetch<any>(`/petty-cash/requests/${openId}`);
        setDetail(refreshed);
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const startEditExpense = (expense: any) => {
    setEditingExpense(expense);
    setEditDate(expense.expense_date ? String(expense.expense_date).slice(0, 10) : '');
    setEditCategory(expense.category || 'office_supplies');
    setEditDescription(expense.description || '');
    setEditAmount(String(expense.amount ?? ''));
    setEditVendor(expense.vendor || '');
  };

  const saveEditExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!openId || !editingExpense) return;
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
      await apiFetch(`/petty-cash/requests/${openId}/expenses/${editingExpense.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          expense_date: editDate,
          category: editCategory,
          description: editDescription.trim(),
          amount: parsedAmount,
          vendor: editVendor.trim() || null,
        }),
      });
      setEditingExpense(null);
      const refreshed = await apiFetch<any>(`/petty-cash/requests/${openId}`);
      setDetail(refreshed);
      await load(true);
      toast.success(tr('Pengeluaran berhasil diperbarui.', 'Expense updated successfully.'));
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteExpense = async (expenseId: string) => {
    if (!openId) return;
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
      const refreshed = await apiFetch<any>(`/petty-cash/requests/${openId}`);
      setDetail(refreshed);
      await load(true);
      toast.success(tr('Pengeluaran berhasil dihapus.', 'Expense deleted successfully.'));
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const categoryLabel = (code: string) => {
    const label = CATEGORY_LABELS[code];
    return label ? tr(label.id, label.en) : code;
  };

  const statusBadge = (status: string) => (
    <Badge
      variant={STATUS_VARIANTS[status] || 'warning'}
      className="rounded-full px-2 py-0.5 text-[9px] font-bold"
    >
      {STATUS_LABELS[status] ? tr(STATUS_LABELS[status].id, STATUS_LABELS[status].en) : status}
    </Badge>
  );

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

  const openReceipt = (receipt: any) => {
    const url = `${receipt.url}?token=${getToken()}`;
    if (isPdfReceipt(receipt.mime_type, receipt.file_name) || isExcelReceipt(receipt.mime_type, receipt.file_name)) {
      window.open(url, '_blank');
      return;
    }
    setPreviewUrl(url);
  };

  const request = detail?.request;

  return (
    <div className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-black tracking-tight text-foreground">
            {tr('Petty Cash', 'Petty Cash')}
          </h1>
          <p className="text-[11px] text-muted-foreground">
            {tr(
              'Persetujuan permintaan dana dan pemeriksaan laporan realisasi pengeluaran.',
              'Approve cash requests and review realization expense reports.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="month"
            value={exportMonth}
            onChange={(e) => setExportMonth(e.target.value)}
            className="h-8 w-[145px] text-xs"
            aria-label={tr('Bulan laporan petty cash', 'Petty cash report month')}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={exportingLedger || !exportMonth}
            onClick={async () => {
              setExportingLedger(true);
              try {
                await downloadFile(
                  `/petty-cash/export-ledger?month=${encodeURIComponent(exportMonth)}`,
                  `Petty_Cash_${exportMonth}.xlsx`
                );
                toast.success(tr('Buku kas kecil berhasil diunduh.', 'Petty cash ledger downloaded.'));
              } catch (err: any) {
                toast.error(err.message || tr('Gagal mengunduh Excel.', 'Failed to export Excel.'));
              } finally {
                setExportingLedger(false);
              }
            }}
            className="gap-1.5"
          >
            <FileSpreadsheet size={13} className="text-emerald-600" />
            {exportingLedger ? tr('Mengekspor...', 'Exporting...') : tr('Ekspor Excel', 'Export Excel')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => load(true)}
            disabled={refreshing}
            className="gap-1.5"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            {tr('Muat ulang', 'Refresh')}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((item) => (
            <Button
              key={item.key}
              type="button"
              size="sm"
              variant={filter === item.key ? 'default' : 'outline'}
              onClick={() => setFilter(item.key)}
              className="h-7 px-2.5 text-[11px] font-bold"
            >
              {tr(item.id, item.en)}
            </Button>
          ))}
        </div>
        <div className="relative ml-auto">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={tr('Cari nama / referensi', 'Search name / reference')}
            className="h-8 w-52 pl-8 text-[11px]"
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          {loading ? (
            <Table>
              <TableSkeleton rows={5} columns={7} />
            </Table>
          ) : (
            <DataTable
              data={filtered}
              getRowKey={(row) => row.id}
              onRowClick={(row) => openDetail(row.id)}
              searchPlaceholder={tr('Cari nama, departemen, atau referensi...', 'Search name, department, or reference...')}
              searchText={(row) => `${row.reference_no || ''} ${row.full_name || ''} ${row.department_name || ''} ${row.purpose || ''}`}
              emptyMessage={tr('Tidak ada pengajuan petty cash.', 'No petty cash requests.')}
              columns={[
                {
                  id: 'ref',
                  header: tr('Referensi', 'Reference'),
                  sortValue: (row) => row.reference_no || '',
                  cell: (row) => <span className="font-mono text-[11px] font-semibold text-muted-foreground">{row.reference_no || '—'}</span>,
                },
                {
                  id: 'employee',
                  header: tr('Pemohon', 'Employee'),
                  sortValue: (row) => row.full_name || '',
                  cell: (row) => (
                    <div>
                      <div className="font-semibold text-foreground">{row.full_name}</div>
                      <div className="text-[10px] text-muted-foreground">{row.department_name || '—'}</div>
                    </div>
                  ),
                },
                {
                  id: 'purpose',
                  header: tr('Tujuan', 'Purpose'),
                  cell: (row) => <span className="max-w-[220px] truncate block text-foreground/85">{row.purpose}</span>,
                },
                {
                  id: 'cash',
                  header: tr('Dana', 'Cash'),
                  headerClassName: 'text-right',
                  className: 'text-right whitespace-nowrap',
                  sortValue: (row) => Number(row.disbursed_amount ?? row.requested_amount ?? 0),
                  cell: (row) => formatCurrency(Number(row.disbursed_amount ?? row.requested_amount ?? 0)),
                },
                {
                  id: 'realized',
                  header: tr('Realisasi', 'Realized'),
                  headerClassName: 'text-right',
                  className: 'text-right whitespace-nowrap',
                  sortValue: (row) => Number(row.total_realized || 0),
                  cell: (row) => formatCurrency(Number(row.total_realized || 0)),
                },
                {
                  id: 'status',
                  header: 'Status',
                  sortValue: (row) => row.status || '',
                  cell: (row) => statusBadge(row.status),
                },
                {
                  id: 'actions',
                  header: tr('Aksi', 'Action'),
                  headerClassName: 'text-right',
                  className: 'text-right',
                  cell: (row) => (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-[11px]"
                      onClick={(event) => {
                        event.stopPropagation();
                        openDetail(row.id);
                      }}
                    >
                      <Eye size={12} /> {tr('Buka', 'Open')}
                    </Button>
                  ),
                },
              ]}
            />
          )}
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog open={Boolean(openId)} onOpenChange={(open) => !open && closeDetail()}>
        <DialogContent className="max-w-3xl max-h-[92vh] p-0">
          <DialogHeader className="flex-row items-start justify-between gap-3 space-y-0 pr-12">
            <div className="min-w-0">
              <DialogTitle className="truncate text-sm">
                {request?.full_name || tr('Petty cash', 'Petty cash')}
              </DialogTitle>
              <DialogDescription className="truncate text-[11px]">
                {request?.reference_no || '—'} · {request?.department_name || '—'}
              </DialogDescription>
            </div>
            {detail && (
              <div className="flex shrink-0 items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={exportingLedger}
                  onClick={async () => {
                    if (!detail?.request?.id) return;
                    setExportingLedger(true);
                    try {
                      await downloadFile(
                        `/petty-cash/export-ledger?requestId=${encodeURIComponent(detail.request.id)}`,
                        `Petty_Cash_${detail.request.reference_no || detail.request.id}.xlsx`
                      );
                      toast.success(tr('Laporan Excel berhasil diunduh.', 'Excel report downloaded.'));
                    } catch (err: any) {
                      toast.error(err.message || tr('Gagal mengunduh Excel.', 'Failed to export Excel.'));
                    } finally {
                      setExportingLedger(false);
                    }
                  }}
                  className="h-8 gap-1.5 text-[11px]"
                  title={tr('Unduh Laporan Excel', 'Download Excel Report')}
                >
                  <FileSpreadsheet size={13} className="text-emerald-600" />
                  <span>{exportingLedger ? tr('Mengekspor...', 'Exporting...') : tr('Unduh Excel', 'Download Excel')}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={downloadPdfReport}
                  disabled={downloadingPdf}
                  className="h-8 gap-1.5 text-[11px]"
                  title={tr('Unduh Laporan PDF', 'Download PDF Report')}
                >
                  <FileDown size={13} className="text-emerald-600" />
                  <span>{downloadingPdf ? tr('Mengunduh...', 'Downloading...') : tr('Unduh PDF', 'Download PDF')}</span>
                </Button>
              </div>
            )}
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 text-xs">
            {detailLoading || !detail ? (
              <p className="py-10 text-center text-muted-foreground">{tr('Memuat...', 'Loading...')}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  {statusBadge(request.status)}
                  <span className="text-[10px] text-muted-foreground">
                    {tr('Diajukan', 'Submitted')}: {formatDate(request.created_at)}
                  </span>
                  {request.approver_name && (
                    <span className="text-[10px] text-muted-foreground">
                      {tr('Disetujui oleh', 'Approved by')}: {request.approver_name}
                    </span>
                  )}
                </div>

                <section className="rounded-xl border border-border bg-card p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    {tr('Tujuan', 'Purpose')}
                  </p>
                  <p className="mt-1 text-foreground">{request.purpose}</p>
                </section>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: tr('Dana Diterima', 'Cash Received'), value: detail.totals.disbursed_amount },
                    { label: tr('Total Realisasi', 'Total Realized'), value: detail.totals.total_realized },
                    { label: tr('Selisih', 'Difference'), value: detail.totals.variance },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-border bg-muted/30 p-2.5">
                      <p className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{item.label}</p>
                      <p className="mt-1 truncate text-[12px] font-bold text-foreground">
                        {formatCurrency(Number(item.value || 0))}
                      </p>
                    </div>
                  ))}
                </div>

                {Number(detail.availableCarryForward || 0) > 0 && request.status === 'pending' && (
                  <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-3 text-[11px] text-blue-700 dark:text-blue-300">
                    {tr(
                      `Karyawan memiliki saldo carry-forward sebesar ${formatCurrency(Number(detail.availableCarryForward))}. Saat disetujui, saldo tersebut otomatis diperhitungkan dan pencairan tunai baru hanya selisihnya.`,
                      `Employee has a carry-forward balance of ${formatCurrency(Number(detail.availableCarryForward))}. Approving will apply it automatically and only the net difference is disbursed in cash.`
                    )}
                  </div>
                )}

                {Number(detail.totals?.carry_forward_amount || 0) > 0 && (
                  <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-[11px] text-blue-700 dark:text-blue-300">
                    {tr('Dari Saldo Carry Forward', 'From Carry-Forward')}:{' '}
                    <b>{formatCurrency(Number(detail.totals.carry_forward_amount))}</b> ·{' '}
                    {tr('Tunai Baru Dicairkan', 'Net Cash Disbursed')}:{' '}
                    <b>{formatCurrency(Number(detail.totals.net_cash_disbursed || 0))}</b>
                  </div>
                )}

                {request.status === 'report_approved' && Number(detail.totals?.variance || 0) !== 0 && (
                  <section className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                        {tr('Penyelesaian Sisa Saldo', 'Balance Settlement')}
                      </p>
                      <Badge
                        variant={
                          request.settlement_type === 'returned'
                            ? 'success'
                            : request.settlement_type === 'carry_forward' || request.settlement_type === 'reimbursed'
                              ? 'info'
                              : 'warning'
                        }
                        className="rounded-full px-2 py-0.5 text-[9px] font-bold"
                      >
                        {request.settlement_type === 'returned'
                          ? tr('Dikembalikan', 'Returned')
                          : request.settlement_type === 'carry_forward'
                            ? tr('Carry Forward', 'Carry Forward')
                            : request.settlement_type === 'reimbursed'
                              ? tr('Diganti', 'Reimbursed')
                              : tr('Belum Diselesaikan', 'Unsettled')}
                      </Badge>
                    </div>
                    {request.settlement_note && (
                      <p className="text-[11px] text-muted-foreground">{request.settlement_note}</p>
                    )}
                    {detail.rights?.canSettle && Number(detail.totals?.variance || 0) > 0 && (
                      <div className="space-y-2 pt-1">
                        <Input
                          type="text"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder={tr('Catatan penyelesaian (opsional)...', 'Settlement note (optional)...')}
                          className="h-8 text-[11px]"
                        />
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            disabled={saving}
                            onClick={() =>
                              runAction(
                                `/petty-cash/requests/${openId}/settle`,
                                { settlement_type: 'returned', settlement_note: note.trim() || undefined },
                                tr('Sisa dana ditandai sudah dikembalikan.', 'Marked remaining cash as returned.')
                              )
                            }
                            className="flex-1 bg-emerald-600 text-[11px] text-white hover:bg-emerald-700"
                          >
                            {tr('Tandai Dikembalikan', 'Mark Cash Returned')}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={saving}
                            onClick={() =>
                              runAction(
                                `/petty-cash/requests/${openId}/settle`,
                                { settlement_type: 'carry_forward', settlement_note: note.trim() || undefined },
                                tr('Saldo dibawa ke periode berikutnya.', 'Balance carried forward to next cycle.')
                              )
                            }
                            className="flex-1 text-[11px]"
                          >
                            {tr('Carry Forward', 'Carry Forward')}
                          </Button>
                        </div>
                      </div>
                    )}
                    {detail.rights?.canSettle && Number(detail.totals?.variance || 0) < 0 && (
                      <div className="pt-1">
                        <Button
                          type="button"
                          size="sm"
                          disabled={saving}
                          onClick={() =>
                            runAction(
                              `/petty-cash/requests/${openId}/settle`,
                              { settlement_type: 'reimbursed', settlement_note: note.trim() || undefined },
                              tr('Kurang bayar ditandai sudah diganti.', 'Marked deficit as reimbursed.')
                            )
                          }
                          className="w-full bg-indigo-600 text-[11px] text-white hover:bg-indigo-700"
                        >
                          {tr('Tandai Kurang Bayar Diganti', 'Mark Deficit Reimbursed')}
                        </Button>
                      </div>
                    )}
                  </section>
                )}

                {request.rejection_note && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-[11px] text-rose-700 dark:text-rose-300">
                    <b>{tr('Alasan penolakan', 'Rejection note')}:</b> {request.rejection_note}
                  </div>
                )}
                {request.report_note && (
                  <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-3 text-[11px] text-orange-700 dark:text-orange-300">
                    <b>{tr('Catatan pemeriksa', 'Reviewer note')}:</b> {request.report_note}
                  </div>
                )}

                <section className="space-y-2">
                  <h4 className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    {tr('Rincian Pengeluaran', 'Expense Details')}
                  </h4>
                  {detail.expenses.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border p-4 text-center text-[11px] text-muted-foreground">
                      {tr('Belum ada pengeluaran.', 'No expenses yet.')}
                    </p>
                  ) : (
                    <div className="overflow-hidden rounded-xl border border-border">
                      <Table className="text-[11px]">
                        <TableHeader>
                          <TableRow>
                            <TableHead className="px-3 py-2 text-[10px]">{tr('Tanggal', 'Date')}</TableHead>
                            <TableHead className="px-3 py-2 text-[10px]">{tr('Kategori', 'Category')}</TableHead>
                            <TableHead className="px-3 py-2 text-[10px]">{tr('Deskripsi', 'Description')}</TableHead>
                            <TableHead className="px-3 py-2 text-right text-[10px]">{tr('Nominal', 'Amount')}</TableHead>
                            <TableHead className="px-3 py-2 text-right text-[10px]">{tr('Bukti', 'Receipts')}</TableHead>
                            <TableHead className="px-3 py-2 text-right text-[10px]">{tr('Aksi', 'Action')}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {detail.expenses.map((expense: any) => (
                            <TableRow key={expense.id}>
                              <TableCell className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                                {formatDate(expense.expense_date)}
                              </TableCell>
                              <TableCell className="px-3 py-2 text-foreground/85">{categoryLabel(expense.category)}</TableCell>
                              <TableCell className="px-3 py-2 text-foreground">
                                {expense.description}
                                {expense.vendor ? (
                                  <span className="block text-[10px] text-muted-foreground">{expense.vendor}</span>
                                ) : null}
                              </TableCell>
                              <TableCell className="whitespace-nowrap px-3 py-2 text-right font-semibold text-foreground">
                                {formatCurrency(Number(expense.amount))}
                              </TableCell>
                              <TableCell className="px-3 py-2">
                                <div className="flex flex-wrap justify-end gap-1">
                                  {expense.receipts.length === 0 ? (
                                    <span className="text-[10px] text-rose-500">
                                      {tr('Tidak ada', 'None')}
                                    </span>
                                  ) : (
                                    expense.receipts.map((receipt: any) => (
                                      <Button
                                        key={receipt.id}
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        onClick={() => openReceipt(receipt)}
                                        className="h-9 w-9 overflow-hidden p-0"
                                        title={receipt.file_name}
                                      >
                                        {isPdfReceipt(receipt.mime_type, receipt.file_name) ? (
                                          <FileText size={14} className="text-rose-500" />
                                        ) : isExcelReceipt(receipt.mime_type, receipt.file_name) ? (
                                          <FileSpreadsheet size={14} className="text-emerald-600" />
                                        ) : (
                                          <img
                                            src={`${receipt.url}?token=${getToken()}`}
                                            alt={receipt.file_name}
                                            loading="lazy"
                                            className="h-full w-full object-cover"
                                          />
                                        )}
                                      </Button>
                                    ))
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="whitespace-nowrap px-3 py-2 text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => startEditExpense(expense)}
                                    disabled={saving}
                                    className="h-7 gap-1 px-2 text-[10px] text-blue-600 hover:bg-blue-500/10 hover:text-blue-600"
                                    title={tr('Edit Pengeluaran', 'Edit Expense')}
                                  >
                                    <Pencil size={11} /> {tr('Edit', 'Edit')}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => deleteExpense(expense.id)}
                                    disabled={saving}
                                    className="h-7 w-7 text-rose-600 hover:bg-rose-500/10 hover:text-rose-600"
                                    title={tr('Hapus Pengeluaran', 'Delete Expense')}
                                  >
                                    <Trash2 size={11} />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                  <div className="pt-2">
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
                  </div>
                </section>

                {(detail.rights.canReject || detail.rights.canReviewReport) && (
                  <section className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
                    <h4 className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      {tr('Keputusan', 'Decision')}
                    </h4>
                    <Textarea
                      rows={2}
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder={
                        detail.rights.canReviewReport
                          ? tr('Catatan pengembalian (wajib jika dikembalikan)', 'Return note (required when sending back)')
                          : tr('Catatan penolakan (wajib jika ditolak)', 'Rejection note (required when rejecting)')
                      }
                      className="min-h-[60px] text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      {detail.rights.canApprove && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            runAction(
                              `/petty-cash/requests/${openId}/approve`,
                              null,
                              tr('Petty cash disetujui dan dicairkan.', 'Petty cash approved and disbursed.')
                            )
                          }
                          disabled={saving}
                          className="flex-1 bg-emerald-600 text-[11px] text-white hover:bg-emerald-700"
                        >
                          {tr('Setujui & Cairkan', 'Approve & Disburse')}
                        </Button>
                      )}
                      {detail.rights.canApprove && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            note.trim()
                              ? runAction(
                                  `/petty-cash/requests/${openId}/reject`,
                                  { note: note.trim() },
                                  tr('Pengajuan ditolak.', 'Request rejected.')
                                )
                              : toast.error(tr('Isi catatan penolakan.', 'Enter a rejection note.'))
                          }
                          disabled={saving}
                          className="flex-1 border-rose-500/40 text-[11px] text-rose-600 hover:bg-rose-500/10 hover:text-rose-600"
                        >
                          {tr('Tolak', 'Reject')}
                        </Button>
                      )}
                      {detail.rights.canReviewReport && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            runAction(
                              `/petty-cash/requests/${openId}/report-approve`,
                              null,
                              tr('Realisasi disetujui.', 'Report approved.')
                            )
                          }
                          disabled={saving}
                          className="flex-1 bg-emerald-600 text-[11px] text-white hover:bg-emerald-700"
                        >
                          {tr('Setujui Realisasi', 'Approve Report')}
                        </Button>
                      )}
                      {detail.rights.canReviewReport && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            note.trim()
                              ? runAction(
                                  `/petty-cash/requests/${openId}/report-reject`,
                                  { note: note.trim() },
                                  tr('Realisasi dikembalikan.', 'Report sent back.')
                                )
                              : toast.error(tr('Isi catatan pengembalian.', 'Enter a return note.'))
                          }
                          disabled={saving}
                          className="flex-1 border-rose-500/40 text-[11px] text-rose-600 hover:bg-rose-500/10 hover:text-rose-600"
                        >
                          {tr('Kembalikan', 'Send Back')}
                        </Button>
                      )}
                    </div>
                  </section>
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

      {/* Edit Expense Dialog */}
      <Dialog open={Boolean(editingExpense)} onOpenChange={(open) => !open && setEditingExpense(null)}>
        <DialogContent className="max-w-md p-0">
          <DialogHeader>
            <DialogTitle>{tr('Edit Pengeluaran', 'Edit Expense')}</DialogTitle>
          </DialogHeader>

          <form onSubmit={saveEditExpense} className="flex flex-col">
            <div className="space-y-3 px-6 py-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>{tr('Tanggal *', 'Date *')}</Label>
                  <DatePicker value={editDate} onChange={setEditDate} required />
                </div>
                <div className="space-y-1">
                  <Label>{tr('Kategori *', 'Category *')}</Label>
                  <Select value={editCategory} onValueChange={setEditCategory}>
                    <SelectTrigger className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(CATEGORY_LABELS).map(([catKey, catVal]) => (
                        <SelectItem key={catKey} value={catKey}>
                          {tr(catVal.id, catVal.en)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1">
                <Label>{tr('Deskripsi *', 'Description *')}</Label>
                <Input
                  type="text"
                  required
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder={tr('Deskripsi pengeluaran *', 'Expense description *')}
                  className="text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>{tr('Nominal (Rp) *', 'Amount (Rp) *')}</Label>
                  <Input
                    type="number"
                    required
                    min="1"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    placeholder="393900"
                    className="text-xs font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <Label>{tr('Toko / Vendor', 'Store / Vendor')}</Label>
                  <Input
                    type="text"
                    value={editVendor}
                    onChange={(e) => setEditVendor(e.target.value)}
                    placeholder={tr('Toko / vendor', 'Store / vendor')}
                    className="text-xs"
                  />
                </div>
              </div>
            </div>

            <DialogFooter className="bg-muted/30">
              <Button type="button" variant="outline" onClick={() => setEditingExpense(null)} disabled={saving}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan Perubahan', 'Save Changes')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
