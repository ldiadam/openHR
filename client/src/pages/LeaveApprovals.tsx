import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { SignaturePad } from '../components/SignaturePad';
import { generateLeaveFormPdf } from '../utils/leaveFormPdf';
import { TableSkeleton } from '../components/Skeleton';
import { Button } from '@/components/ui/button';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable } from '@/components/ui/data-table';
import { confirmAction } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

/**
 * Approval inbox for the multi-stage leave application.
 *
 * Only the stage that is currently pending is editable; every earlier stage is
 * shown read-only with who acted and when. Which controls appear is decided by
 * `rights` from the server, so the UI cannot offer an action the API refuses.
 */

const getStatusBadgeVariant = (status: string): BadgeProps['variant'] => {
  switch (status) {
    case 'approved':
      return 'success';
    case 'rejected':
      return 'destructive';
    case 'pending_administrator':
      return 'warning';
    case 'pending_dept_head':
      return 'info';
    case 'pending_management':
      return 'info';
    default:
      return 'secondary';
  }
};

const STATUS_LABELS: Record<string, { id: string; en: string }> = {
  pending: { id: 'Menunggu', en: 'Pending' },
  submitted: { id: 'Dikirim', en: 'Submitted' },
  pending_administrator: { id: 'Pemeriksaan Administratif', en: 'Administrative Check' },
  pending_dept_head: { id: 'Menunggu Department Head', en: 'Awaiting Department Head' },
  pending_management: { id: 'Menunggu Management', en: 'Awaiting Management' },
  approved: { id: 'Disetujui', en: 'Approved' },
  rejected: { id: 'Ditolak', en: 'Rejected' },
  cancelled: { id: 'Dibatalkan', en: 'Cancelled' },
};

const FILTERS = [
  { key: 'open', id: 'Perlu tindakan', en: 'Needs action' },
  { key: 'all', id: 'Semua', en: 'All' },
  { key: 'approved', id: 'Disetujui', en: 'Approved' },
  { key: 'rejected', id: 'Ditolak', en: 'Rejected' },
];

const formatDDMMYY = (value?: string | null) => {
  if (!value) return '—';
  const date = new Date(value.length <= 10 ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getUTCDate())} ${pad(date.getUTCMonth() + 1)} ${String(date.getUTCFullYear()).slice(-2)}`;
};

const parseList = (raw: unknown): string[] => {
  if (typeof raw !== 'string' || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};

export const LeaveApprovals: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { isOwnerAdmin } = useAuth();
  const { tr, lang } = useLanguage();

  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('open');
  const [search] = useState('');
  const setMsg = (next: { type: 'success' | 'error' | 'info' | 'warning'; text: string } | null) => {
    if (!next) return;
    if (next.type === 'success') toast.success(next.text);
    else if (next.type === 'error') toast.error(next.text);
    else toast(next.text);
  };

  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Stage inputs
  const [adminFlags, setAdminFlags] = useState<string[]>([]);
  const [adminOther, setAdminOther] = useState('');
  const [headIssues, setHeadIssues] = useState<string[]>([]);
  const [headDecision, setHeadDecision] = useState('APPROVED');
  const [managementDecision, setManagementDecision] = useState('APPROVED');
  const [managementSignature, setManagementSignature] = useState<string | null>(null);
  const [note, setNote] = useState('');

  // Override
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideStatus, setOverrideStatus] = useState('cancelled');
  const [overrideReason, setOverrideReason] = useState('');

  const [conflicts, setConflicts] = useState<any[]>([]);
  const [flagsConfig, setFlagsConfig] = useState<{ admin: string[]; head: string[] }>({ admin: [], head: [] });

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await apiFetch('/leave/applications');
      setApplications(res.applications || []);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    (async () => {
      try {
        const config = await apiFetch('/leave/form/config');
        setFlagsConfig({
          admin: config.adminClashFlags || [],
          head: config.deptHeadFlags || [],
        });
      } catch {
        // Flags still render from the record itself.
      }
    })();
  }, [load]);

  const filtered = useMemo(() => {
    const openStatuses = ['pending', 'submitted', 'pending_administrator', 'pending_dept_head', 'pending_management'];
    return applications.filter((app) => {
      if (filter === 'open' && !openStatuses.includes(app.status)) return false;
      if (filter === 'approved' && app.status !== 'approved') return false;
      if (filter === 'rejected' && app.status !== 'rejected') return false;

      if (search.trim()) {
        const needle = search.trim().toLowerCase();
        const haystack = [app.full_name, app.nik, app.reference_no, app.department_label, app.leave_type_label]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [applications, filter, search]);

  const openDetail = async (id: string) => {
    setOpenId(id);
    setDetailLoading(true);
    setDetail(null);
    setMsg(null);
    setConflicts([]);
    setOverrideOpen(false);
    setOverrideReason('');
    setNote('');

    try {
      const res = await apiFetch(`/leave/applications/${id}`);
      setDetail(res);
      setAdminFlags(parseList(res.application.admin_clash_checks));
      setAdminOther(res.application.admin_other_reason || '');
      setHeadIssues(parseList(res.application.dept_head_issues));
      setHeadDecision(res.application.dept_head_decision === 'NOT_APPROVED' ? 'NOT_APPROVED' : 'APPROVED');
      setManagementDecision(
        res.application.management_decision === 'NOT_APPROVED' ? 'NOT_APPROVED' : 'APPROVED'
      );
      setManagementSignature(null);

      // Clash detection helps the administrator and the department head.
      if (['pending_administrator', 'submitted', 'pending', 'pending_dept_head'].includes(res.application.status)) {
        try {
          const conflictRes = await apiFetch(
            `/leave/applications/conflicts?departmentId=${encodeURIComponent(
              res.application.department_id || ''
            )}&start=${res.application.start_date}&end=${res.application.end_date}&excludeId=${res.application.id}`
          );
          setConflicts(conflictRes.conflicts || []);
        } catch {
          // Adjacent information only; never blocks the decision.
        }
      }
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
  };

  const runAction = async (path: string, body: Record<string, unknown>, successText: string) => {
    setSaving(true);
    setMsg(null);
    try {
      await apiFetch(path, { method: 'POST', body: JSON.stringify(body) });
      setMsg({ type: 'success', text: successText });
      await load(true);
      if (openId) await openDetail(openId);
      return true;
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const toggleFlag = (list: string[], setList: (next: string[]) => void, flag: string) => {
    setList(list.includes(flag) ? list.filter((item) => item !== flag) : [...list, flag]);
  };

  const handlePrint = async () => {
    if (!detail) return;
    try {
      const res = await apiFetch(`/leave/applications/${detail.application.id}/print?lang=${lang}`);
      if (!res.canPrint) {
        setMsg({
          type: 'error',
          text: tr(
            'Hanya Administrator yang dapat mencetak formulir resmi.',
            'Only an Administrator can export the official form.'
          ),
        });
        return;
      }
      await generateLeaveFormPdf({
        application: res.application,
        letterhead: res.letterhead,
        adminFlags: res.adminClashFlags || flagsConfig.admin,
        deptHeadFlags: res.deptHeadFlags || flagsConfig.head,
        departments: res.departments || [],
        leaveTypes: res.leaveTypes || [],
        holidays: res.holidays || [],
        leaveBalance: res.leaveBalance ?? null,
        lang,
        template: res.formTemplate,
        policyNotes: res.formTemplate?.policyNotes,
      });
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const statusLabel = (status: string) =>
    STATUS_LABELS[status] ? tr(STATUS_LABELS[status].id, STATUS_LABELS[status].en) : status;

  const app = detail?.application;
  const rights = detail?.rights;

  const isOverdue = (row: any) =>
    row.sla_due_at &&
    new Date(row.sla_due_at) < new Date() &&
    ['submitted', 'pending_administrator', 'pending_dept_head', 'pending_management'].includes(row.status);

  const isOpenRow = (status: string) =>
    ['pending', 'submitted', 'pending_administrator', 'pending_dept_head', 'pending_management'].includes(status);

  const handleQuickDecision = async (row: any, decision: 'approved' | 'rejected') => {
    setSaving(true);
    setMsg(null);
    try {
      if (row.status === 'pending') {
        await apiFetch(`/leave/requests/${row.id}/review`, {
          method: 'POST',
          body: JSON.stringify({ status: decision }),
        });
      } else {
        await apiFetch(`/leave/applications/${row.id}/override`, {
          method: 'POST',
          body: JSON.stringify({
            status: decision,
            reason: decision === 'approved' ? 'Approved by HR / Management' : 'Rejected by HR / Management',
          }),
        });
      }
      setMsg({
        type: 'success',
        text: decision === 'approved' ? tr('Cuti disetujui.', 'Leave approved.') : tr('Cuti ditolak.', 'Leave rejected.'),
      });
      await load(true);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: any) => {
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
    setSaving(true);
    setMsg(null);
    try {
      await apiFetch(`/leave/requests/${row.id}`, { method: 'DELETE' });
      setMsg({ type: 'success', text: tr('Pengajuan cuti dihapus.', 'Leave request deleted.') });
      await load(true);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={embedded ? 'space-y-4' : 'space-y-4 p-4 sm:p-5'}>
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-black tracking-tight text-foreground">
              {tr('Persetujuan Cuti', 'Leave Approvals')}
            </h1>
            <p className="text-[11px] text-muted-foreground">
              {tr(
                'Pemeriksaan administratif, tinjauan Department Head, dan keputusan Management.',
                'Administrative check, Department Head review, and Management decision.'
              )}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => load(true)}
            disabled={refreshing}
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            {tr('Muat ulang', 'Refresh')}
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={filter} onValueChange={setFilter}>
          <TabsList className="flex-wrap h-auto">
            {FILTERS.map((item) => (
              <TabsTrigger key={item.key} value={item.key}>
                {tr(item.id, item.en)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          {loading ? (
            <table className="w-full">
              <TableSkeleton rows={5} columns={6} />
            </table>
          ) : (
            <DataTable
              data={filtered}
              getRowKey={(row) => row.id}
              onRowClick={(row) => openDetail(row.id)}
              searchPlaceholder={tr('Cari nama / referensi', 'Search name / reference')}
              searchText={(row) => `${row.reference_no || ''} ${row.full_name || ''} ${row.department_label || ''} ${row.leave_type_label || ''}`}
              emptyMessage={tr('Tidak ada pengajuan cuti.', 'No leave applications.')}
              columns={[
                {
                  id: 'reference',
                  header: tr('Referensi', 'Reference'),
                  sortValue: (row) => row.reference_no || '',
                  cell: (row) => (
                    <span className="font-mono text-[11px] font-semibold text-foreground">
                      {row.reference_no || '—'}
                    </span>
                  ),
                },
                {
                  id: 'applicant',
                  header: tr('Pemohon', 'Applicant'),
                  sortValue: (row) => row.full_name || '',
                  cell: (row) => (
                    <div>
                      <div className="font-semibold text-foreground">{row.full_name}</div>
                      <div className="text-[11px] text-muted-foreground">{row.department_label || '—'}</div>
                    </div>
                  ),
                },
                {
                  id: 'type',
                  header: tr('Jenis', 'Type'),
                  sortValue: (row) => row.leave_type_label || '',
                  cell: (row) => <span className="text-foreground">{row.leave_type_label || '—'}</span>,
                },
                {
                  id: 'dates',
                  header: tr('Tanggal', 'Dates'),
                  sortValue: (row) => row.start_date || '',
                  cell: (row) => (
                    <span className="whitespace-nowrap text-muted-foreground">
                      {formatDDMMYY(row.start_date)} → {formatDDMMYY(row.end_date)}
                    </span>
                  ),
                },
                {
                  id: 'status',
                  header: 'Status',
                  sortValue: (row) => row.status || '',
                  cell: (row) => (
                    <div className="flex items-center gap-1">
                      <Badge
                        variant={
                          row.status === 'approved'
                            ? 'success'
                            : row.status === 'rejected'
                              ? 'destructive'
                              : 'warning'
                        }
                      >
                        {statusLabel(row.status)}
                      </Badge>
                      {isOverdue(row) && (
                        <Badge variant="destructive" className="gap-0.5 text-[9px] px-1.5 py-0">
                          <Clock size={8} /> SLA
                        </Badge>
                      )}
                    </div>
                  ),
                },
                {
                  id: 'actions',
                  header: tr('Aksi', 'Action'),
                  headerClassName: 'text-right',
                  className: 'text-right',
                  cell: (row) => (
                    <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                      {isOwnerAdmin && isOpenRow(row.status) && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 px-2 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white"
                            onClick={() => handleQuickDecision(row, 'approved')}
                            disabled={saving}
                            title={tr('Setujui langsung', 'Quick Approve')}
                          >
                            {tr('Setujui', 'Approve')}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            className="h-7 px-2 text-[11px]"
                            onClick={() => handleQuickDecision(row, 'rejected')}
                            disabled={saving}
                            title={tr('Tolak langsung', 'Quick Reject')}
                          >
                            {tr('Tolak', 'Reject')}
                          </Button>
                        </>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-[11px]"
                        onClick={() => openDetail(row.id)}
                        title={tr('Tinjauan 3 Tahap & PDF', '3-Stage Review & PDF')}
                      >
                        <Eye size={12} /> {tr('Buka', 'Open')}
                      </Button>
                      {isOwnerAdmin && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                          onClick={() => handleDelete(row)}
                          disabled={saving}
                          title={tr('Hapus Pengajuan', 'Delete Request')}
                        >
                          <Trash2 size={13} />
                        </Button>
                      )}
                    </div>
                  ),
                },
              ]}
            />
          )}
        </CardContent>
      </Card>

      {/* ---------- detail / stage panel ---------- */}
      <Dialog open={Boolean(openId)} onOpenChange={(open) => !open && closeDetail()}>
        <DialogContent className="max-w-3xl p-0">
          <DialogHeader className="pr-12">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <DialogTitle className="truncate">
                  {app?.full_name || tr('Pengajuan cuti', 'Leave application')}
                </DialogTitle>
                <DialogDescription className="truncate">
                  {app?.reference_no || '—'} · {app?.department_label || '—'} · {app?.leave_type_label || '—'}
                </DialogDescription>
              </div>
              {isOwnerAdmin && (
                <Button
                  type="button"
                  size="sm"
                  onClick={handlePrint}
                  disabled={!app}
                  className="h-7 px-2.5 text-[11px] shrink-0"
                >
                  <Download size={12} /> {tr('Cetak formulir', 'Print form')}
                </Button>
              )}
            </div>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 text-xs">
            {detailLoading || !app ? (
              <p className="py-10 text-center text-muted-foreground">{tr('Memuat...', 'Loading...')}</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={getStatusBadgeVariant(app.status)} className="text-[10px]">
                    {statusLabel(app.status)}
                  </Badge>
                  <span className="text-[10px] text-muted-foreground">
                    {tr('Diajukan', 'Submitted')}: {formatDDMMYY(app.submission_date || app.created_at)}
                  </span>
                  {app.sla_due_at && (
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                        isOverdue(app) ? 'text-rose-600 dark:text-rose-400' : 'text-muted-foreground'
                      }`}
                    >
                      <Clock size={10} /> SLA {formatDDMMYY(app.sla_due_at)}
                    </span>
                  )}
                </div>

                {/* Applicant summary — always read only. */}
                <section className="rounded-xl border border-border overflow-hidden">
                  <header className="border-b border-border bg-muted/40 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    {tr('1. Pemohon', '1. Applicant')}
                  </header>
                  <dl className="divide-y divide-border/50">
                    {[
                      [tr('Nama', 'Name'), app.full_name || '—'],
                      [tr('Departemen', 'Department'), app.department_label || '—'],
                      [tr('Jenis cuti', 'Leave type'), app.leave_type_label || '—'],
                      ...(app.leave_type_other_note
                        ? [[tr('Keterangan', 'Explanation'), app.leave_type_other_note]]
                        : []),
                      [tr('Dari', 'From'), formatDDMMYY(app.start_date)],
                      [tr('Sampai', 'To'), formatDDMMYY(app.end_date)],
                      [tr('Hari kerja', 'Working days'), String(app.total_days ?? '—')],
                      [tr('Alasan', 'Reason'), app.reason || '—'],
                    ].map(([label, value]) => (
                      <div key={String(label)} className="flex gap-3 px-3 py-1.5">
                        <dt className="w-28 shrink-0 font-medium text-muted-foreground">{label}</dt>
                        <dd className="min-w-0 flex-1 font-semibold text-foreground">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {app.applicant_signature && (
                    <div className="border-t border-border px-3 py-2">
                      <p className="mb-1 text-[10px] font-medium text-muted-foreground">
                        {tr('Tanda tangan pemohon', "Applicant's signature")}
                      </p>
                      <img
                        src={app.applicant_signature}
                        alt=""
                        className="max-h-16 rounded border border-border bg-white object-contain p-0.5"
                      />
                    </div>
                  )}
                </section>

                {conflicts.length > 0 && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                    <ShieldAlert size={14} className="mt-0.5 shrink-0" />
                    <div>
                      <p className="font-bold">
                        {tr(
                          `${conflicts.length} rekan di departemen ini sudah memiliki cuti pada tanggal tersebut:`,
                          `${conflicts.length} colleague(s) in this department already have leave on these dates:`
                        )}
                      </p>
                      <ul className="mt-1 space-y-0.5">
                        {conflicts.map((conflict) => (
                          <li key={conflict.id}>
                            {conflict.employee_name} · {formatDDMMYY(conflict.start_date)}–
                            {formatDDMMYY(conflict.end_date)} · {statusLabel(conflict.status)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* Stage 2 */}
                <section className="rounded-xl border border-border overflow-hidden">
                  <header className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      {tr('2. Pemeriksaan Administratif', '2. Administrative Check')}
                    </span>
                    {app.admin_checked_at && (
                      <span className="text-[9px] text-emerald-600 dark:text-emerald-400">
                        <Check size={9} className="mr-0.5 inline" />
                        {formatDDMMYY(app.admin_checked_at)}
                      </span>
                    )}
                  </header>
                  <div className="space-y-2.5 p-3">
                    <p className="text-[10px] font-medium text-muted-foreground">
                      {tr(
                        'Centang jika ada bentrok dengan rekan kerja:',
                        'Tick if there is any clash with colleagues:'
                      )}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(flagsConfig.admin.length > 0 ? flagsConfig.admin : parseList(app.admin_clash_checks)).map(
                        (flag) => {
                          const active = adminFlags.includes(flag);
                          return (
                            <Button
                              key={flag}
                              type="button"
                              size="sm"
                              variant={active ? 'default' : 'outline'}
                              disabled={!rights?.canAdminCheck}
                              onClick={() =>
                                rights?.canAdminCheck && toggleFlag(adminFlags, setAdminFlags, flag)
                              }
                              className="h-7 px-2 text-[10px]"
                            >
                              {active ? '☑' : '☐'} {flag}
                            </Button>
                          );
                        }
                      )}
                    </div>

                    {(adminFlags.includes('Other reason') || app.admin_other_reason) && (
                      <Input
                        value={adminOther}
                        onChange={(event) => setAdminOther(event.target.value)}
                        disabled={!rights?.canAdminCheck}
                        placeholder={tr('Keterangan other reason', 'Other reason note')}
                        className="h-8 text-[11px]"
                      />
                    )}

                    {rights?.canAdminCheck && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={saving}
                        onClick={() =>
                          runAction(
                            `/leave/applications/${app.id}/admin-check`,
                            { admin_clash_checks: adminFlags, admin_other_reason: adminOther },
                            tr('Pemeriksaan administratif disimpan.', 'Administrative check saved.')
                          )
                        }
                        className="w-full"
                      >
                        {tr('Simpan & teruskan ke Department Head', 'Save & send to Department Head')}
                      </Button>
                    )}
                  </div>
                </section>

                {/* Stage 3 */}
                <section className="rounded-xl border border-border overflow-hidden">
                  <header className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      {tr('3. Department Head', '3. Department Head')}
                    </span>
                    {app.dept_head_decided_at && (
                      <span className="text-[9px] text-emerald-600 dark:text-emerald-400">
                        <Check size={9} className="mr-0.5 inline" />
                        {formatDDMMYY(app.dept_head_decided_at)}
                      </span>
                    )}
                  </header>
                  <div className="space-y-2.5 p-3">
                    <p className="text-[10px] font-medium text-muted-foreground">
                      {tr('Centang jika ada kendala:', 'Check if there is an issue with:')}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(flagsConfig.head.length > 0 ? flagsConfig.head : parseList(app.dept_head_issues)).map(
                        (flag) => {
                          const active = headIssues.includes(flag);
                          return (
                            <Button
                              key={flag}
                              type="button"
                              size="sm"
                              variant={active ? 'default' : 'outline'}
                              disabled={!rights?.canDeptHeadReview}
                              onClick={() =>
                                rights?.canDeptHeadReview && toggleFlag(headIssues, setHeadIssues, flag)
                              }
                              className="h-7 px-2 text-[10px]"
                            >
                              {active ? '☑' : '☐'} {flag}
                            </Button>
                          );
                        }
                      )}
                    </div>

                    <div className="flex gap-1.5">
                      {['APPROVED', 'NOT_APPROVED'].map((value) => (
                        <Button
                          key={value}
                          type="button"
                          size="sm"
                          variant={headDecision === value ? 'default' : 'outline'}
                          disabled={!rights?.canDeptHeadReview}
                          onClick={() => setHeadDecision(value)}
                          className="flex-1 h-8 text-[11px]"
                        >
                          {value === 'APPROVED' ? tr('Disetujui', 'Approved') : tr('Tidak disetujui', 'Not approved')}
                        </Button>
                      ))}
                    </div>

                    {rights?.canDeptHeadReview && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={saving}
                        onClick={() =>
                          runAction(
                            `/leave/applications/${app.id}/dept-head-review`,
                            { dept_head_issues: headIssues, dept_head_decision: headDecision },
                            tr('Tinjauan Department Head disimpan.', 'Department Head review saved.')
                          )
                        }
                        className="w-full"
                      >
                        {tr('Simpan & teruskan ke Management', 'Save & send to Management')}
                      </Button>
                    )}
                  </div>
                </section>

                {/* Stage 4 */}
                <section className="rounded-xl border border-border overflow-hidden">
                  <header className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      {tr('4. Management', '4. Management')}
                    </span>
                    {app.management_signed_at && (
                      <span className="text-[9px] text-emerald-600 dark:text-emerald-400">
                        <Check size={9} className="mr-0.5 inline" />
                        {formatDDMMYY(app.management_signed_at)}
                      </span>
                    )}
                  </header>
                  <div className="space-y-2.5 p-3">
                    <div className="flex gap-1.5">
                      {['APPROVED', 'NOT_APPROVED'].map((value) => (
                        <Button
                          key={value}
                          type="button"
                          size="sm"
                          variant={managementDecision === value ? 'default' : 'outline'}
                          disabled={!rights?.canManagementDecide}
                          onClick={() => setManagementDecision(value)}
                          className="flex-1 h-8 text-[11px]"
                        >
                          {value === 'APPROVED' ? tr('Disetujui', 'Approved') : tr('Tidak disetujui', 'Not approved')}
                        </Button>
                      ))}
                    </div>

                    {app.management_signature ? (
                      <img
                        src={app.management_signature}
                        alt=""
                        className="max-h-16 rounded border border-border bg-white object-contain p-0.5"
                      />
                    ) : (
                      rights?.canManagementDecide && (
                        <SignaturePad
                          value={managementSignature}
                          onChange={setManagementSignature}
                          label={tr('Tanda tangan Management', 'Management signature')}
                          height={110}
                        />
                      )
                    )}

                    {rights?.canManagementDecide && (
                      <>
                        <Input
                          value={note}
                          onChange={(event) => setNote(event.target.value)}
                          placeholder={tr('Catatan (opsional)', 'Note (optional)')}
                          className="h-8 text-[11px]"
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={saving || !managementSignature}
                          onClick={() =>
                            runAction(
                              `/leave/applications/${app.id}/management-decision`,
                              {
                                management_decision: managementDecision,
                                management_signature: managementSignature,
                                note,
                              },
                              tr('Keputusan Management tersimpan.', 'Management decision saved.')
                            )
                          }
                          className="w-full"
                        >
                          {tr('Simpan keputusan akhir', 'Save final decision')}
                        </Button>
                      </>
                    )}
                  </div>
                </section>

                {/* Override */}
                {rights?.canOverride && (
                  <section className="rounded-xl border border-border overflow-hidden">
                    <header className="border-b border-border bg-muted/40 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      {tr('Override Management', 'Management Override')}
                    </header>
                    <div className="space-y-2.5 p-3">
                      <p className="text-[10px] text-muted-foreground">
                        {tr(
                          'Management dapat membatalkan atau mengesampingkan keputusan departemen.',
                          'Management may cancel or override any departmental decision.'
                        )}
                      </p>
                      {!overrideOpen ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setOverrideOpen(true)}
                          className="h-7 text-[11px] border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950/80"
                        >
                          {tr('Buka override', 'Open override')}
                        </Button>
                      ) : (
                        <>
                          <div className="flex gap-1.5">
                            {['cancelled', 'approved', 'rejected'].map((value) => (
                              <Button
                                key={value}
                                type="button"
                                size="sm"
                                variant={overrideStatus === value ? 'default' : 'outline'}
                                onClick={() => setOverrideStatus(value)}
                                className="flex-1 h-8 text-[11px]"
                              >
                                {value === 'cancelled'
                                  ? tr('Batalkan', 'Cancel')
                                  : value === 'approved'
                                    ? tr('Setujui', 'Approve')
                                    : tr('Tolak', 'Reject')}
                              </Button>
                            ))}
                          </div>
                          <Input
                            value={overrideReason}
                            onChange={(event) => setOverrideReason(event.target.value)}
                            placeholder={tr('Alasan override (wajib)', 'Override reason (required)')}
                            className="h-8 text-[11px]"
                          />
                          <div className="flex gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setOverrideOpen(false)}
                              className="flex-1"
                            >
                              {tr('Batal', 'Cancel')}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={saving || !overrideReason.trim()}
                              onClick={() =>
                                runAction(
                                  `/leave/applications/${app.id}/override`,
                                  { status: overrideStatus, reason: overrideReason },
                                  tr('Override tersimpan.', 'Override saved.')
                                )
                              }
                              className="flex-1"
                            >
                              {tr('Simpan override', 'Save override')}
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  </section>
                )}

                {/* History */}
                {(detail.history || []).length > 0 && (
                  <section className="rounded-xl border border-border overflow-hidden">
                    <header className="border-b border-border bg-muted/40 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      {tr('Riwayat', 'History')}
                    </header>
                    <ul className="divide-y divide-border/50">
                      {detail.history.map((entry: any) => (
                        <li key={entry.id} className="flex items-center gap-2 px-3 py-1.5">
                          <span className="font-mono text-[9px] font-bold text-muted-foreground">{entry.action}</span>
                          <span className="ml-auto text-[9px] text-muted-foreground">
                            {formatDDMMYY(entry.created_at)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {app.status === 'approved' && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CheckCircle2 size={14} />
                    {tr('Cuti resmi disetujui.', 'Leave is officially approved.')}
                  </div>
                )}
                {['submitted', 'pending', 'pending_administrator', 'pending_dept_head', 'pending_management'].includes(
                  app.status
                ) && (
                  <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                    <AlertTriangle size={14} className="shrink-0" />
                    {tr(
                      'Cuti belum resmi disetujui sampai keputusan Management.',
                      'Leave is not officially confirmed until the Management decision.'
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
