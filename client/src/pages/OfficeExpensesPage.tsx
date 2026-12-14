import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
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
  AlertTriangle,
  FileDown,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { generateOfficeExpenseReportPdf } from '../utils/officeExpensePdf';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { confirmAction } from '@/components/ui/confirm-dialog';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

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
  const { companyName, documentLogoUrl: logoUrl, modules } = useCompany();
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
      toast.error(err.message);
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
    try {
      const res = await apiFetch<any>('/office-expenses/entries/generate', {
        method: 'POST',
        body: JSON.stringify({ month }),
      });
      toast.success(res.message);
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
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
        toast.success(tr('Template diperbarui.', 'Template updated.'));
      } else {
        await apiFetch('/office-expenses/plans', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(tr('Template ditambahkan.', 'Template added.'));
      }
      setPlanModalOpen(false);
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const togglePlanActive = async (plan: any) => {
    setSaving(true);
    try {
      await apiFetch(`/office-expenses/plans/${plan.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !plan.is_active }),
      });
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const deletePlan = async (plan: any) => {
    const ok = await confirmAction({
      title: tr('Hapus Template', 'Delete Template'),
      description: tr(`Hapus template "${plan.title}"?`, `Delete template "${plan.title}"?`),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    setSaving(true);
    try {
      await apiFetch(`/office-expenses/plans/${plan.id}`, { method: 'DELETE' });
      toast.success(tr('Template dihapus.', 'Template deleted.'));
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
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
        toast.success(tr('Item pengeluaran diperbarui.', 'Expense item updated.'));
      } else {
        await apiFetch('/office-expenses/entries', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(tr('Pengeluaran ditambahkan.', 'Expense added.'));
      }
      setEntryModalOpen(false);
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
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
      toast.success(tr('Ditandai sudah dibayar.', 'Marked as paid.'));
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const updateEntryStatus = async (entry: any, status: 'planned' | 'skipped') => {
    setSaving(true);
    try {
      await apiFetch(`/office-expenses/entries/${entry.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteEntry = async (entry: any) => {
    const ok = await confirmAction({
      title: tr('Hapus Pengeluaran', 'Delete Expense'),
      description: tr(`Hapus "${entry.title}" dari bulan ${month}?`, `Delete "${entry.title}" from ${month}?`),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    setSaving(true);
    try {
      await apiFetch(`/office-expenses/entries/${entry.id}`, { method: 'DELETE' });
      toast.success(tr('Item pengeluaran dihapus.', 'Expense item deleted.'));
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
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
      toast.error(err.message || tr('Gagal membuat laporan PDF.', 'Failed to generate PDF report.'));
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-foreground">
            <CalendarClock size={22} className="text-blue-600" />
            {tr('Perencana Biaya Kantor Bulanan', 'Monthly Office Expense Planner')}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {tr(
              'Kelola tagihan rutin kantor (sewa, listrik, internet, SaaS) dan pantau pembayaran tiap bulan.',
              'Manage recurring office bills (rent, utilities, internet, SaaS) and track monthly payments.'
            )}
          </p>
        </div>

        <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
          <TabsList>
            <TabsTrigger value="monthly">{tr('Rencana Bulanan', 'Monthly Plan')}</TabsTrigger>
            <TabsTrigger value="plans" className="gap-1.5">
              <Repeat size={13} />
              {tr('Template Rutin', 'Recurring Templates')} ({plans.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {tab === 'monthly' ? (
        <>
          {/* Controls */}
          <Card className="rounded-2xl">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setMonth((m) => shiftMonth(m, -1))}
                  className="h-8 w-8"
                  aria-label="Previous month"
                >
                  <ChevronLeft size={15} />
                </Button>
                <Input
                  type="month"
                  value={month}
                  onChange={(e) => e.target.value && setMonth(e.target.value)}
                  className="h-8 w-auto text-xs font-bold"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setMonth((m) => shiftMonth(m, 1))}
                  className="h-8 w-8"
                  aria-label="Next month"
                >
                  <ChevronRight size={15} />
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleGenerateMonth}
                  disabled={saving || activePlansCount === 0}
                  className="gap-1.5 border-blue-500/30 bg-blue-500/10 text-blue-700 hover:bg-blue-500/20 dark:text-blue-300"
                >
                  <RefreshCw size={13} className={saving ? 'animate-spin' : ''} />
                  {tr('Generate dari Template', 'Generate from Templates')}
                </Button>
                <Button type="button" size="sm" onClick={openNewEntry} className="gap-1.5">
                  <Plus size={14} />
                  {tr('Tambah Pengeluaran', 'Add Expense')}
                </Button>
                {entries.length > 0 && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={downloadPdfReport}
                      disabled={downloadingPdf}
                      className="gap-1.5 border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                    >
                      <FileDown size={13} />
                      {downloadingPdf ? tr('Menyiapkan...', 'Preparing...') : tr('Laporan PDF', 'PDF Report')}
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={exportCsv} className="gap-1.5">
                      <Download size={13} />
                      CSV
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card className="rounded-2xl">
              <CardContent className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {tr('Total Anggaran', 'Planned Budget')}
                </p>
                <p className="mt-1 text-lg font-bold text-foreground">{formatRupiah(summary.plannedTotal)}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {summary.totalCount - summary.skippedCount} {tr('item aktif', 'active items')}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-emerald-500/30 bg-emerald-500/10">
              <CardContent className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                  {tr('Sudah Dibayar', 'Paid')}
                </p>
                <p className="mt-1 text-lg font-bold text-foreground">{formatRupiah(summary.paidTotal)}</p>
                <p className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                  {summary.paidCount} {tr('lunas', 'settled')}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-amber-500/30 bg-amber-500/10">
              <CardContent className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                  {tr('Sisa Tagihan', 'Remaining Due')}
                </p>
                <p className="mt-1 text-lg font-bold text-foreground">{formatRupiah(summary.remainingTotal)}</p>
                <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-400">
                  {summary.overdueCount > 0 ? (
                    <span className="font-bold text-rose-600 dark:text-rose-400">
                      {summary.overdueCount} {tr('jatuh tempo lewat', 'overdue')}
                    </span>
                  ) : (
                    tr('Semua tepat waktu', 'On schedule')
                  )}
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl">
              <CardContent className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {tr('Selisih Anggaran', 'Budget Variance')}
                </p>
                <p
                  className={`mt-1 text-lg font-bold ${
                    summary.variance < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'
                  }`}
                >
                  {formatRupiah(summary.variance)}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {summary.variance >= 0
                    ? tr('Hemat / sesuai rencana', 'Under or on budget')
                    : tr('Melebihi rencana', 'Over budget')}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'planned', 'paid', 'skipped'] as const).map((st) => (
                <Button
                  key={st}
                  type="button"
                  size="sm"
                  variant={statusFilter === st ? 'default' : 'outline'}
                  onClick={() => setStatusFilter(st)}
                  className="h-7 rounded-full px-3 text-xs"
                >
                  {st === 'all'
                    ? tr('Semua', 'All')
                    : st === 'planned'
                      ? tr('Belum Dibayar', 'Unpaid')
                      : st === 'paid'
                        ? tr('Lunas', 'Paid')
                        : tr('Dilewati', 'Skipped')}
                </Button>
              ))}
            </div>
            <Input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Cari tagihan atau vendor...', 'Search bill or vendor...')}
              className="h-8 w-full text-xs sm:w-64"
            />
          </div>

          {/* Entries Table */}
          {loading ? (
            <Card className="rounded-2xl">
              <CardContent className="p-8 text-center text-xs text-muted-foreground">
                {tr('Memuat rencana biaya kantor...', 'Loading office expense plan...')}
              </CardContent>
            </Card>
          ) : filteredEntries.length === 0 ? (
            <div className="space-y-3 rounded-2xl border border-dashed border-border bg-card p-10 text-center">
              <CalendarClock size={28} className="mx-auto text-muted-foreground/50" />
              <p className="text-xs font-medium text-muted-foreground">
                {entries.length === 0
                  ? tr(`Belum ada rencana pengeluaran untuk bulan ${month}.`, `No expense items planned for ${month} yet.`)
                  : tr('Tidak ada item yang cocok dengan filter.', 'No items match the current filter.')}
              </p>
              {entries.length === 0 && (
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  {activePlansCount > 0 ? (
                    <Button type="button" size="sm" onClick={handleGenerateMonth} className="gap-1.5">
                      <RefreshCw size={13} />
                      {tr(`Generate ${activePlansCount} Template Rutin`, `Generate ${activePlansCount} Recurring Templates`)}
                    </Button>
                  ) : (
                    <Button type="button" size="sm" onClick={() => setTab('plans')} className="gap-1.5">
                      <Repeat size={13} />
                      {tr('Buat Template Rutin Dulu', 'Create Recurring Templates First')}
                    </Button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <Card>
              <CardContent className="overflow-x-auto p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-4">{tr('Pengeluaran', 'Expense')}</TableHead>
                      <TableHead className="px-4">{tr('Jatuh Tempo', 'Due Date')}</TableHead>
                      <TableHead className="px-4">{tr('Metode', 'Method')}</TableHead>
                      <TableHead className="px-4 text-right">{tr('Rencana', 'Planned')}</TableHead>
                      <TableHead className="px-4 text-right">{tr('Aktual', 'Actual')}</TableHead>
                      <TableHead className="px-4">{tr('Status', 'Status')}</TableHead>
                      <TableHead className="px-4 text-right">{tr('Aksi', 'Actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEntries.map((row) => {
                      const isOverdue = row.status === 'planned' && String(row.due_date || '') < todayISO;
                      return (
                        <TableRow key={row.id}>
                          <TableCell className="px-4 py-3">
                            <div className="font-semibold text-foreground">{row.title}</div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                              <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-medium">
                                {categoryLabel(row.category)}
                              </Badge>
                              {row.vendor && <span>· {row.vendor}</span>}
                              {row.plan_id && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] text-blue-600 dark:text-blue-400">
                                  <Repeat size={10} /> {tr('Rutin', 'Recurring')}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3">
                            <div className={`font-medium ${isOverdue ? 'font-bold text-rose-600 dark:text-rose-400' : 'text-foreground/85'}`}>
                              {row.due_date}
                            </div>
                            {isOverdue && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                                <AlertTriangle size={10} /> {tr('Terlambat', 'Overdue')}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                            {methodLabel(row.payment_method)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3 text-right font-semibold text-foreground">
                            {formatRupiah(row.planned_amount)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3 text-right">
                            {row.actual_amount != null ? (
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                {formatRupiah(row.actual_amount)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3">
                            <Badge
                              variant={
                                row.status === 'paid'
                                  ? 'success'
                                  : row.status === 'skipped'
                                    ? 'secondary'
                                    : isOverdue
                                      ? 'destructive'
                                      : 'warning'
                              }
                              className="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                            >
                              {row.status === 'paid'
                                ? tr('Lunas', 'Paid')
                                : row.status === 'skipped'
                                  ? tr('Dilewati', 'Skipped')
                                  : tr('Terjadwal', 'Planned')}
                            </Badge>
                            {row.reference_no && (
                              <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">{row.reference_no}</div>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              {row.status === 'planned' && (
                                <>
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => openPayModal(row)}
                                    className="h-7 gap-1 bg-emerald-600 px-2.5 text-[11px] text-white hover:bg-emerald-700"
                                  >
                                    <CheckCircle2 size={12} />
                                    {tr('Bayar', 'Pay')}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    onClick={() => updateEntryStatus(row, 'skipped')}
                                    title={tr('Lewati bulan ini', 'Skip this month')}
                                    className="h-7 w-7"
                                  >
                                    <SkipForward size={13} />
                                  </Button>
                                </>
                              )}
                              {row.status !== 'planned' && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => updateEntryStatus(row, 'planned')}
                                  className="h-7 px-2 text-[10px]"
                                >
                                  {tr('Reset', 'Reopen')}
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={() => openEditEntry(row)}
                                className="h-7 w-7"
                                aria-label="Edit"
                              >
                                <Edit3 size={13} />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={() => deleteEntry(row)}
                                className="h-7 w-7 text-rose-500 hover:bg-rose-500/10 hover:text-rose-600"
                                aria-label="Delete"
                              >
                                <Trash2 size={13} />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        /* Recurring Templates Tab */
        <div className="space-y-4">
          <Card className="rounded-2xl">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-foreground">
                  {tr('Daftar Tagihan & Biaya Rutin Kantor', 'Recurring Office Bills & Subscriptions')}
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  {tr(
                    'Template aktif dapat langsung di-generate ke rencana bulanan setiap awal bulan.',
                    'Active templates can be generated into any monthly plan in one click.'
                  )}
                </p>
              </div>
              <Button type="button" size="sm" onClick={() => openNewPlan()} className="gap-1.5">
                <Plus size={14} />
                {tr('Tambah Template Rutin', 'Add Recurring Template')}
              </Button>
            </CardContent>
          </Card>

          {/* Quick-add presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-semibold text-muted-foreground">
              {tr('Preset cepat:', 'Quick add:')}
            </span>
            {QUICK_PRESETS.map((preset) => (
              <Button
                key={preset.titleEn}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openNewPlan(preset)}
                className="h-7 rounded-full px-2.5 text-[11px] font-medium"
              >
                + {tr(preset.titleId, preset.titleEn)}
              </Button>
            ))}
          </div>

          {plans.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-xs text-muted-foreground">
              {tr(
                'Belum ada template pengeluaran rutin. Gunakan preset di atas atau klik "Tambah Template Rutin".',
                'No recurring templates yet. Use a quick preset above or click "Add Recurring Template".'
              )}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {plans.map((plan) => (
                <Card
                  key={plan.id}
                  className={`rounded-2xl transition ${plan.is_active ? '' : 'bg-muted/30 opacity-70'}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-foreground">{plan.title}</h3>
                        <p className="text-[11px] text-muted-foreground">
                          {categoryLabel(plan.category)} {plan.vendor ? `· ${plan.vendor}` : ''}
                        </p>
                      </div>
                      <Badge
                        variant={plan.is_active ? 'success' : 'secondary'}
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                      >
                        {plan.is_active ? tr('Aktif', 'Active') : tr('Dijeda', 'Paused')}
                      </Badge>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between border-t border-border pt-3">
                      <span className="text-base font-bold text-foreground">
                        {formatRupiah(plan.estimated_amount)}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {frequencyLabel(plan.frequency)} · {tr(`Tgl ${plan.due_day}`, `Day ${plan.due_day}`)}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <span>{methodLabel(plan.payment_method)}</span>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => togglePlanActive(plan)}
                          className="h-7 w-7"
                          title={plan.is_active ? tr('Jeda', 'Pause') : tr('Aktifkan', 'Resume')}
                        >
                          {plan.is_active ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => openEditPlan(plan)}
                          className="h-7 w-7"
                        >
                          <Edit3 size={14} />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => deletePlan(plan)}
                          className="h-7 w-7 text-rose-500 hover:bg-rose-500/10 hover:text-rose-600"
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Plan Modal */}
      <Dialog open={planModalOpen} onOpenChange={(open) => !open && setPlanModalOpen(false)}>
        <DialogContent className="max-w-md p-0">
          <DialogHeader>
            <DialogTitle className="text-sm">
              {editingPlan
                ? tr('Edit Template Rutin', 'Edit Recurring Template')
                : tr('Tambah Template Rutin', 'Add Recurring Template')}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={savePlan} className="flex flex-col">
            <div className="space-y-3 px-6 py-4 text-xs">
              <div className="space-y-1">
                <Label>{tr('Nama Tagihan / Biaya *', 'Title *')}</Label>
                <Input
                  type="text"
                  required
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                  placeholder={tr('Contoh: Internet Biznet Kantor', 'Example: Office Fiber Internet')}
                  className="text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>{tr('Kategori', 'Category')}</Label>
                  <Select value={planCategory} onValueChange={setPlanCategory}>
                    <SelectTrigger className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORY_OPTIONS.map((c) => (
                        <SelectItem key={c.value} value={c.value}>
                          {tr(c.id, c.en)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>{tr('Frekuensi', 'Frequency')}</Label>
                  <Select value={planFrequency} onValueChange={setPlanFrequency}>
                    <SelectTrigger className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FREQUENCY_OPTIONS.map((f) => (
                        <SelectItem key={f.value} value={f.value}>
                          {tr(f.id, f.en)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>{tr('Estimasi Nominal (Rp) *', 'Estimated Amount (Rp) *')}</Label>
                  <Input
                    type="number"
                    required
                    min="1"
                    value={planAmount}
                    onChange={(e) => setPlanAmount(e.target.value)}
                    className="text-xs font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <Label>{tr('Jatuh Tempo (Tgl 1-31) *', 'Due Day (1-31) *')}</Label>
                  <Input
                    type="number"
                    required
                    min="1"
                    max="31"
                    value={planDueDay}
                    onChange={(e) => setPlanDueDay(e.target.value)}
                    className="text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>{tr('Vendor / Penyedia', 'Vendor')}</Label>
                  <Input
                    type="text"
                    value={planVendor}
                    onChange={(e) => setPlanVendor(e.target.value)}
                    placeholder="PLN, Biznet, Gedung..."
                    className="text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>{tr('Metode Bayar', 'Payment Method')}</Label>
                  <Select value={planMethod} onValueChange={setPlanMethod}>
                    <SelectTrigger className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_METHOD_OPTIONS.map((m) => (
                        <SelectItem key={m.value} value={m.value}>
                          {tr(m.id, m.en)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1">
                <Label>{tr('Catatan', 'Notes')}</Label>
                <Input
                  type="text"
                  value={planNotes}
                  onChange={(e) => setPlanNotes(e.target.value)}
                  placeholder={tr('ID pelanggan / no rekening...', 'Customer ID / account number...')}
                  className="text-xs"
                />
              </div>
            </div>
            <DialogFooter className="bg-muted/30">
              <Button type="button" variant="outline" onClick={() => setPlanModalOpen(false)}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan', 'Save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Entry Modal (Add / Edit Monthly Item) */}
      <Dialog open={entryModalOpen} onOpenChange={(open) => !open && setEntryModalOpen(false)}>
        <DialogContent className="max-w-md p-0">
          <DialogHeader>
            <DialogTitle className="text-sm">
              {editingEntry
                ? tr('Edit Pengeluaran Bulanan', 'Edit Monthly Expense')
                : tr(`Tambah Pengeluaran (${month})`, `Add Expense (${month})`)}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={saveEntry} className="flex flex-col">
            <div className="space-y-3 px-6 py-4 text-xs">
              <div className="space-y-1">
                <Label>{tr('Nama Pengeluaran *', 'Title *')}</Label>
                <Input
                  type="text"
                  required
                  value={entryTitle}
                  onChange={(e) => setEntryTitle(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>{tr('Kategori', 'Category')}</Label>
                  <Select value={entryCategory} onValueChange={setEntryCategory}>
                    <SelectTrigger className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORY_OPTIONS.map((c) => (
                        <SelectItem key={c.value} value={c.value}>
                          {tr(c.id, c.en)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>{tr('Jatuh Tempo *', 'Due Date *')}</Label>
                  <DatePicker value={entryDueDate} onChange={setEntryDueDate} required />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>{tr('Nominal Rencana (Rp) *', 'Planned Amount (Rp) *')}</Label>
                  <Input
                    type="number"
                    required
                    min="1"
                    value={entryPlannedAmount}
                    onChange={(e) => setEntryPlannedAmount(e.target.value)}
                    className="text-xs font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <Label>{tr('Nominal Aktual (Rp)', 'Actual Amount (Rp)')}</Label>
                  <Input
                    type="number"
                    min="0"
                    value={entryActualAmount}
                    onChange={(e) => setEntryActualAmount(e.target.value)}
                    placeholder={tr('Opsional', 'Optional')}
                    className="text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>{tr('Vendor', 'Vendor')}</Label>
                  <Input
                    type="text"
                    value={entryVendor}
                    onChange={(e) => setEntryVendor(e.target.value)}
                    className="text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label>{tr('Metode Bayar', 'Payment Method')}</Label>
                  <Select value={entryMethod} onValueChange={setEntryMethod}>
                    <SelectTrigger className="text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_METHOD_OPTIONS.map((m) => (
                        <SelectItem key={m.value} value={m.value}>
                          {tr(m.id, m.en)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1">
                <Label>{tr('Catatan', 'Notes')}</Label>
                <Input
                  type="text"
                  value={entryNotes}
                  onChange={(e) => setEntryNotes(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>
            <DialogFooter className="bg-muted/30">
              <Button type="button" variant="outline" onClick={() => setEntryModalOpen(false)}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan', 'Save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Mark Paid Modal */}
      <Dialog open={Boolean(payEntry)} onOpenChange={(open) => !open && setPayEntry(null)}>
        <DialogContent className="max-w-sm p-0">
          <DialogHeader>
            <DialogTitle className="text-sm">{tr('Konfirmasi Pembayaran', 'Confirm Payment')}</DialogTitle>
            {payEntry && <DialogDescription className="font-semibold text-foreground">{payEntry.title}</DialogDescription>}
          </DialogHeader>
          <form onSubmit={confirmPaid} className="flex flex-col">
            <div className="space-y-3 px-6 py-4 text-xs">
              <div className="space-y-1">
                <Label>{tr('Nominal Dibayar (Rp) *', 'Actual Paid Amount (Rp) *')}</Label>
                <Input
                  type="number"
                  required
                  min="1"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="text-xs font-bold"
                />
              </div>
              <div className="space-y-1">
                <Label>{tr('No. Referensi / Bukti Transfer', 'Reference / Invoice No.')}</Label>
                <Input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="INV-2026-001 / TRF..."
                  className="text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label>{tr('Catatan', 'Notes')}</Label>
                <Input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>
            <DialogFooter className="bg-muted/30">
              <Button type="button" variant="outline" onClick={() => setPayEntry(null)}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                {saving ? tr('Menyimpan...', 'Saving...') : tr('Tandai Lunas', 'Mark as Paid')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
