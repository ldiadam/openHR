import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  CheckSquare,
  Plus,
  Search,
  Clock,
  AlertTriangle,
  Paperclip,
  Send,
  RefreshCw,
  CheckCircle2,
  XCircle,
  ArrowRightLeft,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  UserCheck,
  Inbox,
  FileText,
} from 'lucide-react';
import { apiFetch, getToken } from '../api';
import { useAuth } from '../context/AuthContext';
import { useCompany } from '../context/CompanyContext';
import { useLanguage } from '../context/LanguageContext';
import { ClassicTmsView } from '../components/tasks/ClassicTmsView';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { Button } from '@/components/ui/button';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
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

type TaskTab = 'inbox' | 'assigned' | 'approvals' | 'results' | 'all';
type ActionTab = 'action' | 'handover' | 'reschedule' | 'close';

const todayISO = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const PRIORITY_VARIANT: Record<string, BadgeProps['variant']> = {
  urgent: 'destructive',
  high: 'warning',
  medium: 'info',
  low: 'secondary',
};

const STATUS_META: Record<string, { id: string; en: string; variant: BadgeProps['variant'] }> = {
  open: { id: 'Terbuka', en: 'Open', variant: 'secondary' },
  in_progress: { id: 'Dikerjakan', en: 'In Progress', variant: 'info' },
  rescheduled: { id: 'Dijadwalkan Ulang', en: 'Rescheduled', variant: 'outline' },
  pending_approval: { id: 'Menunggu Persetujuan', en: 'Pending Approval', variant: 'warning' },
  approved: { id: 'Disetujui & Selesai', en: 'Approved & Closed', variant: 'success' },
  rejected: { id: 'Ditolak', en: 'Rejected', variant: 'destructive' },
};

const ACTION_LABEL: Record<string, { id: string; en: string }> = {
  created: { id: 'Tugas dibuat', en: 'Task created' },
  action: { id: 'Tindakan dicatat', en: 'Action logged' },
  handover: { id: 'Serah terima tugas', en: 'Handed over' },
  reschedule: { id: 'Jadwal diperbarui', en: 'Rescheduled' },
  submitted_for_approval: { id: 'Selesai · Menunggu persetujuan', en: 'Completed · Sent for approval' },
  approved: { id: 'Disetujui & ditutup', en: 'Approved & closed' },
  returned: { id: 'Dikembalikan untuk tindak lanjut', en: 'Returned for follow-up' },
};

const REMINDER_PRESETS = [
  { id: 'standard', labelId: 'Standar', labelEn: 'Standard', rem: 30, a1: 30, a2: 60, warn: 120 },
  { id: 'urgent', labelId: 'Mendesak', labelEn: 'Urgent', rem: 15, a1: 15, a2: 30, warn: 60 },
  { id: 'relaxed', labelId: 'Santai', labelEn: 'Relaxed', rem: 120, a1: 120, a2: 360, warn: 1440 },
  { id: 'off', labelId: 'Nonaktif', labelEn: 'Off', rem: 0, a1: 0, a2: 0, warn: 0 },
] as const;

const REMINDER_BEFORE_OPTIONS = [0, 15, 30, 60, 120, 240, 1440];
const ALERT1_OPTIONS = [0, 15, 30, 60, 120, 240, 1440];
const ALERT2_OPTIONS = [0, 30, 45, 60, 120, 360, 1440];
const WARNING_OPTIONS = [0, 60, 120, 240, 720, 1440, 2880];

function formatDurationMin(min: number, tr: (id: string, en: string) => string): string {
  if (!min || min <= 0) return tr('Nonaktif', 'Off');
  if (min % 1440 === 0) {
    const d = min / 1440;
    return d === 1 ? tr('1 hari', '1 day') : tr(`${d} hari`, `${d} days`);
  }
  if (min % 60 === 0) {
    const h = min / 60;
    return h === 1 ? tr('1 jam', '1 hour') : tr(`${h} jam`, `${h} hours`);
  }
  return tr(`${min} menit`, `${min} min`);
}

function formatDurationShort(min: number): string {
  if (!min || min <= 0) return 'Off';
  if (min % 1440 === 0) return `${min / 1440}d`;
  if (min % 60 === 0) return `${min / 60}h`;
  return `${min}m`;
}

function formatReminderSummary(
  rem: number,
  a1: number,
  a2: number,
  warn: number,
  tr: (id: string, en: string) => string
): string {
  if (!rem && !a1 && !a2 && !warn) return tr('Nonaktif', 'Off');
  const parts: string[] = [];
  if (rem > 0) parts.push(`${formatDurationShort(rem)} ${tr('sebelum', 'before')}`);
  const overdue = [a1, a2, warn].filter((v) => v > 0).map(formatDurationShort);
  if (overdue.length > 0) parts.push(`${tr('telat', 'overdue')}: ${overdue.join(' → ')}`);
  return parts.join(' · ');
}

interface ReminderScheduleEditorProps {
  rem: number;
  a1: number;
  a2: number;
  warn: number;
  onChangeRem: (v: number) => void;
  onChangeA1: (v: number) => void;
  onChangeA2: (v: number) => void;
  onChangeWarn: (v: number) => void;
  tr: (id: string, en: string) => string;
  compact?: boolean;
}

const ReminderScheduleEditor: React.FC<ReminderScheduleEditorProps> = ({
  rem,
  a1,
  a2,
  warn,
  onChangeRem,
  onChangeA1,
  onChangeA2,
  onChangeWarn,
  tr,
  compact = false,
}) => {
  const activePreset = REMINDER_PRESETS.find(
    (p) => p.rem === rem && p.a1 === a1 && p.a2 === a2 && p.warn === warn
  )?.id;

  const stages = [
    {
      key: 'rem',
      dot: 'bg-sky-500',
      timing: tr('Sebelum tenggat', 'Before due'),
      title: tr('Pengingat Awal', 'Heads-up Reminder'),
      val: rem,
      set: onChangeRem,
      options: REMINDER_BEFORE_OPTIONS,
    },
    {
      key: 'a1',
      dot: 'bg-amber-500',
      timing: tr('Setelah terlambat', 'After overdue'),
      title: tr('Peringatan 1', '1st Overdue Alert'),
      val: a1,
      set: onChangeA1,
      options: ALERT1_OPTIONS,
    },
    {
      key: 'a2',
      dot: 'bg-orange-500',
      timing: tr('Setelah terlambat', 'After overdue'),
      title: tr('Peringatan 2', '2nd Overdue Alert'),
      val: a2,
      set: onChangeA2,
      options: ALERT2_OPTIONS,
    },
    {
      key: 'warn',
      dot: 'bg-rose-500',
      timing: tr('Eskalasi ke atasan', 'Escalate to assignor'),
      title: tr('Peringatan Akhir', 'Final Warning'),
      val: warn,
      set: onChangeWarn,
      options: WARNING_OPTIONS,
    },
  ];

  return (
    <div className="space-y-3">
      {/* Quick Presets */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-semibold text-muted-foreground mr-1">
          {tr('Preset:', 'Preset:')}
        </span>
        {REMINDER_PRESETS.map((p) => {
          const isActive = activePreset === p.id;
          return (
            <Button
              key={p.id}
              type="button"
              size="sm"
              variant={isActive ? 'default' : 'outline'}
              onClick={() => {
                onChangeRem(p.rem);
                onChangeA1(p.a1);
                onChangeA2(p.a2);
                onChangeWarn(p.warn);
              }}
              className="h-6 rounded-full px-2.5 text-[10px] font-semibold"
            >
              {tr(p.labelId, p.labelEn)}
            </Button>
          );
        })}
      </div>

      {/* Stage Cards */}
      <div className={`grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
        {stages.map((s) => {
          const opts = s.options.includes(s.val)
            ? s.options
            : [...s.options, s.val].sort((x, y) => x - y);
          return (
            <div
              key={s.key}
              className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-2.5"
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${s.val > 0 ? s.dot : 'bg-muted-foreground/30'}`} />
                  <span className="truncate text-[11px] font-semibold text-foreground">{s.title}</span>
                </div>
                <span className="shrink-0 text-[10px] text-muted-foreground">{s.timing}</span>
              </div>
              <Select value={String(s.val)} onValueChange={(v) => s.set(Number(v) || 0)}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {opts.map((m) => (
                    <SelectItem key={m} value={String(m)}>
                      {formatDurationMin(m, tr)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const TasksPage: React.FC = () => {
  const { user } = useAuth();
  const { tr } = useLanguage();
  const { palette } = useCompany();
  const { taskId } = useParams<{ taskId?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isEssRoute = location.pathname.startsWith('/app/');
  const basePath = isEssRoute ? '/app/tasks' : '/tasks';

  const [tab, setTab] = useState<TaskTab>('inbox');
  const [viewMode, setViewMode] = useState<'modern' | 'classic'>(() => {
    try {
      return localStorage.getItem('openhr_tms_view') === 'modern' ? 'modern' : 'classic';
    } catch {
      return 'classic';
    }
  });
  const effectiveViewMode = isEssRoute ? 'modern' : viewMode;
  const [tasks, setTasks] = useState<any[]>([]);
  const [counts, setCounts] = useState({ inbox: 0, assigned: 0, approvals: 0, results: 0, overdue: 0, total: 0 });
  const [employees, setEmployees] = useState<any[]>([]);
  const [referenceFields, setReferenceFields] = useState<string[]>([]);
  const [companyName, setCompanyName] = useState('Company');
  const [nextReferenceNo, setNextReferenceNo] = useState('TMS');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  // Create Modal
  const [showCreate, setShowCreate] = useState(false);
  const [showReminders, setShowReminders] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState<string>('general');
  const [newRouter, setNewRouter] = useState<string>('adhoc');
  const [newPriority, setNewPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [newAssignee, setNewAssignee] = useState('');
  const [newOnBehalfOf, setNewOnBehalfOf] = useState('');
  const [canAssignOnBehalf, setCanAssignOnBehalf] = useState(false);
  const [onBehalfEmployeeIds, setOnBehalfEmployeeIds] = useState<string[]>([]);
  const [newWatchers, setNewWatchers] = useState<string[]>([]);
  const [newDueDate, setNewDueDate] = useState(todayISO());
  const [newDueTime, setNewDueTime] = useState('18:00');
  const [newRemarks, setNewRemarks] = useState('');
  const [newRefMeta, setNewRefMeta] = useState<Record<string, string>>({});
  const [newReminderMin, setNewReminderMin] = useState(30);
  const [newAlert1Min, setNewAlert1Min] = useState(30);
  const [newAlert2Min, setNewAlert2Min] = useState(45);
  const [newWarningMin, setNewWarningMin] = useState(60);
  const [newFiles, setNewFiles] = useState<File[]>([]);

  // Detail Drawer / Modal
  const [detail, setDetail] = useState<{ task: any; activities: any[]; attachments: any[] } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionTab, setActionTab] = useState<ActionTab>('action');
  const [acting, setActing] = useState(false);

  // Action states
  const [actionStatus, setActionStatus] = useState<'in_progress' | 'open'>('in_progress');
  const [actionNote, setActionNote] = useState('');
  const [actionFile, setActionFile] = useState<File | null>(null);

  const [handoverTo, setHandoverTo] = useState('');
  const [handoverReason, setHandoverReason] = useState('');
  const [handoverFile, setHandoverFile] = useState<File | null>(null);

  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState('18:00');
  const [reschedReason, setReschedReason] = useState('');
  const [reschedReminder, setReschedReminder] = useState(30);
  const [reschedAlert1, setReschedAlert1] = useState(30);
  const [reschedAlert2, setReschedAlert2] = useState(45);
  const [reschedWarning, setReschedWarning] = useState(60);

  const [closeRemarks, setCloseRemarks] = useState('');
  const [closeFile, setCloseFile] = useState<File | null>(null);
  const [closeNotifyEmail, setCloseNotifyEmail] = useState('');
  const [closeMailBody, setCloseMailBody] = useState('');

  const [approvalRemarks, setApprovalRemarks] = useState('');

  const flash = (type: 'ok' | 'err', text: string) => {
    if (type === 'ok') toast.success(text);
    else toast.error(text);
  };

  const loadMeta = async () => {
    try {
      const res = await apiFetch('/tasks/meta');
      setEmployees(res.employees || []);
      setReferenceFields(res.referenceFields || []);
      setCanAssignOnBehalf(Boolean(res.canAssignOnBehalf));
      setOnBehalfEmployeeIds(Array.isArray(res.onBehalfEmployeeIds) ? res.onBehalfEmployeeIds : []);
      if (res.companyName) setCompanyName(res.companyName);
      if (res.nextReferenceNo) setNextReferenceNo(res.nextReferenceNo);
      if (!newAssignee && res.employees?.[0]?.id) {
        setNewAssignee(res.employees[0].id);
      }
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const loadTasks = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ tab });
      if (priorityFilter) params.set('priority', priorityFilter);
      if (categoryFilter) params.set('category', categoryFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await apiFetch(`/tasks?${params.toString()}`);
      setTasks(res.tasks || []);
      if (res.counts) setCounts(res.counts);
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeta();
  }, []);

  useEffect(() => {
    loadTasks();
  }, [tab, priorityFilter, categoryFilter]);

  useEffect(() => {
    if (effectiveViewMode === 'modern') {
      if (taskId) {
        openDetail(taskId);
      } else {
        setDetail(null);
      }
    }
  }, [taskId, effectiveViewMode]);

  const openDetail = async (id: string) => {
    setDetailLoading(true);
    try {
      const res = await apiFetch(`/tasks/${id}`);
      setDetail(res);
      const t = res.task;
      if (t?.id) {
        setTasks((prev) => prev.map((item) => (item.id === t.id ? { ...item, ...t } : item)));
      }
      const [dPart, tPart] = String(t.due_at || '').split(' ');
      setReschedDate(dPart || todayISO());
      setReschedTime(tPart || '18:00');
      setReschedReminder(Number(t.reminder_minutes ?? 30));
      setReschedAlert1(Number(t.alert1_minutes ?? 30));
      setReschedAlert2(Number(t.alert2_minutes ?? 45));
      setReschedWarning(Number(t.warning_minutes ?? 60));
      setActionTab('action');
      setActionNote('');
      setActionFile(null);
      setHandoverReason('');
      setHandoverFile(null);
      setReschedReason('');
      setCloseRemarks('');
      setCloseFile(null);
      setCloseNotifyEmail('');
      setCloseMailBody('');
      setApprovalRemarks('');
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const uploadAttachment = async (id: string, file: File, activityId?: string) => {
    const fd = new FormData();
    fd.append('file', file);
    if (activityId) fd.append('activity_id', activityId);
    const token = getToken();
    const res = await fetch(`/api/tasks/${id}/attachments`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: fd,
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as any;
      throw new Error(err.error || 'Upload failed');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newAssignee || !newDueDate) {
      flash('err', tr('Lengkapi judul, penerima, dan tenggat waktu.', 'Complete title, assignee, and due date.'));
      return;
    }
    setCreating(true);
    try {
      const created = await apiFetch('/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDesc.trim(),
          category: newCategory,
          router: newRouter,
          priority: newPriority,
          assignee_id: newAssignee,
          on_behalf_of_id: newOnBehalfOf || undefined,
          watchers: newWatchers,
          reference_meta: newRefMeta,
          due_at: `${newDueDate} ${newDueTime || '18:00'}`,
          reminder_minutes: newReminderMin,
          alert1_minutes: newAlert1Min,
          alert2_minutes: newAlert2Min,
          warning_minutes: newWarningMin,
          remarks: newRemarks.trim(),
        }),
      });
      for (const f of newFiles) {
        await uploadAttachment(created.id, f);
      }
      setShowCreate(false);
      setNewTitle('');
      setNewDesc('');
      setNewRemarks('');
      setNewOnBehalfOf('');
      setNewWatchers([]);
      setNewRefMeta({});
      setNewFiles([]);
      flash('ok', tr(`Tugas ${created.reference_no} berhasil dibuat.`, `Task ${created.reference_no} created.`));
      await loadTasks();
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setActing(true);
    try {
      const res = await apiFetch(`/tasks/${detail.task.id}/action`, {
        method: 'POST',
        body: JSON.stringify({ status: actionStatus, note: actionNote }),
      });
      if (actionFile) await uploadAttachment(detail.task.id, actionFile, res.activity_id);
      flash('ok', tr('Tindakan berhasil dicatat.', 'Action logged.'));
      await openDetail(detail.task.id);
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setActing(false);
    }
  };

  const handleHandoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setActing(true);
    try {
      const res = await apiFetch(`/tasks/${detail.task.id}/handover`, {
        method: 'POST',
        body: JSON.stringify({ next_assignee_id: handoverTo, reason: handoverReason }),
      });
      if (handoverFile) await uploadAttachment(detail.task.id, handoverFile, res.activity_id);
      flash('ok', tr('Tugas berhasil diteruskan.', 'Task handed over.'));
      await openDetail(detail.task.id);
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setActing(false);
    }
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setActing(true);
    try {
      await apiFetch(`/tasks/${detail.task.id}/reschedule`, {
        method: 'POST',
        body: JSON.stringify({
          due_at: `${reschedDate} ${reschedTime || '18:00'}`,
          reason: reschedReason,
          reminder_minutes: reschedReminder,
          alert1_minutes: reschedAlert1,
          alert2_minutes: reschedAlert2,
          warning_minutes: reschedWarning,
        }),
      });
      flash('ok', tr('Jadwal tugas diperbarui.', 'Task rescheduled.'));
      await openDetail(detail.task.id);
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setActing(false);
    }
  };

  const handleCloseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setActing(true);
    try {
      const res = await apiFetch(`/tasks/${detail.task.id}/close`, {
        method: 'POST',
        body: JSON.stringify({
          remarks: closeRemarks,
          notify_emails: closeNotifyEmail
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          mail_body: closeMailBody,
        }),
      });
      if (closeFile) await uploadAttachment(detail.task.id, closeFile, res.activity_id);
      flash('ok', tr('Tugas diajukan untuk persetujuan.', 'Task submitted for approval.'));
      await openDetail(detail.task.id);
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setActing(false);
    }
  };

  const handleApprove = async (decision: 'approve' | 'return') => {
    if (!detail) return;
    setActing(true);
    try {
      await apiFetch(`/tasks/${detail.task.id}/approve`, {
        method: 'POST',
        body: JSON.stringify({ decision, remarks: approvalRemarks }),
      });
      flash(
        'ok',
        decision === 'approve'
          ? tr('Tugas disetujui dan ditutup.', 'Task approved and closed.')
          : tr('Tugas dikembalikan ke penerima.', 'Task returned to assignee.')
      );
      await openDetail(detail.task.id);
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setActing(false);
    }
  };

  const employeeOptions = useMemo(
    () =>
      employees.map((e) => ({
        value: e.id,
        label: `${e.nik ? `${e.nik} · ` : ''}${e.full_name}${e.department_name ? ` (${e.department_name})` : ''}`,
      })),
    [employees]
  );

  const nowCmp = useMemo(() => {
    const d = new Date();
    return `${todayISO()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }, [tasks]);

  const canApproveDetail = Boolean(
    detail &&
      detail.task.status === 'pending_approval' &&
      (user?.employeeId === detail.task.assignor_id || user?.role === 'owner_admin' || user?.role === 'manager') &&
      (user?.employeeId !== detail.task.assignee_id || user?.role === 'owner_admin')
  );

  return (
    <EssSubpageShell
      title={tr('Tugas (TMS)', 'Tasks (TMS)')}
      fab={
        isEssRoute && !detail && !showCreate
          ? {
              onClick: () => setShowCreate(true),
              label: tr('Tugas Baru', 'New Task'),
            }
          : undefined
      }
    >
      <div className={isEssRoute ? 'space-y-3.5' : 'mx-auto max-w-6xl space-y-4'}>
        {/* Header */}
        {!isEssRoute && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="flex items-center gap-2 text-lg font-black text-foreground">
                <CheckSquare size={20} className="text-blue-600 dark:text-blue-400" />
                {tr('Manajemen Tugas (TMS)', 'Task Management (TMS)')}
              </h1>
              <p className="text-xs text-muted-foreground">
                {tr(
                  'Penugasan, serah-terima, penjadwalan ulang, penyelesaian, dan persetujuan dalam satu ruang kerja.',
                  'Assign, track, hand over, reschedule, close, and approve tasks in one streamlined workspace.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Tabs
                value={viewMode}
                onValueChange={(v) => {
                  const next = v as 'modern' | 'classic';
                  setViewMode(next);
                  try {
                    localStorage.setItem('openhr_tms_view', next);
                  } catch {}
                }}
              >
                <TabsList>
                  <TabsTrigger value="modern">{tr('Tampilan Modern', 'Modern View')}</TabsTrigger>
                  <TabsTrigger value="classic">{tr('Klasik TMS', 'Classic TMS')}</TabsTrigger>
                </TabsList>
              </Tabs>
              {viewMode === 'modern' && (
                <Button type="button" onClick={() => setShowCreate(true)}>
                  <Plus size={15} />
                  {tr('Buat Tugas Baru', 'New Task')}
                </Button>
              )}
            </div>
          </div>
        )}

        {effectiveViewMode === 'classic' ? (
          <ClassicTmsView
            tasks={tasks}
            loading={loading}
            counts={counts}
            employees={employees}
            referenceFields={referenceFields}
            companyName={companyName}
            nextReferenceNo={nextReferenceNo}
            selectedTaskId={taskId}
            onNavigateTask={(id) => navigate(id ? `${basePath}/${id}` : basePath)}
            user={user}
            tab={tab}
            setTab={setTab}
            onRefresh={async () => {
              await Promise.all([loadTasks(), loadMeta()]);
            }}
            flash={flash}
            uploadAttachment={uploadAttachment}
          />
        ) : (
          <>
            {/* Tabs + Overdue summary */}
            {isEssRoute ? (
              <div className="space-y-2">
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                  {[
                    { id: 'inbox' as const, label: tr('Masuk', 'Inbox'), count: counts.inbox },
                    { id: 'assigned' as const, label: tr('Diberikan', 'Assigned'), count: counts.assigned },
                    { id: 'approvals' as const, label: tr('Persetujuan', 'Approvals'), count: counts.approvals },
                    { id: 'all' as const, label: tr('Semua', 'All'), count: counts.total },
                  ].map((item) => {
                    const active = tab === item.id;
                    return (
                      <Button
                        key={item.id}
                        type="button"
                        size="sm"
                        variant={active ? 'default' : 'outline'}
                        onClick={() => setTab(item.id)}
                        style={active ? { background: palette.gradient, color: palette.onPrimary } : undefined}
                        className="shrink-0 rounded-full px-3.5"
                      >
                        <span>{item.label}</span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                            active ? 'bg-white/20 text-white' : 'bg-muted text-foreground'
                          }`}
                        >
                          {item.count}
                        </span>
                      </Button>
                    );
                  })}
                </div>
                {counts.overdue > 0 && (
                  <Badge variant="destructive" className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px]">
                    <AlertTriangle size={12} />
                    {counts.overdue} {tr('tugas terlambat', 'overdue tasks')}
                  </Badge>
                )}
              </div>
            ) : (
              <Card className="flex flex-wrap items-center justify-between gap-2 p-2">
                <Tabs value={tab} onValueChange={(v) => setTab(v as TaskTab)}>
                  <TabsList className="h-auto flex-wrap">
                    {[
                      { id: 'inbox' as const, label: tr('Kotak Masuk Saya', 'My Inbox'), count: counts.inbox, icon: Inbox },
                      { id: 'assigned' as const, label: tr('Tugas Saya Berikan', 'Assigned by Me'), count: counts.assigned, icon: Send },
                      { id: 'approvals' as const, label: tr('Menunggu Persetujuan', 'Pending Approval'), count: counts.approvals, icon: UserCheck },
                      { id: 'all' as const, label: tr('Semua Tugas', 'All Tasks'), count: counts.total, icon: FileText },
                    ].map((item) => {
                      const Icon = item.icon;
                      return (
                        <TabsTrigger key={item.id} value={item.id} className="gap-1.5">
                          <Icon size={13} />
                          <span>{item.label}</span>
                          <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                            {item.count}
                          </Badge>
                        </TabsTrigger>
                      );
                    })}
                  </TabsList>
                </Tabs>

                {counts.overdue > 0 && (
                  <Badge variant="destructive" className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px]">
                    <AlertTriangle size={13} />
                    {counts.overdue} {tr('terlambat', 'overdue')}
                  </Badge>
                )}
              </Card>
            )}

            {/* Filters */}
            <div className={isEssRoute ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1 gap-2 sm:grid-cols-4'}>
              <div className={isEssRoute ? 'relative col-span-2' : 'relative sm:col-span-2'}>
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadTasks()}
                  placeholder={tr('Cari referensi, judul, atau nama...', 'Search ref no, title, or person...')}
                  className="pl-9 text-xs"
                />
              </div>
              <Select
                value={priorityFilter || '__all__'}
                onValueChange={(v) => setPriorityFilter(v === '__all__' ? '' : v)}
              >
                <SelectTrigger className="text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">{tr('Semua Prioritas', 'All Priorities')}</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex gap-2">
                <Select
                  value={categoryFilter || '__all__'}
                  onValueChange={(v) => setCategoryFilter(v === '__all__' ? '' : v)}
                >
                  <SelectTrigger className="flex-1 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">{tr('Semua Kategori', 'All Categories')}</SelectItem>
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="technical">Technical / IT</SelectItem>
                    <SelectItem value="operations">Operations</SelectItem>
                    <SelectItem value="finance">Finance</SelectItem>
                    <SelectItem value="hr">HR</SelectItem>
                    <SelectItem value="safety">Safety / Compliance</SelectItem>
                  </SelectContent>
                </Select>
                {!isEssRoute && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={loadTasks}
                    title={tr('Muat ulang', 'Refresh')}
                  >
                    <RefreshCw size={14} />
                  </Button>
                )}
              </div>
            </div>

            {/* Task List */}
            <div className="space-y-2.5">
              {loading ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <Card key={`card-skel-${idx}`} className="animate-pulse space-y-2.5 p-4">
                      <div className="flex gap-2">
                        <div className="h-4 w-28 rounded-full bg-muted" />
                        <div className="h-4 w-16 rounded-full bg-muted" />
                        <div className="h-4 w-20 rounded-full bg-muted" />
                      </div>
                      <div className="h-4 w-2/3 rounded bg-muted" />
                      <div className="h-3 w-1/2 rounded bg-muted/60" />
                    </Card>
                  ))}
                </div>
              ) : tasks.length === 0 ? (
                <Card className="border-dashed p-10 text-center text-xs text-muted-foreground">
                  {tr('Tidak ada tugas di tab ini.', 'No tasks in this view.')}
                </Card>
              ) : (
                tasks.map((task) => {
                  const st = STATUS_META[task.status] || STATUS_META.open;
                  const isOverdue =
                    task.status !== 'approved' && task.status !== 'rejected' && task.due_at && task.due_at < nowCmp;
                  const metaEntries = Object.entries(task.reference_meta || {}).filter(([, v]) => Boolean(v));
                  if (isEssRoute) {
                    return (
                      <Card
                        key={task.id}
                        onClick={() => navigate(`${basePath}/${task.id}`)}
                        className="cursor-pointer space-y-2 p-3.5 transition active:scale-[0.99]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="truncate font-mono text-[11px] font-bold text-muted-foreground">{task.reference_no}</span>
                            <Badge variant={PRIORITY_VARIANT[task.priority] || 'info'} className="text-[10px] uppercase">
                              {task.priority}
                            </Badge>
                          </div>
                          <Badge variant={st.variant} className="shrink-0 text-[10px]">
                            {tr(st.id, st.en)}
                          </Badge>
                        </div>
                        <div>
                          <h3 className="line-clamp-2 text-sm font-bold text-foreground">{task.title}</h3>
                          {task.description && (
                            <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{task.description}</p>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 border-t border-border pt-2 text-[11px] text-muted-foreground">
                          <span className="truncate font-semibold text-foreground">{task.assignee_name || '-'}</span>
                          <div className={`inline-flex shrink-0 items-center gap-1 ${isOverdue ? 'font-bold text-destructive' : ''}`}>
                            <Clock size={11} />
                            <span>{task.due_at}</span>
                          </div>
                        </div>
                      </Card>
                    );
                  }
                  return (
                    <Card
                      key={task.id}
                      onClick={() => navigate(`${basePath}/${task.id}`)}
                      className="cursor-pointer p-4 transition hover:border-primary/40 hover:shadow-sm"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[11px] font-bold text-muted-foreground">{task.reference_no}</span>
                            <Badge variant={PRIORITY_VARIANT[task.priority] || 'info'} className="text-[10px] uppercase">
                              {task.priority}
                            </Badge>
                            <Badge variant="outline" className="text-[10px] uppercase">
                              {task.category}
                            </Badge>
                            <Badge variant={st.variant} className="text-[10px]">
                              {tr(st.id, st.en)}
                            </Badge>
                            {isOverdue && (
                              <Badge variant="destructive" className="inline-flex items-center gap-1 text-[10px]">
                                <AlertTriangle size={10} />
                                {tr('Terlambat', 'Overdue')}
                              </Badge>
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-foreground">{task.title}</h3>
                          {task.description && (
                            <p className="line-clamp-1 text-xs text-muted-foreground">{task.description}</p>
                          )}
                          {metaEntries.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {metaEntries.map(([k, v]) => (
                                <span
                                  key={k}
                                  className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-foreground"
                                >
                                  <span className="text-muted-foreground">{k}:</span> {String(v)}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex shrink-0 flex-col items-start gap-1 text-[11px] text-muted-foreground sm:items-end">
                          <div className="font-semibold text-foreground">
                            {task.assignor_name || '-'} → {task.assignee_name || '-'}
                          </div>
                          {task.created_by_id && task.created_by_id !== task.assignor_id && task.created_by_name && (
                            <div className="text-[10px] text-muted-foreground">
                              {tr('Dicatat oleh', 'Logged by')}: {task.created_by_name}
                            </div>
                          )}
                          <div className={`inline-flex items-center gap-1 ${isOverdue ? 'font-bold text-destructive' : ''}`}>
                            <Clock size={12} />
                            <span>{task.due_at}</span>
                          </div>
                          {Number(task.attachment_count) > 0 && (
                            <div className="inline-flex items-center gap-1 text-muted-foreground">
                              <Paperclip size={11} />
                              <span>{task.attachment_count}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })
              )}
            </div>

            {/* Create Task Dialog */}
            <Dialog open={showCreate} onOpenChange={setShowCreate}>
              <DialogContent className="max-w-2xl p-0">
                <DialogHeader>
                  <DialogTitle>{tr('Buat Tugas Baru', 'New Task Assignment')}</DialogTitle>
                  <DialogDescription>
                    {tr('Nomor referensi & pengirim diisi otomatis oleh sistem.', 'Reference number and assignor are auto-filled.')}
                  </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleCreate} className="flex min-h-0 flex-1 flex-col">
                  <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain p-6 text-xs">
                    <div className="space-y-1">
                      <Label>
                        {tr('Subjek / Judul Tugas', 'Subject / Task Title')} <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder={tr('Contoh: Inspeksi rutin atau tindak lanjut klien', 'e.g. Monthly equipment check or client follow-up')}
                      />
                    </div>

                    {canAssignOnBehalf && (
                      <div className="space-y-1 rounded-xl border border-border bg-muted/30 p-3">
                        <Label>{tr('Atas Nama Atasan (Opsional)', 'On Behalf Of Upper (Optional)')}</Label>
                        <Select
                          value={newOnBehalfOf || '__self__'}
                          onValueChange={(v) => setNewOnBehalfOf(v === '__self__' ? '' : v)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={tr('Diri Sendiri', 'Myself')} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__self__">{tr('Diri Sendiri (Normal)', 'Myself (Normal)')}</SelectItem>
                            {employeeOptions
                              .filter((o) => onBehalfEmployeeIds.includes(o.value))
                              .map((o) => (
                                <SelectItem key={o.value} value={o.value}>
                                  {o.label}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                        <p className="text-[11px] text-muted-foreground">
                          {tr(
                            'Jika dipilih, tugas tercatat atas nama atasan tersebut dan persetujuan akhir tetap di atasan (termasuk jika Anda menugaskan ke diri sendiri).',
                            'When selected, the task is assigned on behalf of that upper and final approval stays with them (even if assigned to yourself).'
                          )}
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label>
                          {tr('Ditugaskan Kepada (Assignee)', 'Assignee')} <span className="text-destructive">*</span>
                        </Label>
                        <Select
                          value={newAssignee || '__none__'}
                          onValueChange={(v) => setNewAssignee(v === '__none__' ? '' : v)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={tr('Pilih Assignee', 'Select Assignee')} />
                          </SelectTrigger>
                          <SelectContent>
                            {employeeOptions.map((o) => (
                              <SelectItem key={o.value} value={o.value}>
                                {o.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label>{tr('CC / Pemantau (Opsional)', 'Watchers / CC (Optional)')}</Label>
                        <Select
                          value="__none__"
                          onValueChange={(val) => {
                            if (val && val !== '__none__' && !newWatchers.includes(val)) {
                              setNewWatchers((prev) => [...prev, val]);
                            }
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={tr('Tambah pemantau...', 'Add watcher...')} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">{tr('Tambah pemantau...', 'Add watcher...')}</SelectItem>
                            {employeeOptions
                              .filter((o) => o.value !== newAssignee && !newWatchers.includes(o.value))
                              .map((o) => (
                                <SelectItem key={o.value} value={o.value}>
                                  {o.label}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                        {newWatchers.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {newWatchers.map((wId) => {
                              const emp = employees.find((e) => e.id === wId);
                              return (
                                <Badge key={wId} variant="secondary" className="gap-1 text-[10px]">
                                  <span>{emp?.full_name || wId}</span>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-3.5 w-3.5 p-0 text-muted-foreground hover:text-destructive"
                                    onClick={() => setNewWatchers((prev) => prev.filter((id) => id !== wId))}
                                  >
                                    ×
                                  </Button>
                                </Badge>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="space-y-1">
                        <Label>{tr('Kategori', 'Category')}</Label>
                        <Select value={newCategory} onValueChange={setNewCategory}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="general">General</SelectItem>
                            <SelectItem value="technical">Technical / IT</SelectItem>
                            <SelectItem value="operations">Operations</SelectItem>
                            <SelectItem value="finance">Finance</SelectItem>
                            <SelectItem value="hr">HR</SelectItem>
                            <SelectItem value="safety">Safety / Compliance</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label>{tr('Routine', 'Routine')}</Label>
                        <Select value={newRouter} onValueChange={setNewRouter}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="adhoc">Adhoc</SelectItem>
                            <SelectItem value="daily">Daily</SelectItem>
                            <SelectItem value="weekly">Weekly</SelectItem>
                            <SelectItem value="monthly">Monthly</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label>{tr('Prioritas', 'Priority')}</Label>
                        <Select value={newPriority} onValueChange={(v) => setNewPriority(v as any)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="low">Low</SelectItem>
                            <SelectItem value="medium">Medium</SelectItem>
                            <SelectItem value="high">High</SelectItem>
                            <SelectItem value="urgent">Urgent</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label>
                          {tr('Tenggat Tanggal', 'Due Date')} <span className="text-destructive">*</span>
                        </Label>
                        <DatePicker value={newDueDate} onChange={setNewDueDate} />
                      </div>
                      <div className="space-y-1">
                        <Label>{tr('Jam', 'Due Time')}</Label>
                        <Input type="time" value={newDueTime} onChange={(e) => setNewDueTime(e.target.value)} />
                      </div>
                    </div>

                    {referenceFields.length > 0 && (
                      <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
                        <div className="text-[11px] font-bold text-foreground">
                          {tr('Referensi / Aset (Opsional)', 'Reference / Asset Details (Optional)')}
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {referenceFields.map((field) => (
                            <div key={field} className="space-y-1">
                              <Label className="text-[10px] text-muted-foreground">{field}</Label>
                              <Input
                                value={newRefMeta[field] || ''}
                                onChange={(e) => setNewRefMeta((prev) => ({ ...prev, [field]: e.target.value }))}
                                className="h-8 text-xs"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1">
                      <Label>{tr('Detail Tugas', 'Task Details')}</Label>
                      <Textarea rows={3} value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label>{tr('Catatan (Opsional)', 'Remarks (Optional)')}</Label>
                        <Input value={newRemarks} onChange={(e) => setNewRemarks(e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label>{tr('Lampiran', 'Attachments')}</Label>
                        <div className="flex items-center gap-2">
                          <Button type="button" variant="outline" size="sm" asChild>
                            <label className="cursor-pointer">
                              <Paperclip size={13} />
                              <span>{tr('Pilih Berkas', 'Choose Files')}</span>
                              <input
                                type="file"
                                multiple
                                className="hidden"
                                onChange={(e) => setNewFiles(Array.from(e.target.files || []))}
                              />
                            </label>
                          </Button>
                          {newFiles.length > 0 && (
                            <span className="truncate text-[11px] text-muted-foreground">
                              {newFiles.length} {tr('berkas dipilih', 'file(s)')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Collapsible Reminder & Escalation */}
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowReminders((v) => !v)}
                        className="h-auto w-full justify-between px-1 py-0.5 text-[11px] font-bold text-foreground hover:bg-transparent"
                      >
                        <span className="flex flex-wrap items-center gap-1.5 text-left">
                          <span>{tr('Pengingat & Eskalasi', 'Reminders & Escalation')}</span>
                          <span className="font-normal text-muted-foreground">
                            · {formatReminderSummary(newReminderMin, newAlert1Min, newAlert2Min, newWarningMin, tr)}
                          </span>
                        </span>
                        {showReminders ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </Button>
                      {showReminders && (
                        <div className="mt-3">
                          <ReminderScheduleEditor
                            rem={newReminderMin}
                            a1={newAlert1Min}
                            a2={newAlert2Min}
                            warn={newWarningMin}
                            onChangeRem={setNewReminderMin}
                            onChangeA1={setNewAlert1Min}
                            onChangeA2={setNewAlert2Min}
                            onChangeWarn={setNewWarningMin}
                            tr={tr}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <DialogFooter className="bg-muted/30">
                    <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                      {tr('Batal', 'Cancel')}
                    </Button>
                    <Button type="submit" disabled={creating}>
                      {creating ? tr('Menyimpan...', 'Submitting...') : tr('Kirim Tugas', 'Assign Task')}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            {/* Detail & Action Dialog */}
            <Dialog
              open={Boolean(detail || detailLoading)}
              onOpenChange={(open) => {
                if (!open) {
                  setDetail(null);
                  if (taskId) navigate(basePath);
                }
              }}
            >
              <DialogContent className="max-w-4xl p-0">
                {detailLoading || !detail ? (
                  <div className="p-8 text-center text-xs text-muted-foreground">
                    {tr('Memuat detail...', 'Loading details...')}
                  </div>
                ) : (
                  <>
                    <DialogHeader className="pr-12">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-muted-foreground">{detail.task.reference_no}</span>
                        <Badge variant={PRIORITY_VARIANT[detail.task.priority] || 'info'} className="text-[10px] uppercase">
                          {detail.task.priority}
                        </Badge>
                        <Badge variant={(STATUS_META[detail.task.status] || STATUS_META.open).variant} className="text-[10px]">
                          {tr(
                            (STATUS_META[detail.task.status] || STATUS_META.open).id,
                            (STATUS_META[detail.task.status] || STATUS_META.open).en
                          )}
                        </Badge>
                      </div>
                      <DialogTitle className="mt-1">{detail.task.title}</DialogTitle>
                      <DialogDescription>
                        {tr('Dari', 'From')}: <strong className="text-foreground">{detail.task.assignor_name || '-'}</strong>
                        {detail.task.created_by_id &&
                          detail.task.created_by_id !== detail.task.assignor_id &&
                          detail.task.created_by_name && (
                            <>
                              {' '}
                              <span className="text-muted-foreground">
                                ({tr('dicatat oleh', 'logged by')} {detail.task.created_by_name})
                              </span>
                            </>
                          )}{' '}
                        → {tr('Kepada', 'To')}: <strong className="text-foreground">{detail.task.assignee_name || '-'}</strong> ·{' '}
                        {tr('Tenggat', 'Due')}: <strong className="text-foreground">{detail.task.due_at}</strong>
                      </DialogDescription>
                    </DialogHeader>

                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6">
                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
                        {/* Left: Info + Actions */}
                        <div className="space-y-4 lg:col-span-3">
                          {detail.task.description && (
                            <div className="whitespace-pre-wrap rounded-xl border border-border bg-muted/30 p-3 text-xs text-foreground">
                              {detail.task.description}
                            </div>
                          )}

                          {Object.entries(detail.task.reference_meta || {}).filter(([, v]) => Boolean(v)).length > 0 && (
                            <div className="grid grid-cols-2 gap-2 rounded-xl border border-border p-3 text-xs">
                              {Object.entries(detail.task.reference_meta)
                                .filter(([, v]) => Boolean(v))
                                .map(([k, v]) => (
                                  <div key={k}>
                                    <div className="text-[10px] font-semibold text-muted-foreground">{k}</div>
                                    <div className="font-bold text-foreground">{String(v)}</div>
                                  </div>
                                ))}
                            </div>
                          )}

                          {detail.attachments.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-bold text-foreground">{tr('Lampiran', 'Attachments')}</div>
                              <div className="flex flex-wrap gap-1.5">
                                {detail.attachments.map((att) => (
                                  <Button key={att.id} type="button" variant="outline" size="sm" className="h-7 text-[11px]" asChild>
                                    <a
                                      href={`${att.url}?token=${encodeURIComponent(getToken() || '')}`}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      <Paperclip size={11} />
                                      {att.file_name}
                                    </a>
                                  </Button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Section C Approval Banner */}
                          {canApproveDetail && (
                            <div className="space-y-2.5 rounded-xl border-2 border-amber-500/40 bg-amber-500/10 p-4 text-xs">
                              <div className="font-bold text-amber-800 dark:text-amber-300">
                                {tr('Persetujuan Penyelesaian Tugas', 'Task Completion Approval')}
                              </div>
                              {detail.task.completion_remarks && (
                                <p className="text-amber-900/90 dark:text-amber-200/90">
                                  <strong>{tr('Catatan Penyelesaian', 'Completion Remarks')}:</strong> {detail.task.completion_remarks}
                                </p>
                              )}
                              <Input
                                value={approvalRemarks}
                                onChange={(e) => setApprovalRemarks(e.target.value)}
                                placeholder={tr('Catatan persetujuan / revisi...', 'Approval or revision remarks...')}
                                className="h-8 text-xs"
                              />
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={acting}
                                  onClick={() => handleApprove('approve')}
                                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                                >
                                  <CheckCircle2 size={14} />
                                  {tr('Setujui & Tutup', 'Approve & Close')}
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  disabled={acting}
                                  onClick={() => handleApprove('return')}
                                >
                                  <XCircle size={14} />
                                  {tr('Kembalikan ke Penerima', 'Return to Assignee')}
                                </Button>
                              </div>
                            </div>
                          )}

                          {/* Section B Actions (hidden once approved) */}
                          {detail.task.status !== 'approved' && (
                            <Card className="space-y-3 p-3.5 text-xs">
                              <Tabs value={actionTab} onValueChange={(v) => setActionTab(v as ActionTab)}>
                                <TabsList className="h-auto w-full flex-wrap justify-start">
                                  <TabsTrigger value="action" className="gap-1 text-[11px]">
                                    <CheckSquare size={12} />
                                    {tr('Tindakan', 'Take Action')}
                                  </TabsTrigger>
                                  <TabsTrigger value="handover" className="gap-1 text-[11px]">
                                    <ArrowRightLeft size={12} />
                                    {tr('Serah Terima', 'Handover')}
                                  </TabsTrigger>
                                  <TabsTrigger value="reschedule" className="gap-1 text-[11px]">
                                    <CalendarClock size={12} />
                                    {tr('Jadwal Ulang', 'Reschedule')}
                                  </TabsTrigger>
                                  <TabsTrigger value="close" className="gap-1 text-[11px]">
                                    <CheckCircle2 size={12} />
                                    {tr('Selesai & Tutup', 'Close Task')}
                                  </TabsTrigger>
                                </TabsList>
                              </Tabs>

                              {actionTab === 'action' && (
                                <form onSubmit={handleActionSubmit} className="space-y-2.5">
                                  <Select value={actionStatus} onValueChange={(v) => setActionStatus(v as any)}>
                                    <SelectTrigger className="h-8 text-xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="in_progress">{tr('Sedang Dikerjakan', 'In Progress')}</SelectItem>
                                      <SelectItem value="open">{tr('Terbuka', 'Open')}</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <Textarea
                                    rows={2}
                                    required
                                    value={actionNote}
                                    onChange={(e) => setActionNote(e.target.value)}
                                    placeholder={tr('Catat progres atau tindakan yang diambil...', 'Log progress or action taken...')}
                                  />
                                  <div className="flex items-center gap-2">
                                    <Button type="button" variant="outline" size="sm" asChild>
                                      <label className="cursor-pointer">
                                        <Paperclip size={12} />
                                        <span>{actionFile ? actionFile.name : tr('Lampiran', 'Attach File')}</span>
                                        <input
                                          type="file"
                                          className="hidden"
                                          onChange={(e) => setActionFile(e.target.files?.[0] || null)}
                                        />
                                      </label>
                                    </Button>
                                    <Button type="submit" size="sm" disabled={acting}>
                                      {tr('Simpan Progres', 'Save Action')}
                                    </Button>
                                  </div>
                                </form>
                              )}

                              {actionTab === 'handover' && (
                                <form onSubmit={handleHandoverSubmit} className="space-y-2.5">
                                  <Select
                                    value={handoverTo || '__none__'}
                                    onValueChange={(v) => setHandoverTo(v === '__none__' ? '' : v)}
                                  >
                                    <SelectTrigger className="h-8 text-xs">
                                      <SelectValue placeholder={tr('Pilih penerima berikutnya...', 'Select next assignee...')} />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="__none__">{tr('Pilih penerima berikutnya...', 'Select next assignee...')}</SelectItem>
                                      {employeeOptions.map((o) => (
                                        <SelectItem key={o.value} value={o.value}>
                                          {o.label}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                  <Textarea
                                    rows={2}
                                    required
                                    value={handoverReason}
                                    onChange={(e) => setHandoverReason(e.target.value)}
                                    placeholder={tr('Alasan / instruksi tindak lanjut...', 'Next action details / reason...')}
                                  />
                                  <div className="flex items-center gap-2">
                                    <Button type="button" variant="outline" size="sm" asChild>
                                      <label className="cursor-pointer">
                                        <Paperclip size={12} />
                                        <span>{handoverFile ? handoverFile.name : tr('Lampiran', 'Attach File')}</span>
                                        <input
                                          type="file"
                                          className="hidden"
                                          onChange={(e) => setHandoverFile(e.target.files?.[0] || null)}
                                        />
                                      </label>
                                    </Button>
                                    <Button type="submit" size="sm" disabled={acting}>
                                      {tr('Teruskan Tugas', 'Submit Handover')}
                                    </Button>
                                  </div>
                                </form>
                              )}

                              {actionTab === 'reschedule' && (
                                <form onSubmit={handleRescheduleSubmit} className="space-y-2.5">
                                  <div className="grid grid-cols-2 gap-2">
                                    <DatePicker value={reschedDate} onChange={setReschedDate} />
                                    <Input
                                      type="time"
                                      value={reschedTime}
                                      onChange={(e) => setReschedTime(e.target.value)}
                                    />
                                  </div>
                                  <Input
                                    value={reschedReason}
                                    onChange={(e) => setReschedReason(e.target.value)}
                                    placeholder={tr('Alasan penjadwalan ulang...', 'Reason for rescheduling...')}
                                    className="h-8 text-xs"
                                  />
                                  <ReminderScheduleEditor
                                    rem={reschedReminder}
                                    a1={reschedAlert1}
                                    a2={reschedAlert2}
                                    warn={reschedWarning}
                                    onChangeRem={setReschedReminder}
                                    onChangeA1={setReschedAlert1}
                                    onChangeA2={setReschedAlert2}
                                    onChangeWarn={setReschedWarning}
                                    tr={tr}
                                    compact
                                  />
                                  <Button type="submit" size="sm" disabled={acting}>
                                    {tr('Simpan Jadwal Baru', 'Update Schedule')}
                                  </Button>
                                </form>
                              )}

                              {actionTab === 'close' && (
                                <form onSubmit={handleCloseSubmit} className="space-y-2.5">
                                  <Textarea
                                    rows={2}
                                    required
                                    value={closeRemarks}
                                    onChange={(e) => setCloseRemarks(e.target.value)}
                                    placeholder={tr('Catatan hasil penyelesaian...', 'Completion remarks...')}
                                  />
                                  <Input
                                    value={closeNotifyEmail}
                                    onChange={(e) => setCloseNotifyEmail(e.target.value)}
                                    placeholder={tr('Email notifikasi (opsional, pisahkan koma)', 'Notify emails (optional, comma-separated)')}
                                    className="h-8 text-xs"
                                  />
                                  {closeNotifyEmail.trim() && (
                                    <Textarea
                                      rows={2}
                                      value={closeMailBody}
                                      onChange={(e) => setCloseMailBody(e.target.value)}
                                      placeholder={tr('Isi pesan email...', 'Email body...')}
                                    />
                                  )}
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Button type="button" variant="outline" size="sm" asChild>
                                      <label className="cursor-pointer">
                                        <Paperclip size={12} />
                                        <span>{closeFile ? closeFile.name : tr('Lampiran', 'Attach File')}</span>
                                        <input
                                          type="file"
                                          className="hidden"
                                          onChange={(e) => setCloseFile(e.target.files?.[0] || null)}
                                        />
                                      </label>
                                    </Button>
                                    <Button
                                      type="submit"
                                      size="sm"
                                      disabled={acting}
                                      className="bg-emerald-600 text-white hover:bg-emerald-700"
                                    >
                                      {tr('Selesaikan & Ajukan Persetujuan', 'Close & Submit for Approval')}
                                    </Button>
                                  </div>
                                </form>
                              )}
                            </Card>
                          )}
                        </div>

                        {/* Right: Timeline / History */}
                        <div className="rounded-xl border border-border bg-muted/30 p-3.5 lg:col-span-2">
                          <div className="mb-3 text-xs font-bold text-foreground">{tr('Riwayat Aktivitas', 'Activity History')}</div>
                          <div className="space-y-3">
                            {detail.activities.map((act) => {
                              const lbl = ACTION_LABEL[act.action_type] || { id: act.action_type, en: act.action_type };
                              return (
                                <div key={act.id} className="relative border-l-2 border-border pl-3 text-[11px]">
                                  <span className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-primary" />
                                  <div className="font-bold text-foreground">{tr(lbl.id, lbl.en)}</div>
                                  <div className="text-[10px] text-muted-foreground">
                                    {act.actor_name} · {String(act.created_at || '').replace('T', ' ').slice(0, 16)}
                                  </div>
                                  {act.note && <p className="mt-0.5 text-muted-foreground">{act.note}</p>}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </DialogContent>
            </Dialog>
          </>
        )}
      </div>
    </EssSubpageShell>
  );
};
