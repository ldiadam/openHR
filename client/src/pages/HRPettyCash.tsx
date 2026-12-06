import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileDown,
  FileText,
  FileSpreadsheet,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { apiFetch, getToken } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { generatePettyCashPdf } from '../utils/pettyCashPdf';
import { PettyCashHistory } from '../components/PettyCashHistory';
import { TableSkeleton } from '../components/Skeleton';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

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

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-100 text-rose-800',
  cancelled: 'bg-slate-200 text-slate-600',
  report_submitted: 'bg-sky-100 text-sky-800',
  report_approved: 'bg-emerald-100 text-emerald-800',
  report_rejected: 'bg-orange-100 text-orange-800',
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
  const { companyName, logoUrl, modules } = useCompany();
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('open');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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

  useLockBodyScroll(Boolean(openId) || Boolean(previewUrl) || Boolean(editingExpense));

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await apiFetch<any>('/petty-cash/requests');
      setRequests(res.requests || []);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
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
    setMsg(null);
    try {
      const res = await apiFetch<any>(`/petty-cash/requests/${id}`);
      setDetail(res);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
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
    setMsg(null);
    try {
      await apiFetch(path, {
        method: 'POST',
        body: body ? JSON.stringify(body) : undefined,
      });
      setMsg({ type: 'success', text: successText });
      setNote('');
      await load(true);
      if (openId) {
        const refreshed = await apiFetch<any>(`/petty-cash/requests/${openId}`);
        setDetail(refreshed);
      }
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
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
      setMsg({
        type: 'error',
        text: tr('Nominal pengeluaran harus lebih dari 0.', 'Expense amount must be greater than 0.'),
      });
      return;
    }
    if (!editDescription.trim()) {
      setMsg({
        type: 'error',
        text: tr('Deskripsi pengeluaran wajib diisi.', 'Expense description is required.'),
      });
      return;
    }

    setSaving(true);
    setMsg(null);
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
      setMsg({
        type: 'success',
        text: tr('Pengeluaran berhasil diperbarui.', 'Expense updated successfully.'),
      });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const deleteExpense = async (expenseId: string) => {
    if (!openId) return;
    if (!window.confirm(tr('Hapus pengeluaran ini?', 'Delete this expense?'))) return;
    setSaving(true);
    try {
      await apiFetch(`/petty-cash/requests/${openId}/expenses/${expenseId}`, { method: 'DELETE' });
      const refreshed = await apiFetch<any>(`/petty-cash/requests/${openId}`);
      setDetail(refreshed);
      await load(true);
      setMsg({
        type: 'success',
        text: tr('Pengeluaran berhasil dihapus.', 'Expense deleted successfully.'),
      });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const categoryLabel = (code: string) => {
    const label = CATEGORY_LABELS[code];
    return label ? tr(label.id, label.en) : code;
  };

  const statusBadge = (status: string) => (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[9px] font-bold ${
        STATUS_STYLES[status] || STATUS_STYLES.pending
      }`}
    >
      {STATUS_LABELS[status] ? tr(STATUS_LABELS[status].id, STATUS_LABELS[status].en) : status}
    </span>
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
      setMsg({ type: 'error', text: tr('Gagal mengunduh laporan PDF.', 'Failed to download PDF report.') });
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
          <h1 className="text-lg font-black tracking-tight text-slate-900">
            {tr('Petty Cash', 'Petty Cash')}
          </h1>
          <p className="text-[11px] text-slate-500">
            {tr(
              'Persetujuan permintaan dana dan pemeriksaan laporan realisasi pengeluaran.',
              'Approve cash requests and review realization expense reports.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => load(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
          {tr('Muat ulang', 'Refresh')}
        </button>
      </div>

      {msg && (
        <div
          className={`flex items-start gap-2 rounded-2xl border p-3 text-[11px] font-medium ${
            msg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {msg.type === 'success' ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
          <span className="flex-1">{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} aria-label="Dismiss">
            <X size={13} />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                filter === item.key ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tr(item.id, item.en)}
            </button>
          ))}
        </div>
        <div className="relative ml-auto">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={tr('Cari nama / referensi', 'Search name / reference')}
            className="w-52 rounded-xl border border-slate-300 py-1.5 pl-8 pr-2 text-[11px] focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          {loading ? (
            <table className="w-full">
              <TableSkeleton rows={5} columns={7} />
            </table>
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
                  cell: (row) => <span className="font-mono text-[11px] font-semibold text-zinc-700">{row.reference_no || '—'}</span>,
                },
                {
                  id: 'employee',
                  header: tr('Pemohon', 'Employee'),
                  sortValue: (row) => row.full_name || '',
                  cell: (row) => (
                    <div>
                      <div className="font-semibold text-zinc-900">{row.full_name}</div>
                      <div className="text-[10px] text-zinc-400">{row.department_name || '—'}</div>
                    </div>
                  ),
                },
                {
                  id: 'purpose',
                  header: tr('Tujuan', 'Purpose'),
                  cell: (row) => <span className="max-w-[220px] truncate block text-zinc-700">{row.purpose}</span>,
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

      {openId && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeDetail();
          }}
        >
          <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[92vh] sm:rounded-3xl">
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-slate-900">
                  {request?.full_name || tr('Petty cash', 'Petty cash')}
                </h3>
                <p className="truncate text-[11px] text-slate-500">
                  {request?.reference_no || '—'} · {request?.department_name || '—'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {detail && (
                  <button
                    type="button"
                    onClick={downloadPdfReport}
                    disabled={downloadingPdf}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 shadow-xs hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
                    title={tr('Unduh Laporan PDF', 'Download PDF Report')}
                  >
                    <FileDown size={13} className="text-emerald-600" />
                    <span>{downloadingPdf ? tr('Mengunduh...', 'Downloading...') : tr('Unduh PDF', 'Download PDF')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeDetail}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Close"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 text-xs">
              {detailLoading || !detail ? (
                <p className="py-10 text-center text-slate-400">{tr('Memuat...', 'Loading...')}</p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    {statusBadge(request.status)}
                    <span className="text-[10px] text-slate-500">
                      {tr('Diajukan', 'Submitted')}: {formatDate(request.created_at)}
                    </span>
                    {request.approver_name && (
                      <span className="text-[10px] text-slate-500">
                        {tr('Disetujui oleh', 'Approved by')}: {request.approver_name}
                      </span>
                    )}
                  </div>

                  <section className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {tr('Tujuan', 'Purpose')}
                    </p>
                    <p className="mt-1 text-slate-800">{request.purpose}</p>
                  </section>

                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: tr('Dana Diterima', 'Cash Received'), value: detail.totals.disbursed_amount },
                      { label: tr('Total Realisasi', 'Total Realized'), value: detail.totals.total_realized },
                      { label: tr('Selisih', 'Difference'), value: detail.totals.variance },
                    ].map((item) => (
                      <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                        <p className="text-[9px] font-bold uppercase tracking-wide text-slate-400">{item.label}</p>
                        <p className="mt-1 truncate text-[12px] font-bold text-slate-900">
                          {formatCurrency(Number(item.value || 0))}
                        </p>
                      </div>
                    ))}
                  </div>

                  {Number(detail.availableCarryForward || 0) > 0 && request.status === 'pending' && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-[11px] text-blue-900">
                      {tr(
                        `Karyawan memiliki saldo carry-forward sebesar ${formatCurrency(Number(detail.availableCarryForward))}. Saat disetujui, saldo tersebut otomatis diperhitungkan dan pencairan tunai baru hanya selisihnya.`,
                        `Employee has a carry-forward balance of ${formatCurrency(Number(detail.availableCarryForward))}. Approving will apply it automatically and only the net difference is disbursed in cash.`
                      )}
                    </div>
                  )}

                  {Number(detail.totals?.carry_forward_amount || 0) > 0 && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] text-blue-900">
                      {tr('Dari Saldo Carry Forward', 'From Carry-Forward')}:{' '}
                      <b>{formatCurrency(Number(detail.totals.carry_forward_amount))}</b> ·{' '}
                      {tr('Tunai Baru Dicairkan', 'Net Cash Disbursed')}:{' '}
                      <b>{formatCurrency(Number(detail.totals.net_cash_disbursed || 0))}</b>
                    </div>
                  )}

                  {request.status === 'report_approved' && Number(detail.totals?.variance || 0) !== 0 && (
                    <section className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          {tr('Penyelesaian Sisa Saldo', 'Balance Settlement')}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                            request.settlement_type === 'returned'
                              ? 'bg-emerald-100 text-emerald-800'
                              : request.settlement_type === 'carry_forward'
                                ? 'bg-blue-100 text-blue-800'
                                : request.settlement_type === 'reimbursed'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {request.settlement_type === 'returned'
                            ? tr('Dikembalikan', 'Returned')
                            : request.settlement_type === 'carry_forward'
                              ? tr('Carry Forward', 'Carry Forward')
                              : request.settlement_type === 'reimbursed'
                                ? tr('Diganti', 'Reimbursed')
                                : tr('Belum Diselesaikan', 'Unsettled')}
                        </span>
                      </div>
                      {request.settlement_note && (
                        <p className="text-[11px] text-slate-600">{request.settlement_note}</p>
                      )}
                      {detail.rights?.canSettle && Number(detail.totals?.variance || 0) > 0 && (
                        <div className="space-y-2 pt-1">
                          <input
                            type="text"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder={tr('Catatan penyelesaian (opsional)...', 'Settlement note (optional)...')}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px]"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() =>
                                runAction(
                                  `/petty-cash/requests/${openId}/settle`,
                                  { settlement_type: 'returned', settlement_note: note.trim() || undefined },
                                  tr('Sisa dana ditandai sudah dikembalikan.', 'Marked remaining cash as returned.')
                                )
                              }
                              className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              {tr('Tandai Dikembalikan', 'Mark Cash Returned')}
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() =>
                                runAction(
                                  `/petty-cash/requests/${openId}/settle`,
                                  { settlement_type: 'carry_forward', settlement_note: note.trim() || undefined },
                                  tr('Saldo dibawa ke periode berikutnya.', 'Balance carried forward to next cycle.')
                                )
                              }
                              className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                            >
                              {tr('Carry Forward', 'Carry Forward')}
                            </button>
                          </div>
                        </div>
                      )}
                      {detail.rights?.canSettle && Number(detail.totals?.variance || 0) < 0 && (
                        <div className="pt-1">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              runAction(
                                `/petty-cash/requests/${openId}/settle`,
                                { settlement_type: 'reimbursed', settlement_note: note.trim() || undefined },
                                tr('Kurang bayar ditandai sudah diganti.', 'Marked deficit as reimbursed.')
                              )
                            }
                            className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            {tr('Tandai Kurang Bayar Diganti', 'Mark Deficit Reimbursed')}
                          </button>
                        </div>
                      )}
                    </section>
                  )}

                  {request.rejection_note && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] text-rose-800">
                      <b>{tr('Alasan penolakan', 'Rejection note')}:</b> {request.rejection_note}
                    </div>
                  )}
                  {request.report_note && (
                    <div className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-[11px] text-orange-800">
                      <b>{tr('Catatan pemeriksa', 'Reviewer note')}:</b> {request.report_note}
                    </div>
                  )}

                  <section className="space-y-2">
                    <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      {tr('Rincian Pengeluaran', 'Expense Details')}
                    </h4>
                    {detail.expenses.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-[11px] text-slate-400">
                        {tr('Belum ada pengeluaran.', 'No expenses yet.')}
                      </p>
                    ) : (
                      <div className="overflow-hidden rounded-xl border border-zinc-200">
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
                              <tr key={expense.id}>
                                <td className="whitespace-nowrap px-3 py-2 text-slate-600">
                                  {formatDate(expense.expense_date)}
                                </td>
                                <td className="px-3 py-2 text-slate-700">{categoryLabel(expense.category)}</td>
                                <td className="px-3 py-2 text-slate-700">
                                  {expense.description}
                                  {expense.vendor ? (
                                    <span className="block text-[10px] text-slate-400">{expense.vendor}</span>
                                  ) : null}
                                </td>
                                <td className="whitespace-nowrap px-3 py-2 text-right font-semibold text-slate-800">
                                  {formatCurrency(Number(expense.amount))}
                                </td>
                                <td className="px-3 py-2">
                                  <div className="flex flex-wrap justify-end gap-1">
                                    {expense.receipts.length === 0 ? (
                                      <span className="text-[10px] text-rose-500">
                                        {tr('Tidak ada', 'None')}
                                      </span>
                                    ) : (
                                      expense.receipts.map((receipt: any) => (
                                        <button
                                          key={receipt.id}
                                          type="button"
                                          onClick={() => openReceipt(receipt)}
                                          className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-100 text-slate-500 hover:border-blue-400"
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
                                        </button>
                                      ))
                                    )}
                                  </div>
                                </td>
                                <td className="whitespace-nowrap px-3 py-2 text-right">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => startEditExpense(expense)}
                                      disabled={saving}
                                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-semibold text-blue-600 hover:bg-blue-50 disabled:opacity-50"
                                      title={tr('Edit Pengeluaran', 'Edit Expense')}
                                    >
                                      <Pencil size={11} /> {tr('Edit', 'Edit')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteExpense(expense.id)}
                                      disabled={saving}
                                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                                      title={tr('Hapus Pengeluaran', 'Delete Expense')}
                                    >
                                      <Trash2 size={11} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={downloadPdfReport}
                        disabled={downloadingPdf}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2 text-[11px] font-bold text-slate-700 shadow-xs hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <FileDown size={14} className="text-emerald-600" />
                        {downloadingPdf ? tr('Menyiapkan Laporan PDF...', 'Preparing PDF Report...') : tr('Unduh Laporan Realisasi (PDF)', 'Download Realization Report (PDF)')}
                      </button>
                    </div>
                  </section>

                  {(detail.rights.canReject || detail.rights.canReviewReport) && (
                    <section className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                        {tr('Keputusan', 'Decision')}
                      </h4>
                      <textarea
                        rows={2}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder={
                          detail.rights.canReviewReport
                            ? tr('Catatan pengembalian (wajib jika dikembalikan)', 'Return note (required when sending back)')
                            : tr('Catatan penolakan (wajib jika ditolak)', 'Rejection note (required when rejecting)')
                        }
                        className="w-full rounded-xl border border-slate-300 p-2.5"
                      />
                      <div className="flex flex-wrap gap-2">
                        {detail.rights.canApprove && (
                          <button
                            type="button"
                            onClick={() =>
                              runAction(
                                `/petty-cash/requests/${openId}/approve`,
                                null,
                                tr('Petty cash disetujui dan dicairkan.', 'Petty cash approved and disbursed.')
                              )
                            }
                            disabled={saving}
                            className="flex-1 rounded-xl bg-emerald-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {tr('Setujui & Cairkan', 'Approve & Disburse')}
                          </button>
                        )}
                        {detail.rights.canApprove && (
                          <button
                            type="button"
                            onClick={() =>
                              note.trim()
                                ? runAction(
                                    `/petty-cash/requests/${openId}/reject`,
                                    { note: note.trim() },
                                    tr('Pengajuan ditolak.', 'Request rejected.')
                                  )
                                : setMsg({
                                    type: 'error',
                                    text: tr('Isi catatan penolakan.', 'Enter a rejection note.'),
                                  })
                            }
                            disabled={saving}
                            className="flex-1 rounded-xl border border-rose-300 px-3 py-2 text-[11px] font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            {tr('Tolak', 'Reject')}
                          </button>
                        )}
                        {detail.rights.canReviewReport && (
                          <button
                            type="button"
                            onClick={() =>
                              runAction(
                                `/petty-cash/requests/${openId}/report-approve`,
                                null,
                                tr('Realisasi disetujui.', 'Report approved.')
                              )
                            }
                            disabled={saving}
                            className="flex-1 rounded-xl bg-emerald-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {tr('Setujui Realisasi', 'Approve Report')}
                          </button>
                        )}
                        {detail.rights.canReviewReport && (
                          <button
                            type="button"
                            onClick={() =>
                              note.trim()
                                ? runAction(
                                    `/petty-cash/requests/${openId}/report-reject`,
                                    { note: note.trim() },
                                    tr('Realisasi dikembalikan.', 'Report sent back.')
                                  )
                                : setMsg({
                                    type: 'error',
                                    text: tr('Isi catatan pengembalian.', 'Enter a return note.'),
                                  })
                            }
                            disabled={saving}
                            className="flex-1 rounded-xl border border-rose-300 px-3 py-2 text-[11px] font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            {tr('Kembalikan', 'Send Back')}
                          </button>
                        )}
                      </div>
                    </section>
                  )}

                  <PettyCashHistory history={detail.history} />
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {previewUrl && (
        <div
          onClick={() => setPreviewUrl(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div
            className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-4 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-xs font-bold uppercase text-slate-800">
                {tr('Bukti Pengeluaran', 'Expense Receipt')}
              </h4>
              <button
                type="button"
                onClick={() => setPreviewUrl(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X size={15} />
              </button>
            </div>
            <div className="flex max-h-[70vh] items-center justify-center overflow-y-auto rounded-xl bg-slate-950 p-2">
              <img src={previewUrl} alt="Receipt" className="max-h-[65vh] w-auto rounded object-contain" />
            </div>
          </div>
        </div>
      )}

      {editingExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-800">
                {tr('Edit Pengeluaran', 'Edit Expense')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingExpense(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={saveEditExpense} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    {tr('Tanggal *', 'Date *')}
                  </label>
                  <input
                    type="date"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 p-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    {tr('Kategori *', 'Category *')}
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 p-2 text-xs text-slate-900"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([catKey, catVal]) => (
                      <option key={catKey} value={catKey}>
                        {tr(catVal.id, catVal.en)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  {tr('Deskripsi *', 'Description *')}
                </label>
                <input
                  type="text"
                  required
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder={tr('Deskripsi pengeluaran *', 'Expense description *')}
                  className="w-full rounded-xl border border-slate-300 p-2 text-xs text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    {tr('Nominal (Rp) *', 'Amount (Rp) *')}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    placeholder="393900"
                    className="w-full rounded-xl border border-slate-300 p-2 text-xs font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    {tr('Toko / Vendor', 'Store / Vendor')}
                  </label>
                  <input
                    type="text"
                    value={editVendor}
                    onChange={(e) => setEditVendor(e.target.value)}
                    placeholder={tr('Toko / vendor', 'Store / vendor')}
                    className="w-full rounded-xl border border-slate-300 p-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingExpense(null)}
                  disabled={saving}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  {tr('Batal', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:bg-slate-300"
                >
                  {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan Perubahan', 'Save Changes')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
