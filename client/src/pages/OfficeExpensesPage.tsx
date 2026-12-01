import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Repeat,
  SkipForward,
  Trash2,
  X,
  AlertTriangle,
  FileDown,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { generateOfficeExpenseReportPdf } from '../utils/officeExpensePdf';

const CATEGORY_OPTIONS = [
  { value: 'rent', id: 'Sewa Kantor', en: 'Office Rent' },
  { value: 'utilities', id: 'Listrik & Air', en: 'Electricity & Water' },
  { value: 'internet_telecom', id: 'Internet & Telepon', en: 'Internet & Telecom' },
  { value: 'software_saas', id: 'Software & SaaS', en: 'Software & SaaS' },
  { value: 'building_maintenance', id: 'IPL & Maintenance', en: 'Building & Maintenance' },
  { value: 'cleaning_security', id: 'Kebersihan & Keamanan', en: 'Cleaning & Security' },
  { value: 'supplies', id: 'Perlengkapan Kantor', en: 'Office Supplies' },
  { value: 'insurance', id: 'Asuransi', en: 'Insurance' },
  { value: 'tax_fees', id: 'Pajak & Iuran', en: 'Taxes & Fees' },
  { value: 'other', id: 'Lainnya', en: 'Other' },
] as const;

const FREQUENCY_OPTIONS = [
  { value: 'monthly', id: 'Bulanan', en: 'Monthly' },
  { value: 'quarterly', id: 'Triwulan (3 bln)', en: 'Quarterly' },
  { value: 'yearly', id: 'Tahunan', en: 'Yearly' },
] as const;

const PAYMENT_METHOD_OPTIONS = [
  { value: 'transfer', id: 'Transfer Bank', en: 'Bank Transfer' },
  { value: 'auto_debit', id: 'Auto-Debit', en: 'Auto-Debit' },
  { value: 'virtual_account', id: 'Virtual Account', en: 'Virtual Account' },
  { value: 'cash', id: 'Tunai', en: 'Cash' },
  { value: 'card', id: 'Kartu Kredit/Debit', en: 'Card' },
] as const;

const QUICK_PRESETS = [
  { titleId: 'Sewa Kantor', titleEn: 'Office Rent', category: 'rent', due_day: 1, estimated_amount: 10000000 },
  { titleId: 'Listrik PLN', titleEn: 'Electricity (PLN)', category: 'utilities', due_day: 20, estimated_amount: 1500000 },
  { titleId: 'Internet Kantor', titleEn: 'Office Internet', category: 'internet_telecom', due_day: 15, estimated_amount: 800000 },
  { titleId: 'Air PDAM / Galon', titleEn: 'Water / Drinking Water', category: 'utilities', due_day: 20, estimated_amount: 400000 },
  { titleId: 'Kebersihan & Keamanan', titleEn: 'Cleaning & Security', category: 'cleaning_security', due_day: 5, estimated_amount: 1200000 },
  { titleId: 'Langganan Software / Email', titleEn: 'Software / SaaS', category: 'software_saas', due_day: 10, estimated_amount: 600000 },
] as const;

function currentMonthISO(): string {
  return new Date().toISOString().slice(0, 7);
}

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export const OfficeExpensesPage: React.FC = () => {
  const { tr } = useLanguage();
  const { companyName, logoUrl, modules } = useCompany();
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const [tab, setTab] = useState<'monthly' | 'plans'>('monthly');
  const [month, setMonth] = useState<string>(currentMonthISO());
  const [statusFilter, setStatusFilter] = useState<'all' | 'planned' | 'paid' | 'skipped'>('all');
  const [search, setSearch] = useState('');

  const [entries, setEntries] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    plannedTotal: 0,
    paidTotal: 0,
    remainingTotal: 0,
    variance: 0,
    paidCount: 0,
    overdueCount: 0,
    skippedCount: 0,
    totalCount: 0,
  });
  const [activePlansCount, setActivePlansCount] = useState(0);
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Plan modal state
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<any>(null);
  const [planTitle, setPlanTitle] = useState('');
  const [planCategory, setPlanCategory] = useState('utilities');
  const [planVendor, setPlanVendor] = useState('');
  const [planAmount, setPlanAmount] = useState('');
  const [planDueDay, setPlanDueDay] = useState('15');
  const [planFrequency, setPlanFrequency] = useState('monthly');
  const [planMethod, setPlanMethod] = useState('transfer');
  const [planNotes, setPlanNotes] = useState('');

  // Entry modal state (add/edit one-off or edit planned)
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<any>(null);
  const [entryTitle, setEntryTitle] = useState('');
  const [entryCategory, setEntryCategory] = useState('utilities');
  const [entryVendor, setEntryVendor] = useState('');
  const [entryMethod, setEntryMethod] = useState('transfer');
  const [entryPlannedAmount, setEntryPlannedAmount] = useState('');
  const [entryActualAmount, setEntryActualAmount] = useState('');
  const [entryDueDate, setEntryDueDate] = useState('');
  const [entryNotes, setEntryNotes] = useState('');

  // Mark paid modal state
  const [payEntry, setPayEntry] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  const categoryLabel = useCallback(
    (code: string) => {
      const found = CATEGORY_OPTIONS.find((c) => c.value === code);
      return found ? tr(found.id, found.en) : code;
    },
    [tr]
  );

  const methodLabel = useCallback(
    (code: string) => {
      const found = PAYMENT_METHOD_OPTIONS.find((m) => m.value === code);
      return found ? tr(found.id, found.en) : code;
    },
    [tr]
  );

  const frequencyLabel = useCallback(
    (code: string) => {
      const found = FREQUENCY_OPTIONS.find((f) => f.value === code);
      return found ? tr(found.id, found.en) : code;
    },
    [tr]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [entriesRes, plansRes] = await Promise.all([
        apiFetch<any>(`/office-expenses/entries?month=${encodeURIComponent(month)}`),
        apiFetch<any>('/office-expenses/plans'),
      ]);
      setEntries(entriesRes.entries || []);
      if (entriesRes.summary) setSummary(entriesRes.summary);
      setActivePlansCount(Number(entriesRes.activePlansCount || 0));
      setPlans(plansRes.plans || []);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (!q) return true;
      const hay = `${row.title || ''} ${row.vendor || ''} ${categoryLabel(row.category)}`.toLowerCase();
      return hay.includes(q);
    });
  }, [entries, statusFilter, search, categoryLabel]);

  const todayISO = new Date().toISOString().slice(0, 10);

  const handleGenerateMonth = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await apiFetch<any>('/office-expenses/entries/generate', {
        method: 'POST',
        body: JSON.stringify({ month }),
      });
      setMsg({ type: 'success', text: res.message });
      await loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const openNewPlan = (preset?: (typeof QUICK_PRESETS)[number]) => {
    setEditingPlan(null);
    setPlanTitle(preset ? tr(preset.titleId, preset.titleEn) : '');
    setPlanCategory(preset?.category || 'utilities');
    setPlanVendor('');
    setPlanAmount(preset ? String(preset.estimated_amount) : '');
    setPlanDueDay(preset ? String(preset.due_day) : '15');
    setPlanFrequency('monthly');
    setPlanMethod('transfer');
    setPlanNotes('');
    setPlanModalOpen(true);
  };

  const openEditPlan = (plan: any) => {
    setEditingPlan(plan);
    setPlanTitle(plan.title || '');
    setPlanCategory(plan.category || 'utilities');
    setPlanVendor(plan.vendor || '');
    setPlanAmount(String(plan.estimated_amount || ''));
    setPlanDueDay(String(plan.due_day || 1));
    setPlanFrequency(plan.frequency || 'monthly');
    setPlanMethod(plan.payment_method || 'transfer');
    setPlanNotes(plan.notes || '');
    setPlanModalOpen(true);
  };

  const savePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const payload = {
        title: planTitle.trim(),
        category: planCategory,
        vendor: planVendor.trim() || null,
        estimated_amount: Number(planAmount),
        due_day: Number(planDueDay),
        frequency: planFrequency,
        payment_method: planMethod,
        notes: planNotes.trim() || null,
      };
      if (editingPlan) {
        await apiFetch(`/office-expenses/plans/${editingPlan.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setMsg({ type: 'success', text: tr('Template diperbarui.', 'Template updated.') });
      } else {
        await apiFetch('/office-expenses/plans', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMsg({ type: 'success', text: tr('Template ditambahkan.', 'Template added.') });
      }
      setPlanModalOpen(false);
      await loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const togglePlanActive = async (plan: any) => {
    setSaving(true);
    setMsg(null);
    try {
      await apiFetch(`/office-expenses/plans/${plan.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !plan.is_active }),
      });
      await loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const deletePlan = async (plan: any) => {
    if (!window.confirm(tr(`Hapus template "${plan.title}"?`, `Delete template "${plan.title}"?`))) return;
    setSaving(true);
    setMsg(null);
    try {
      await apiFetch(`/office-expenses/plans/${plan.id}`, { method: 'DELETE' });
      setMsg({ type: 'success', text: tr('Template dihapus.', 'Template deleted.') });
      await loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const openNewEntry = () => {
    setEditingEntry(null);
    setEntryTitle('');
    setEntryCategory('other');
    setEntryVendor('');
    setEntryMethod('transfer');
    setEntryPlannedAmount('');
    setEntryActualAmount('');
    setEntryDueDate(`${month}-15`);
    setEntryNotes('');
    setEntryModalOpen(true);
  };

  const openEditEntry = (entry: any) => {
    setEditingEntry(entry);
    setEntryTitle(entry.title || '');
    setEntryCategory(entry.category || 'utilities');
    setEntryVendor(entry.vendor || '');
    setEntryMethod(entry.payment_method || 'transfer');
    setEntryPlannedAmount(String(entry.planned_amount || ''));
    setEntryActualAmount(entry.actual_amount != null ? String(entry.actual_amount) : '');
    setEntryDueDate(entry.due_date || `${month}-01`);
    setEntryNotes(entry.notes || '');
    setEntryModalOpen(true);
  };

  const saveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const payload = {
        month,
        title: entryTitle.trim(),
        category: entryCategory,
        vendor: entryVendor.trim() || null,
        payment_method: entryMethod,
        planned_amount: Number(entryPlannedAmount),
        actual_amount: entryActualAmount ? Number(entryActualAmount) : null,
        due_date: entryDueDate,
        notes: entryNotes.trim() || null,
      };
      if (editingEntry) {
        await apiFetch(`/office-expenses/entries/${editingEntry.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setMsg({ type: 'success', text: tr('Item pengeluaran diperbarui.', 'Expense item updated.') });
      } else {
        await apiFetch('/office-expenses/entries', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMsg({ type: 'success', text: tr('Pengeluaran ditambahkan.', 'Expense added.') });
      }
      setEntryModalOpen(false);
      await loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const openPayModal = (entry: any) => {
    setPayEntry(entry);
    setPayAmount(String(entry.actual_amount ?? entry.planned_amount ?? ''));
    setPayRef(entry.reference_no || '');
    setPayNotes(entry.notes || '');
  };

  const confirmPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payEntry) return;
    setSaving(true);
    setMsg(null);
    try {
      await apiFetch(`/office-expenses/entries/${payEntry.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status: 'paid',
          actual_amount: Number(payAmount),
          reference_no: payRef.trim() || null,
          notes: payNotes.trim() || null,
        }),
      });
      setPayEntry(null);
      setMsg({ type: 'success', text: tr('Ditandai sudah dibayar.', 'Marked as paid.') });
      await loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const updateEntryStatus = async (entry: any, status: 'planned' | 'skipped') => {
    setSaving(true);
    setMsg(null);
    try {
      await apiFetch(`/office-expenses/entries/${entry.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      await loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const deleteEntry = async (entry: any) => {
    if (!window.confirm(tr(`Hapus "${entry.title}" dari bulan ${month}?`, `Delete "${entry.title}" from ${month}?`))) {
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      await apiFetch(`/office-expenses/entries/${entry.id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const header = ['Month', 'Due Date', 'Title', 'Category', 'Vendor', 'Method', 'Planned', 'Actual', 'Status', 'Reference'];
    const rows = entries.map((r) => [
      r.month,
      r.due_date,
      `"${String(r.title || '').replace(/"/g, '""')}"`,
      categoryLabel(r.category),
      `"${String(r.vendor || '').replace(/"/g, '""')}"`,
      methodLabel(r.payment_method),
      r.planned_amount,
      r.actual_amount ?? '',
      r.status,
      `"${String(r.reference_no || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `office-expenses-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPdfReport = async () => {
    setDownloadingPdf(true);
    try {
      const blob = await generateOfficeExpenseReportPdf({
        companyName,
        logoUrl,
        month,
        entries,
        summary,
        templateLabels: {
          currencySymbol: modules.template_currency_symbol,
          preparedBy: modules.template_prepared_by,
          checkedBy: modules.template_checked_by,
          approvedBy: modules.template_approved_by,
        },
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `office-expense-report-${month}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || tr('Gagal membuat laporan PDF.', 'Failed to generate PDF report.') });
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <CalendarClock size={22} className="text-blue-600" />
            {tr('Perencana Biaya Kantor Bulanan', 'Monthly Office Expense Planner')}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {tr(
              'Kelola tagihan rutin kantor (sewa, listrik, internet, SaaS) dan pantau pembayaran tiap bulan.',
              'Manage recurring office bills (rent, utilities, internet, SaaS) and track monthly payments.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('monthly')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === 'monthly' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tr('Rencana Bulanan', 'Monthly Plan')}
          </button>
          <button
            type="button"
            onClick={() => setTab('plans')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === 'plans' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Repeat size={13} />
            {tr('Template Rutin', 'Recurring Templates')} ({plans.length})
          </button>
        </div>
      </div>

      {msg && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium ${
            msg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      )}

      {tab === 'monthly' ? (
        <>
          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMonth((m) => shiftMonth(m, -1))}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft size={15} />
              </button>
              <input
                type="month"
                value={month}
                onChange={(e) => e.target.value && setMonth(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-900"
              />
              <button
                type="button"
                onClick={() => setMonth((m) => shiftMonth(m, 1))}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight size={15} />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleGenerateMonth}
                disabled={saving || activePlansCount === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw size={13} className={saving ? 'animate-spin' : ''} />
                {tr('Generate dari Template', 'Generate from Templates')}
              </button>
              <button
                type="button"
                onClick={openNewEntry}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                <Plus size={14} />
                {tr('Tambah Pengeluaran', 'Add Expense')}
              </button>
              {entries.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={downloadPdfReport}
                    disabled={downloadingPdf}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                  >
                    <FileDown size={13} />
                    {downloadingPdf ? tr('Menyiapkan...', 'Preparing...') : tr('Laporan PDF', 'PDF Report')}
                  </button>
                  <button
                    type="button"
                    onClick={exportCsv}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Download size={13} />
                    CSV
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {tr('Total Anggaran', 'Planned Budget')}
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">{formatRupiah(summary.plannedTotal)}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {summary.totalCount - summary.skippedCount} {tr('item aktif', 'active items')}
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-2xs">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                {tr('Sudah Dibayar', 'Paid')}
              </p>
              <p className="mt-1 text-lg font-bold text-emerald-900">{formatRupiah(summary.paidTotal)}</p>
              <p className="mt-0.5 text-[11px] text-emerald-700">
                {summary.paidCount} {tr('lunas', 'settled')}
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-2xs">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                {tr('Sisa Tagihan', 'Remaining Due')}
              </p>
              <p className="mt-1 text-lg font-bold text-amber-900">{formatRupiah(summary.remainingTotal)}</p>
              <p className="mt-0.5 text-[11px] text-amber-700">
                {summary.overdueCount > 0 ? (
                  <span className="font-bold text-rose-600">
                    {summary.overdueCount} {tr('jatuh tempo lewat', 'overdue')}
                  </span>
                ) : (
                  tr('Semua tepat waktu', 'On schedule')
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {tr('Selisih Anggaran', 'Budget Variance')}
              </p>
              <p
                className={`mt-1 text-lg font-bold ${
                  summary.variance < 0 ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                {formatRupiah(summary.variance)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {summary.variance >= 0 ? tr('Hemat / sesuai rencana', 'Under or on budget') : tr('Melebihi rencana', 'Over budget')}
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'planned', 'paid', 'skipped'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                    statusFilter === st
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {st === 'all'
                    ? tr('Semua', 'All')
                    : st === 'planned'
                      ? tr('Belum Dibayar', 'Unpaid')
                      : st === 'paid'
                        ? tr('Lunas', 'Paid')
                        : tr('Dilewati', 'Skipped')}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Cari tagihan atau vendor...', 'Search bill or vendor...')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs sm:w-64"
            />
          </div>

          {/* Entries Table */}
          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              {tr('Memuat rencana biaya kantor...', 'Loading office expense plan...')}
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
              <CalendarClock size={28} className="mx-auto text-slate-300" />
              <p className="text-xs font-medium text-slate-600">
                {entries.length === 0
                  ? tr(`Belum ada rencana pengeluaran untuk bulan ${month}.`, `No expense items planned for ${month} yet.`)
                  : tr('Tidak ada item yang cocok dengan filter.', 'No items match the current filter.')}
              </p>
              {entries.length === 0 && (
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  {activePlansCount > 0 ? (
                    <button
                      type="button"
                      onClick={handleGenerateMonth}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      <RefreshCw size={13} />
                      {tr(`Generate ${activePlansCount} Template Rutin`, `Generate ${activePlansCount} Recurring Templates`)}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setTab('plans')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                    >
                      <Repeat size={13} />
                      {tr('Buat Template Rutin Dulu', 'Create Recurring Templates First')}
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">{tr('Pengeluaran', 'Expense')}</th>
                    <th className="px-4 py-3">{tr('Jatuh Tempo', 'Due Date')}</th>
                    <th className="px-4 py-3">{tr('Metode', 'Method')}</th>
                    <th className="px-4 py-3 text-right">{tr('Rencana', 'Planned')}</th>
                    <th className="px-4 py-3 text-right">{tr('Aktual', 'Actual')}</th>
                    <th className="px-4 py-3">{tr('Status', 'Status')}</th>
                    <th className="px-4 py-3 text-right">{tr('Aksi', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEntries.map((row) => {
                    const isOverdue = row.status === 'planned' && String(row.due_date || '') < todayISO;
                    return (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{row.title}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                              {categoryLabel(row.category)}
                            </span>
                            {row.vendor && <span>· {row.vendor}</span>}
                            {row.plan_id && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] text-blue-600">
                                <Repeat size={10} /> {tr('Rutin', 'Recurring')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className={`font-medium ${isOverdue ? 'text-rose-600 font-bold' : 'text-slate-700'}`}>
                            {row.due_date}
                          </div>
                          {isOverdue && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600">
                              <AlertTriangle size={10} /> {tr('Terlambat', 'Overdue')}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{methodLabel(row.payment_method)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                          {formatRupiah(row.planned_amount)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {row.actual_amount != null ? (
                            <span className="font-semibold text-emerald-700">{formatRupiah(row.actual_amount)}</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              row.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : row.status === 'skipped'
                                  ? 'bg-slate-100 text-slate-600'
                                  : isOverdue
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {row.status === 'paid'
                              ? tr('Lunas', 'Paid')
                              : row.status === 'skipped'
                                ? tr('Dilewati', 'Skipped')
                                : tr('Terjadwal', 'Planned')}
                          </span>
                          {row.reference_no && (
                            <div className="mt-0.5 font-mono text-[10px] text-slate-400">{row.reference_no}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {row.status === 'planned' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openPayModal(row)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                                >
                                  <CheckCircle2 size={12} />
                                  {tr('Bayar', 'Pay')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateEntryStatus(row, 'skipped')}
                                  title={tr('Lewati bulan ini', 'Skip this month')}
                                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                                >
                                  <SkipForward size={13} />
                                </button>
                              </>
                            )}
                            {row.status !== 'planned' && (
                              <button
                                type="button"
                                onClick={() => updateEntryStatus(row, 'planned')}
                                className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                              >
                                {tr('Reset', 'Reopen')}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditEntry(row)}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                              aria-label="Edit"
                            >
                              <Edit3 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteEntry(row)}
                              className="rounded-lg border border-slate-200 p-1.5 text-rose-500 hover:bg-rose-50 cursor-pointer"
                              aria-label="Delete"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        /* Recurring Templates Tab */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900">
                {tr('Daftar Tagihan & Biaya Rutin Kantor', 'Recurring Office Bills & Subscriptions')}
              </h2>
              <p className="text-[11px] text-slate-500">
                {tr(
                  'Template aktif dapat langsung di-generate ke rencana bulanan setiap awal bulan.',
                  'Active templates can be generated into any monthly plan in one click.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openNewPlan()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              <Plus size={14} />
              {tr('Tambah Template Rutin', 'Add Recurring Template')}
            </button>
          </div>

          {/* Quick-add presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 mr-1">
              {tr('Preset cepat:', 'Quick add:')}
            </span>
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.titleEn}
                type="button"
                onClick={() => openNewPlan(preset)}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 cursor-pointer"
              >
                + {tr(preset.titleId, preset.titleEn)}
              </button>
            ))}
          </div>

          {plans.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
              {tr(
                'Belum ada template pengeluaran rutin. Gunakan preset di atas atau klik "Tambah Template Rutin".',
                'No recurring templates yet. Use a quick preset above or click "Add Recurring Template".'
              )}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className={`rounded-2xl border p-4 shadow-2xs transition ${
                    plan.is_active ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{plan.title}</h3>
                      <p className="text-[11px] text-slate-500">
                        {categoryLabel(plan.category)} {plan.vendor ? `· ${plan.vendor}` : ''}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        plan.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {plan.is_active ? tr('Aktif', 'Active') : tr('Dijeda', 'Paused')}
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between border-t border-slate-100 pt-3">
                    <span className="text-base font-bold text-slate-900">
                      {formatRupiah(plan.estimated_amount)}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {frequencyLabel(plan.frequency)} · {tr(`Tgl ${plan.due_day}`, `Day ${plan.due_day}`)}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>{methodLabel(plan.payment_method)}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => togglePlanActive(plan)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        title={plan.is_active ? tr('Jeda', 'Pause') : tr('Aktifkan', 'Resume')}
                      >
                        {plan.is_active ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditPlan(plan)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePlan(plan)}
                        className="rounded-lg border border-slate-200 p-1.5 text-rose-500 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Plan Modal */}
      {planModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                {editingPlan
                  ? tr('Edit Template Rutin', 'Edit Recurring Template')
                  : tr('Tambah Template Rutin', 'Add Recurring Template')}
              </h3>
              <button type="button" onClick={() => setPlanModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={savePlan} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">{tr('Nama Tagihan / Biaya *', 'Title *')}</label>
                <input
                  type="text"
                  required
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                  placeholder={tr('Contoh: Internet Biznet Kantor', 'Example: Office Fiber Internet')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">{tr('Kategori', 'Category')}</label>
                  <select
                    value={planCategory}
                    onChange={(e) => setPlanCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {tr(c.id, c.en)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">{tr('Frekuensi', 'Frequency')}</label>
                  <select
                    value={planFrequency}
                    onChange={(e) => setPlanFrequency(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                  >
                    {FREQUENCY_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>
                        {tr(f.id, f.en)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">{tr('Estimasi Nominal (Rp) *', 'Estimated Amount (Rp) *')}</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={planAmount}
                    onChange={(e) => setPlanAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">{tr('Jatuh Tempo (Tgl 1-31) *', 'Due Day (1-31) *')}</label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="31"
                    value={planDueDay}
                    onChange={(e) => setPlanDueDay(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">{tr('Vendor / Penyedia', 'Vendor')}</label>
                  <input
                    type="text"
                    value={planVendor}
                    onChange={(e) => setPlanVendor(e.target.value)}
                    placeholder="PLN, Biznet, Gedung..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">{tr('Metode Bayar', 'Payment Method')}</label>
                  <select
                    value={planMethod}
                    onChange={(e) => setPlanMethod(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                  >
                    {PAYMENT_METHOD_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {tr(m.id, m.en)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">{tr('Catatan', 'Notes')}</label>
                <input
                  type="text"
                  value={planNotes}
                  onChange={(e) => setPlanNotes(e.target.value)}
                  placeholder={tr('ID pelanggan / no rekening...', 'Customer ID / account number...')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {tr('Batal', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan', 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Entry Modal (Add / Edit Monthly Item) */}
      {entryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                {editingEntry
                  ? tr('Edit Pengeluaran Bulanan', 'Edit Monthly Expense')
                  : tr(`Tambah Pengeluaran (${month})`, `Add Expense (${month})`)}
              </h3>
              <button type="button" onClick={() => setEntryModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveEntry} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">{tr('Nama Pengeluaran *', 'Title *')}</label>
                <input
                  type="text"
                  required
                  value={entryTitle}
                  onChange={(e) => setEntryTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">{tr('Kategori', 'Category')}</label>
                  <select
                    value={entryCategory}
                    onChange={(e) => setEntryCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {tr(c.id, c.en)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">{tr('Jatuh Tempo *', 'Due Date *')}</label>
                  <input
                    type="date"
                    required
                    value={entryDueDate}
                    onChange={(e) => setEntryDueDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">{tr('Nominal Rencana (Rp) *', 'Planned Amount (Rp) *')}</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={entryPlannedAmount}
                    onChange={(e) => setEntryPlannedAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">{tr('Nominal Aktual (Rp)', 'Actual Amount (Rp)')}</label>
                  <input
                    type="number"
                    min="0"
                    value={entryActualAmount}
                    onChange={(e) => setEntryActualAmount(e.target.value)}
                    placeholder={tr('Opsional', 'Optional')}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">{tr('Vendor', 'Vendor')}</label>
                  <input
                    type="text"
                    value={entryVendor}
                    onChange={(e) => setEntryVendor(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">{tr('Metode Bayar', 'Payment Method')}</label>
                  <select
                    value={entryMethod}
                    onChange={(e) => setEntryMethod(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                  >
                    {PAYMENT_METHOD_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {tr(m.id, m.en)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">{tr('Catatan', 'Notes')}</label>
                <input
                  type="text"
                  value={entryNotes}
                  onChange={(e) => setEntryNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEntryModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {tr('Batal', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan', 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mark Paid Modal */}
      {payEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                {tr('Konfirmasi Pembayaran', 'Confirm Payment')}
              </h3>
              <button type="button" onClick={() => setPayEntry(null)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <p className="mb-3 text-xs font-semibold text-slate-700">{payEntry.title}</p>
            <form onSubmit={confirmPaid} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  {tr('Nominal Dibayar (Rp) *', 'Actual Paid Amount (Rp) *')}
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  {tr('No. Referensi / Bukti Transfer', 'Reference / Invoice No.')}
                </label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="INV-2026-001 / TRF..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">{tr('Catatan', 'Notes')}</label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayEntry(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {tr('Batal', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving ? tr('Menyimpan...', 'Saving...') : tr('Tandai Lunas', 'Mark as Paid')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
