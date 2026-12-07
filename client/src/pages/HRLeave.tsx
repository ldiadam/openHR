import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Plus, Edit, Trash2, Download, Upload } from 'lucide-react';
import { apiFetch } from '../api';
import { TableSkeleton } from '../components/Skeleton';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { LeaveApprovals } from './LeaveApprovals';
import { getLeaveTypeLabel } from '../utils/leaveTypeLabel';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { DatePicker } from '@/components/ui/date-picker';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable } from '@/components/ui/data-table';
import { confirmAction } from '@/components/ui/confirm-dialog';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';

export const HRLeave: React.FC = () => {
  const { t, tr, lang, formatDate } = useLanguage();
  const { user } = useAuth();
  const isOwnerAdmin = user?.role === 'owner_admin';
  const [activeTab, setActiveTab] = useState<'requests' | 'balances' | 'holidays' | 'types'>('requests');
  const [requests, setRequests] = useState<any[]>([]);
  const [balances, setBalances] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [selectedBalance, setSelectedBalance] = useState<any>(null);
  const [adjustDays, setAdjustDays] = useState('1');
  const [adjustReason, setAdjustReason] = useState('');

  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [editingHolidayId, setEditingHolidayId] = useState<string | null>(null);
  const [holidayYear, setHolidayYear] = useState<string>(String(new Date().getFullYear()));
  const [holidayName, setHolidayName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayType, setHolidayType] = useState('national');
  const [holidayDeduct, setHolidayDeduct] = useState(false);

  // ICS Import modal
  const [showIcsModal, setShowIcsModal] = useState(false);
  const [icsUrl, setIcsUrl] = useState(
    'https://calendar.google.com/calendar/ical/en.indonesian%23holiday%40group.v.calendar.google.com/public/basic.ics'
  );
  const [icsContent, setIcsContent] = useState('');
  const [icsYear, setIcsYear] = useState<string>(String(new Date().getFullYear()));
  const [icsPreview, setIcsPreview] = useState<Array<{ date: string; name: string; type: string; exists?: boolean; selected: boolean }>>([]);
  const [icsLoading, setIcsLoading] = useState(false);

  const [showTypeModal, setShowTypeModal] = useState(false);
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null);
  const [ltCode, setLtCode] = useState('');
  const [ltNameId, setLtNameId] = useState('');
  const [ltNameEn, setLtNameEn] = useState('');
  const [ltDesc, setLtDesc] = useState('');
  const [ltDefaultDays, setLtDefaultDays] = useState('0');
  const [ltSortOrder, setLtSortOrder] = useState('100');
  const [ltIsPaid, setLtIsPaid] = useState(true);
  const [ltReqAttachment, setLtReqAttachment] = useState(false);
  const [ltIsActive, setLtIsActive] = useState(true);
  const [savingType, setSavingType] = useState(false);

  const setMsg = (next: { type: 'success' | 'error' | 'info' | 'warning'; text: string } | null) => {
    if (!next) return;
    if (next.type === 'success') toast.success(next.text);
    else if (next.type === 'error') toast.error(next.text);
    else toast(next.text);
  };

  const refreshRequestsAndBalances = async () => {
    const [reqRes, balRes] = await Promise.all([
      apiFetch('/leave/requests'),
      apiFetch('/reports/leave-balances'),
    ]);
    setRequests(reqRes.requests || []);
    setBalances(balRes.balances || []);
  };

  const refreshBalances = async () => {
    const balRes = await apiFetch('/reports/leave-balances');
    setBalances(balRes.balances || []);
  };

  const refreshHolidays = async (targetYear = holidayYear) => {
    const holRes = await apiFetch(`/leave/holidays?year=${encodeURIComponent(targetYear)}`);
    setHolidays(holRes.holidays || []);
  };

  const refreshLeaveTypes = async () => {
    const ltRes = await apiFetch('/leave/types?includeInactive=1');
    setLeaveTypes(ltRes.leaveTypes || []);
  };

  const loadData = async (targetYear = holidayYear) => {
    setLoading(true);
    try {
      const [reqRes, holRes, balRes, ltRes] = await Promise.all([
        apiFetch('/leave/requests'),
        apiFetch(`/leave/holidays?year=${encodeURIComponent(targetYear)}`),
        apiFetch('/reports/leave-balances'),
        apiFetch('/leave/types?includeInactive=1'),
      ]);
      setRequests(reqRes.requests || []);
      setHolidays(holRes.holidays || []);
      setBalances(balRes.balances || []);
      setLeaveTypes(ltRes.leaveTypes || []);
    } catch (err: any) {
      console.warn('Leave err:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleReview = async (id: string, status: 'approved' | 'rejected') => {
    const note = prompt(
      tr(
        `Catatan ${status === 'approved' ? 'persetujuan' : 'penolakan'} (opsional):`,
        `${status === 'approved' ? 'Approval' : 'Rejection'} note (optional):`
      )
    );
    try {
      const res = await apiFetch(`/leave/requests/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ status, note }),
      });
      setMsg({ type: 'success', text: res.message });
      refreshRequestsAndBalances();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleDeleteRequest = async (id: string) => {
    const confirmed = await confirmAction({
      title: tr('Hapus Pengajuan Cuti', 'Delete Leave Request'),
      description: tr(
        'Hapus pengajuan cuti ini? Saldo cuti akan dipulihkan jika sebelumnya disetujui.',
        'Delete this leave request? Leave balance will be restored if it was approved.'
      ),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!confirmed) return;
    try {
      const res = await apiFetch(`/leave/requests/${id}`, { method: 'DELETE' });
      setMsg({ type: 'success', text: res.message });
      refreshRequestsAndBalances();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };
  void handleReview;
  void handleDeleteRequest;

  const handleAdjustBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBalance) return;
    try {
      const res = await apiFetch('/leave/adjust-balance', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: selectedBalance.employee_id || selectedBalance.nik,
          leave_type_id: selectedBalance.leave_type_id || 'lt-annual',
          adjustment_days: parseFloat(adjustDays),
          reason: adjustReason,
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowAdjustModal(false);
      setAdjustReason('');
      refreshBalances();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const openCreateHolidayModal = () => {
    setEditingHolidayId(null);
    setHolidayName('');
    setHolidayDate('');
    setHolidayType('national');
    setHolidayDeduct(false);
    setShowHolidayModal(true);
  };

  const openEditHolidayModal = (h: any) => {
    setEditingHolidayId(h.id);
    setHolidayName(h.name || '');
    setHolidayDate(String(h.date || '').slice(0, 10));
    setHolidayType(h.type || 'national');
    setHolidayDeduct(h.is_cuti_bersama_deducts_leave === 1);
    setShowHolidayModal(true);
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const endpoint = editingHolidayId ? `/leave/holidays/${editingHolidayId}` : '/leave/holidays';
      const method = editingHolidayId ? 'PUT' : 'POST';
      const res = await apiFetch(endpoint, {
        method,
        body: JSON.stringify({
          name: holidayName,
          date: holidayDate,
          type: holidayType,
          is_cuti_bersama_deducts_leave: holidayDeduct,
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowHolidayModal(false);
      setEditingHolidayId(null);
      setHolidayName('');
      setHolidayDate('');
      refreshHolidays();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleDeleteHoliday = async (id: string, name: string) => {
    const confirmed = await confirmAction({
      title: tr('Hapus Hari Libur', 'Delete Holiday'),
      description: tr(`Hapus hari libur "${name}"?`, `Delete holiday "${name}"?`),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!confirmed) return;
    try {
      const res = await apiFetch(`/leave/holidays/${id}`, { method: 'DELETE' });
      setMsg({ type: 'success', text: res.message });
      setHolidays((prev) => prev.filter((h) => h.id !== id));
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handlePreviewIcs = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIcsLoading(true);
    setMsg(null);
    try {
      const res = await apiFetch<any>('/leave/holidays/import-ics', {
        method: 'POST',
        body: JSON.stringify({
          url: icsContent ? undefined : icsUrl.trim(),
          ics_content: icsContent || undefined,
          year: icsYear === 'all' ? undefined : Number(icsYear),
          preview: true,
        }),
      });
      setIcsPreview(
        (res.events || []).map((ev: any) => ({
          ...ev,
          selected: !ev.exists,
        }))
      );
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setIcsLoading(false);
    }
  };

  const handleImportIcs = async () => {
    const selectedItems = icsPreview.filter((ev) => ev.selected);
    if (selectedItems.length === 0) return;
    setIcsLoading(true);
    try {
      const res = await apiFetch<any>('/leave/holidays/import-ics', {
        method: 'POST',
        body: JSON.stringify({
          ics_content: 'BEGIN:VCALENDAR\nEND:VCALENDAR',
          items: selectedItems.map(({ date, name, type }) => ({ date, name, type })),
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowIcsModal(false);
      setIcsPreview([]);
      setIcsContent('');
      refreshHolidays();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setIcsLoading(false);
    }
  };

  const handleIcsFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setIcsContent(text);
    e.target.value = '';
  };

  const openCreateTypeModal = () => {
    setEditingTypeId(null);
    setLtCode('');
    setLtNameId('');
    setLtNameEn('');
    setLtDesc('');
    setLtDefaultDays('0');
    setLtSortOrder('100');
    setLtIsPaid(true);
    setLtReqAttachment(false);
    setLtIsActive(true);
    setShowTypeModal(true);
  };

  const openEditTypeModal = (lt: any) => {
    setEditingTypeId(lt.id);
    setLtCode(lt.code || '');
    setLtNameId(lt.name_id || lt.name || '');
    setLtNameEn(lt.name_en || lt.name || '');
    setLtDesc(lt.description || '');
    setLtDefaultDays(String(lt.default_days ?? 0));
    setLtSortOrder(String(lt.sort_order ?? 100));
    setLtIsPaid(Boolean(lt.is_paid));
    setLtReqAttachment(Boolean(lt.requires_attachment));
    setLtIsActive(lt.is_active === undefined || lt.is_active === null ? true : Boolean(lt.is_active));
    setShowTypeModal(true);
  };

  const handleSaveLeaveType = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingType(true);
    try {
      const payload = {
        code: ltCode,
        name_id: ltNameId,
        name_en: ltNameEn,
        description: ltDesc,
        default_days: Number(ltDefaultDays) || 0,
        sort_order: Number(ltSortOrder) || 100,
        is_paid: ltIsPaid,
        requires_attachment: ltReqAttachment,
        is_active: ltIsActive,
      };
      const res = editingTypeId
        ? await apiFetch(`/leave/types/${editingTypeId}`, { method: 'PUT', body: JSON.stringify(payload) })
        : await apiFetch('/leave/types', { method: 'POST', body: JSON.stringify(payload) });
      setMsg({ type: 'success', text: res.message });
      setShowTypeModal(false);
      refreshLeaveTypes();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSavingType(false);
    }
  };

  const handleToggleTypeActive = async (lt: any) => {
    const nextActive = !(lt.is_active === undefined || lt.is_active === null ? true : Boolean(lt.is_active));
    try {
      const res = await apiFetch(`/leave/types/${lt.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: nextActive }),
      });
      setMsg({ type: 'success', text: res.message });
      refreshLeaveTypes();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleDeleteLeaveType = async (lt: any) => {
    const confirmed = await confirmAction({
      title: tr('Hapus Jenis Cuti', 'Delete Leave Type'),
      description: tr(
        `Hapus jenis cuti "${getLeaveTypeLabel(lt, lang)}"?`,
        `Delete leave type "${getLeaveTypeLabel(lt, lang)}"?`
      ),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!confirmed) return;
    try {
      const res = await apiFetch(`/leave/types/${lt.id}`, { method: 'DELETE' });
      setMsg({ type: 'success', text: res.message });
      setLeaveTypes((prev) => prev.filter((item) => item.id !== lt.id));
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-foreground tracking-tight">{t.leave.title}</h1>
          <p className="text-xs text-muted-foreground">
            {t.leave.subtitle}
          </p>
        </div>

        {activeTab === 'holidays' && (
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={holidayYear}
              onValueChange={(val) => {
                setHolidayYear(val);
                setIcsYear(val);
                refreshHolidays(val);
              }}
            >
              <SelectTrigger className="w-24 h-9 text-xs font-bold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[2025, 2026, 2027, 2028].map((yr) => (
                  <SelectItem key={yr} value={String(yr)}>
                    {yr}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isOwnerAdmin && (
              <Button
                type="button"
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={() => {
                  setIcsYear(holidayYear);
                  setIcsPreview([]);
                  setShowIcsModal(true);
                }}
              >
                <Download size={15} />
                <span>{tr('Impor ICS', 'Import ICS')}</span>
              </Button>
            )}
            <Button size="sm" onClick={openCreateHolidayModal}>
              <Plus size={16} />
              <span>{tr('Tambah Hari Libur', 'Add Holiday')}</span>
            </Button>
          </div>
        )}

        {activeTab === 'types' && isOwnerAdmin && (
          <Button size="sm" onClick={openCreateTypeModal}>
            <Plus size={16} />
            <span>{tr('Tambah Jenis Cuti', 'Add Leave Type')}</span>
          </Button>
        )}
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
        <TabsList>
          <TabsTrigger value="requests" className="gap-1.5">
            <span>{t.dashboard.leaveRequests}</span>
            {requests.filter((r) => r.status === 'pending').length > 0 && (
              <Badge variant="default" className="px-1.5 py-0 text-[10px]">
                {requests.filter((r) => r.status === 'pending').length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="balances">{t.leave.annualLeaveBalance}</TabsTrigger>
          <TabsTrigger value="holidays">{t.leave.holidaysCalendar}</TabsTrigger>
          <TabsTrigger value="types" className="gap-1.5">
            <span>{tr('Jenis Cuti', 'Leave Types')}</span>
            <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
              {leaveTypes.length}
            </Badge>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* TAB 1: REQUESTS (Unified 3-Stage + Quick Review + Delete) */}
      {activeTab === 'requests' && <LeaveApprovals embedded />}

      {/* TAB 2: BALANCES */}
      {activeTab === 'balances' && (
        <Card>
          <CardContent className="p-4 sm:p-5">
            {loading ? (
              <table className="w-full">
                <TableSkeleton rows={6} columns={7} />
              </table>
            ) : (
              <DataTable
                data={balances}
                getRowKey={(b, i) => `${b.employee_id || b.nik}-${b.leave_type_id || i}`}
                searchPlaceholder={tr('Cari karyawan, NIK, atau departemen...', 'Search employee, NIK, or department...')}
                searchText={(b) => `${b.full_name || ''} ${b.nik || ''} ${b.department_name || ''} ${getLeaveTypeLabel(b, lang)}`}
                emptyMessage={tr('Belum ada data saldo cuti.', 'No leave balance data yet.')}
                columns={[
                  {
                    id: 'employee',
                    header: tr('Karyawan', 'Employee'),
                    sortValue: (b) => b.full_name || '',
                    cell: (b) => (
                      <span className="font-semibold text-foreground">
                        {b.full_name} <span className="text-muted-foreground font-mono text-[11px]">({b.nik})</span>
                      </span>
                    ),
                  },
                  {
                    id: 'department',
                    header: tr('Departemen', 'Department'),
                    sortValue: (b) => b.department_name || '',
                    cell: (b) => b.department_name || '-',
                  },
                  {
                    id: 'leaveType',
                    header: tr('Jenis Cuti', 'Leave Type'),
                    sortValue: (b) => getLeaveTypeLabel(b, lang),
                    cell: (b) => getLeaveTypeLabel(b, lang),
                  },
                  {
                    id: 'entitled',
                    header: tr('Hak Cuti', 'Leave Entitlement'),
                    sortValue: (b) => Number(b.total_entitled || 0),
                    cell: (b) => `${b.total_entitled} ${tr('Hari', 'Days')}`,
                  },
                  {
                    id: 'used',
                    header: tr('Terpakai', 'Used'),
                    sortValue: (b) => Number(b.used_days || 0),
                    cell: (b) => <span className="font-medium text-rose-600 dark:text-rose-400">{b.used_days} {tr('Hari', 'Days')}</span>,
                  },
                  {
                    id: 'remaining',
                    header: tr('Sisa Cuti', 'Remaining'),
                    sortValue: (b) => Number(b.remaining_days || 0),
                    cell: (b) => (
                      <Badge variant="success" className="text-xs font-bold">
                        {b.remaining_days} {tr('Hari', 'Days')}
                      </Badge>
                    ),
                  },
                  {
                    id: 'actions',
                    header: tr('Aksi', 'Actions'),
                    headerClassName: 'text-right',
                    className: 'text-right',
                    cell: (b) => (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-blue-600 hover:text-blue-700 dark:text-blue-400"
                        onClick={() => {
                          setSelectedBalance(b);
                          setShowAdjustModal(true);
                        }}
                      >
                        <Edit size={13} />
                        <span>{tr('Sesuaikan', 'Adjust')}</span>
                      </Button>
                    ),
                  },
                ]}
              />
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 3: HOLIDAYS */}
      {activeTab === 'holidays' && (
        <Card>
          <CardContent className="p-4 sm:p-5">
            {loading ? (
              <table className="w-full">
                <TableSkeleton rows={6} columns={isOwnerAdmin ? 5 : 4} />
              </table>
            ) : (
              <DataTable
                data={holidays}
                getRowKey={(h) => h.id}
                searchPlaceholder={tr('Cari nama hari libur...', 'Search holiday name...')}
                searchText={(h) => `${h.name || ''} ${h.date || ''}`}
                emptyMessage={tr('Belum ada hari libur pada tahun ini.', 'No holidays for this year yet.')}
                columns={[
                  {
                    id: 'date',
                    header: tr('Tanggal', 'Date'),
                    sortValue: (h) => h.date || '',
                    cell: (h) => <span className="font-semibold text-foreground">{formatDate(h.date)}</span>,
                  },
                  {
                    id: 'name',
                    header: tr('Nama Hari Libur', 'Holiday Name'),
                    sortValue: (h) => h.name || '',
                    cell: (h) => <span className="font-medium text-foreground">{h.name}</span>,
                  },
                  {
                    id: 'category',
                    header: tr('Kategori', 'Category'),
                    cell: (h) => (
                      <Badge variant={h.type === 'cuti_bersama' ? 'warning' : 'info'}>
                        {h.type === 'cuti_bersama' ? tr('Cuti Bersama', 'Collective Leave') : tr('Libur Nasional', 'National Holiday')}
                      </Badge>
                    ),
                  },
                  {
                    id: 'deducts',
                    header: tr('Potong Cuti Tahunan?', 'Deduct Annual Leave?'),
                    cell: (h) =>
                      h.is_cuti_bersama_deducts_leave === 1 ? (
                        <span className="text-rose-600 dark:text-rose-400 font-semibold">{tr('Ya (Memotong Saldo Cuti)', 'Yes (Deducts Leave Balance)')}</span>
                      ) : (
                        <span className="text-muted-foreground">{tr('Tidak', 'No')}</span>
                      ),
                  },
                  ...(isOwnerAdmin
                    ? [
                        {
                          id: 'actions',
                          header: tr('Aksi', 'Action'),
                          headerClassName: 'text-right',
                          className: 'text-right',
                          cell: (h: any) => (
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                                onClick={() => openEditHolidayModal(h)}
                                title={tr('Edit', 'Edit')}
                              >
                                <Edit size={14} />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                                onClick={() => handleDeleteHoliday(h.id, h.name)}
                                title={tr('Hapus', 'Delete')}
                              >
                                <Trash2 size={14} />
                              </Button>
                            </div>
                          ),
                        },
                      ]
                    : []),
                ]}
              />
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 4: LEAVE TYPES CRUD */}
      {activeTab === 'types' && (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr('Kode', 'Code')}</TableHead>
                <TableHead>{tr('Nama (ID / EN)', 'Name (ID / EN)')}</TableHead>
                <TableHead>{tr('Jatah Default', 'Default Days')}</TableHead>
                <TableHead>{tr('Gaji', 'Pay')}</TableHead>
                <TableHead>{tr('Lampiran', 'Attachment')}</TableHead>
                <TableHead>{tr('Status', 'Status')}</TableHead>
                {isOwnerAdmin && <TableHead className="text-right">{tr('Aksi', 'Actions')}</TableHead>}
              </TableRow>
            </TableHeader>
            {loading ? (
              <TableSkeleton rows={8} columns={isOwnerAdmin ? 7 : 6} />
            ) : (
              <TableBody>
                {leaveTypes.map((lt) => {
                  const active = lt.is_active === undefined || lt.is_active === null ? true : Boolean(lt.is_active);
                  return (
                    <TableRow key={lt.id} className={!active ? 'opacity-55 bg-muted/30' : ''}>
                      <TableCell className="font-mono text-[11px] font-bold text-foreground">{lt.code}</TableCell>
                      <TableCell>
                        <div className="font-bold text-foreground">{getLeaveTypeLabel(lt, lang)}</div>
                        <div className="text-[11px] text-muted-foreground">
                          ID: {lt.name_id || lt.name} · EN: {lt.name_en || lt.name}
                        </div>
                        {lt.description && (
                          <div className="mt-0.5 text-[10px] text-muted-foreground">{lt.description}</div>
                        )}
                      </TableCell>
                      <TableCell className="font-semibold text-foreground">
                        {lt.default_days} {tr('Hari', 'Days')}
                      </TableCell>
                      <TableCell>
                        <Badge variant={lt.is_paid ? 'success' : 'secondary'} className="text-[10px]">
                          {lt.is_paid ? tr('Dibayar', 'Paid') : tr('Tanpa Gaji', 'Unpaid')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={lt.requires_attachment ? 'warning' : 'secondary'} className="text-[10px]">
                          {lt.requires_attachment ? tr('Wajib', 'Required') : tr('Opsional', 'Optional')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {isOwnerAdmin ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleToggleTypeActive(lt)}
                            className="h-auto p-0 hover:bg-transparent"
                          >
                            <Badge variant={active ? 'info' : 'secondary'} className="text-[10px] cursor-pointer">
                              {active ? tr('Aktif', 'Active') : tr('Nonaktif', 'Inactive')}
                            </Badge>
                          </Button>
                        ) : (
                          <Badge variant={active ? 'info' : 'secondary'} className="text-[10px]">
                            {active ? tr('Aktif', 'Active') : tr('Nonaktif', 'Inactive')}
                          </Badge>
                        )}
                      </TableCell>
                      {isOwnerAdmin && (
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditTypeModal(lt)}
                              className="h-7 px-2 text-blue-600 hover:text-blue-700 dark:text-blue-400 text-xs"
                            >
                              <Edit size={13} />
                              <span>{tr('Ubah', 'Edit')}</span>
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteLeaveType(lt)}
                              className="h-7 px-2 text-rose-600 hover:text-rose-700 dark:text-rose-400 text-xs"
                            >
                              <Trash2 size={13} />
                              <span>{tr('Hapus', 'Delete')}</span>
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
                {!leaveTypes.length && (
                  <TableRow>
                    <TableCell colSpan={isOwnerAdmin ? 7 : 6} className="py-10 text-center text-xs text-muted-foreground">
                      {tr('Belum ada data jenis cuti.', 'No leave types configured yet.')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            )}
          </Table>
        </Card>
      )}

      {/* ADD / EDIT LEAVE TYPE MODAL */}
      <Dialog open={showTypeModal} onOpenChange={setShowTypeModal}>
        <DialogContent className="max-w-md p-0">
          <DialogHeader>
            <DialogTitle>
              {editingTypeId ? tr('Ubah Jenis Cuti', 'Edit Leave Type') : tr('Tambah Jenis Cuti', 'Add Leave Type')}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveLeaveType} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-6 py-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="block mb-1">{tr('Kode Unik *', 'Unique Code *')}</Label>
                  <Input
                    type="text"
                    required
                    value={ltCode}
                    onChange={(e) => setLtCode(e.target.value)}
                    placeholder="e.g. paternity"
                    className="font-mono"
                  />
                </div>
                <div>
                  <Label className="block mb-1">{tr('Urutan Tampil', 'Sort Order')}</Label>
                  <Input
                    type="number"
                    value={ltSortOrder}
                    onChange={(e) => setLtSortOrder(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Label className="block mb-1">{tr('Nama (Bahasa Indonesia) *', 'Name (Indonesian) *')}</Label>
                <Input
                  type="text"
                  required
                  value={ltNameId}
                  onChange={(e) => setLtNameId(e.target.value)}
                  placeholder="Cuti Istri Melahirkan"
                />
              </div>

              <div>
                <Label className="block mb-1">{tr('Nama (Bahasa Inggris) *', 'Name (English) *')}</Label>
                <Input
                  type="text"
                  required
                  value={ltNameEn}
                  onChange={(e) => setLtNameEn(e.target.value)}
                  placeholder="Paternity Leave"
                />
              </div>

              <div>
                <Label className="block mb-1">{tr('Jatah Default (Hari/Tahun)', 'Default Days / Year')}</Label>
                <Input
                  type="number"
                  min="0"
                  required
                  value={ltDefaultDays}
                  onChange={(e) => setLtDefaultDays(e.target.value)}
                  className="font-bold"
                />
              </div>

              <div>
                <Label className="block mb-1">{tr('Keterangan / Kebijakan', 'Description / Policy')}</Label>
                <Textarea
                  rows={2}
                  value={ltDesc}
                  onChange={(e) => setLtDesc(e.target.value)}
                  placeholder={tr('Catatan syarat atau durasi...', 'Eligibility or duration notes...')}
                />
              </div>

              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="lt-is-paid" className="font-medium text-foreground cursor-pointer">
                    {tr('Cuti dibayar (Paid leave)', 'Paid leave')}
                  </Label>
                  <Switch id="lt-is-paid" checked={ltIsPaid} onCheckedChange={setLtIsPaid} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="lt-req-attachment" className="font-medium text-foreground cursor-pointer">
                    {tr('Wajib lampiran dokumen pendukung', 'Requires supporting attachment')}
                  </Label>
                  <Switch id="lt-req-attachment" checked={ltReqAttachment} onCheckedChange={setLtReqAttachment} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="lt-is-active" className="font-medium text-foreground cursor-pointer">
                    {tr('Aktif (tampil di formulir pengajuan)', 'Active (visible in request forms)')}
                  </Label>
                  <Switch id="lt-is-active" checked={ltIsActive} onCheckedChange={setLtIsActive} />
                </div>
              </div>
            </div>

            <DialogFooter className="bg-muted/30">
              <Button type="button" variant="outline" onClick={() => setShowTypeModal(false)}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit" disabled={savingType}>
                {savingType ? tr('Menyimpan...', 'Saving...') : tr('Simpan', 'Save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ADJUST BALANCE MODAL */}
      <Dialog open={showAdjustModal} onOpenChange={setShowAdjustModal}>
        <DialogContent className="max-w-sm p-0">
          <DialogHeader>
            <DialogTitle>{tr('Penyesuaian Saldo Cuti (HR Adjustment)', 'Leave Balance Adjustment (HR Adjustment)')}</DialogTitle>
            <DialogDescription>
              {tr('Karyawan', 'Employee')}: <strong className="text-foreground">{selectedBalance?.full_name}</strong>
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdjustBalance}>
            <div className="px-6 py-4 space-y-3 text-xs">
              <div>
                <Label className="block mb-1">
                  {tr('Jumlah Hari Penyesuaian (+ untuk tambah, - untuk kurangi)', 'Adjustment Days (+ to add, - to subtract)')}
                </Label>
                <Input
                  type="number"
                  step="0.5"
                  required
                  value={adjustDays}
                  onChange={(e) => setAdjustDays(e.target.value)}
                  className="font-bold"
                />
              </div>

              <div>
                <Label className="block mb-1">{tr('Alasan Penyesuaian *', 'Adjustment Reason *')}</Label>
                <Textarea
                  required
                  rows={3}
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder={tr('Kompensasi lembur akhir pekan / penyesuaian carry-over...', 'Weekend overtime compensation / carry-over adjustment...')}
                />
              </div>
            </div>

            <DialogFooter className="bg-muted/30">
              <Button type="button" variant="outline" onClick={() => setShowAdjustModal(false)}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit">
                {tr('Simpan Penyesuaian', 'Save Adjustment')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ADD HOLIDAY MODAL */}
      <Dialog open={showHolidayModal} onOpenChange={setShowHolidayModal}>
        <DialogContent className="max-w-sm p-0">
          <DialogHeader>
            <DialogTitle>
              {editingHolidayId
                ? tr('Edit Hari Libur', 'Edit Holiday')
                : tr('Tambah Hari Libur Perusahaan / Nasional', 'Add Company / National Holiday')}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddHoliday}>
            <div className="px-6 py-4 space-y-3 text-xs">
              <div>
                <Label className="block mb-1">{tr('Nama Hari Libur *', 'Holiday Name *')}</Label>
                <Input
                  type="text"
                  required
                  value={holidayName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setHolidayName(val);
                    if (/\bjoin(?:t)?\b|cuti\s*bersama|collective\s*leave/i.test(val)) {
                      setHolidayType('cuti_bersama');
                      setHolidayDeduct(true);
                    }
                  }}
                  placeholder={tr('HUT Perusahaan...', 'Company anniversary...')}
                />
              </div>

              <div>
                <Label className="block mb-1">{tr('Tanggal *', 'Date *')}</Label>
                <DatePicker
                  required
                  value={holidayDate}
                  onChange={setHolidayDate}
                />
              </div>

              <div>
                <Label className="block mb-1">{tr('Jenis Hari Libur', 'Holiday Type')}</Label>
                <Select value={holidayType} onValueChange={setHolidayType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="national">{tr('Libur Nasional Resmi', 'Official National Holiday')}</SelectItem>
                    <SelectItem value="cuti_bersama">{tr('Cuti Bersama Pemerintah', 'Government Collective Leave')}</SelectItem>
                    <SelectItem value="company">{tr('Libur Khusus Perusahaan', 'Company-Specific Holiday')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <Label htmlFor="hDeduct" className="text-foreground font-medium cursor-pointer">
                  {tr('Memotong saldo cuti tahunan karyawan', "Deducts from the employee's annual leave balance")}
                </Label>
                <Switch
                  id="hDeduct"
                  checked={holidayDeduct}
                  onCheckedChange={setHolidayDeduct}
                />
              </div>
            </div>

            <DialogFooter className="bg-muted/30">
              <Button type="button" variant="outline" onClick={() => setShowHolidayModal(false)}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit">
                {editingHolidayId ? tr('Simpan Perubahan', 'Save Changes') : tr('Tambah Libur', 'Add Holiday')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ICS IMPORT MODAL */}
      <Dialog open={showIcsModal} onOpenChange={setShowIcsModal}>
        <DialogContent className="max-w-lg p-0">
          <DialogHeader>
            <DialogTitle>
              {tr('Impor Hari Libur dari ICS', 'Import Holidays from ICS')}
            </DialogTitle>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-4 text-xs">
            <form onSubmit={handlePreviewIcs} className="space-y-3">
              <div>
                <Label className="block mb-1">
                  {tr('URL Kalender ICS (Google Calendar / iCal)', 'ICS Calendar URL (Google Calendar / iCal)')}
                </Label>
                <Input
                  type="text"
                  value={icsUrl}
                  onChange={(e) => {
                    setIcsUrl(e.target.value);
                    setIcsContent('');
                  }}
                  placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
                  className="font-mono text-[11px]"
                />
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => {
                      setIcsUrl('https://calendar.google.com/calendar/ical/en.indonesian%23holiday%40group.v.calendar.google.com/public/basic.ics');
                      setIcsContent('');
                    }}
                    className="h-auto p-0 text-[11px] font-semibold"
                  >
                    {tr('Indonesian Public Holidays & Joint Leave', 'Indonesian Public Holidays & Joint Leave')}
                  </Button>
                  <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer">
                    <Upload size={12} />
                    <span>{tr('Atau unggah file .ics', 'Or upload .ics file')}</span>
                    <input type="file" accept=".ics,text/calendar" onChange={handleIcsFile} className="hidden" />
                  </label>
                  {icsContent && (
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {tr('File .ics dimuat', '.ics file loaded')}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-end gap-2">
                <div className="w-36">
                  <Label className="block mb-1">
                    {tr('Filter Tahun', 'Filter Year')}
                  </Label>
                  <Select value={icsYear} onValueChange={setIcsYear}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2025">2025</SelectItem>
                      <SelectItem value="2026">2026</SelectItem>
                      <SelectItem value="2027">2027</SelectItem>
                      <SelectItem value="2028">2028</SelectItem>
                      <SelectItem value="all">{tr('Semua Tahun', 'All Years')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  type="submit"
                  disabled={icsLoading || (!icsUrl.trim() && !icsContent)}
                  className="flex-1"
                >
                  {icsLoading ? tr('Mengambil...', 'Fetching...') : tr('Ambil & Pratinjau', 'Fetch & Preview')}
                </Button>
              </div>
            </form>

            {icsPreview.length > 0 && (
              <div className="space-y-2 border-t border-border pt-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground">
                    {tr(`Ditemukan ${icsPreview.length} hari libur`, `Found ${icsPreview.length} holidays`)}
                  </span>
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() =>
                      setIcsPreview((prev) =>
                        prev.map((ev) => ({ ...ev, selected: !ev.exists && !prev.every((p) => p.exists || p.selected) }))
                      )
                    }
                    className="h-auto p-0 text-[11px] font-semibold"
                  >
                    {tr('Pilih semua baru', 'Toggle all new')}
                  </Button>
                </div>
                <div className="max-h-56 overflow-y-auto divide-y divide-border rounded-xl border border-border">
                  {icsPreview.map((ev, idx) => (
                    <div
                      key={`${ev.date}-${idx}`}
                      className={`flex items-center gap-2.5 px-3 py-2 ${
                        ev.exists ? 'bg-muted/40 opacity-60' : 'hover:bg-muted/30'
                      }`}
                    >
                      <Switch
                        checked={ev.selected}
                        disabled={ev.exists}
                        onCheckedChange={(checked) =>
                          setIcsPreview((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, selected: checked } : item))
                          )
                        }
                      />
                      <span className="font-mono text-[11px] font-bold text-muted-foreground w-24 shrink-0">
                        {ev.date}
                      </span>
                      <span className="flex-1 font-medium text-foreground truncate">{ev.name}</span>
                      {ev.exists && (
                        <Badge variant="secondary" className="text-[10px]">
                          {tr('Sudah ada', 'Exists')}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="bg-muted/30">
            <Button type="button" variant="outline" onClick={() => setShowIcsModal(false)}>
              {tr('Tutup', 'Close')}
            </Button>
            {icsPreview.some((ev) => ev.selected) && (
              <Button
                type="button"
                disabled={icsLoading}
                onClick={handleImportIcs}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {tr(
                  `Impor ${icsPreview.filter((ev) => ev.selected).length} Hari Libur`,
                  `Import ${icsPreview.filter((ev) => ev.selected).length} Holidays`
                )}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
