import React, { useEffect, useMemo, useState } from 'react';
import { Paperclip } from 'lucide-react';
import { apiFetch, getToken } from '../../api';
import { downloadTaskReportPdf } from '../../utils/taskReportPdf';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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

interface ClassicTmsViewProps {
  tasks: any[];
  loading: boolean;
  counts: { inbox: number; assigned: number; approvals: number; results: number; overdue: number; total: number };
  employees: any[];
  referenceFields: string[];
  companyName: string;
  nextReferenceNo: string;
  selectedTaskId?: string;
  onNavigateTask: (taskId: string | null) => void;
  user: any;
  tab: 'inbox' | 'assigned' | 'approvals' | 'results' | 'all';
  setTab: (tab: 'inbox' | 'assigned' | 'approvals' | 'results' | 'all') => void;
  onRefresh: () => Promise<void>;
  flash: (type: 'ok' | 'err', text: string) => void;
  uploadAttachment: (taskId: string, file: File, activityId?: string) => Promise<void>;
}

const todayISO = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const nowTime = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

const toDhm = (totalMin: number) => {
  const m = Math.max(0, Math.round(totalMin || 0));
  const days = Math.floor(m / 1440);
  const hours = Math.floor((m % 1440) / 60);
  const mins = m % 60;
  return { days, hours, mins };
};

const fromDhm = (d: number, h: number, m: number) => Math.max(0, d * 1440 + h * 60 + m);

const DhmRow: React.FC<{
  label: string;
  minutes: number;
  disabled?: boolean;
  onChange: (minutes: number) => void;
}> = ({ label, minutes, disabled, onChange }) => {
  const { days, hours, mins } = toDhm(minutes);
  return (
    <div className="grid grid-cols-12 items-center gap-2 border-b border-border py-1.5 text-[11px] last:border-b-0">
      <div className="col-span-4 font-semibold text-foreground">
        {label} <span className="text-destructive">***</span>
      </div>
      <div className="col-span-2 flex items-center gap-1">
        <Input
          type="number"
          min={0}
          disabled={disabled}
          value={days}
          onChange={(e) => onChange(fromDhm(Number(e.target.value) || 0, hours, mins))}
          className="h-7 px-1.5 text-xs"
        />
        <span className="text-[10px] text-muted-foreground">Days</span>
      </div>
      <div className="col-span-3 flex items-center gap-1">
        <Input
          type="number"
          min={0}
          max={23}
          disabled={disabled}
          value={hours}
          onChange={(e) => onChange(fromDhm(days, Number(e.target.value) || 0, mins))}
          className="h-7 px-1.5 text-xs"
        />
        <span className="text-[10px] text-muted-foreground">Hours</span>
      </div>
      <div className="col-span-3 flex items-center gap-1">
        <Input
          type="number"
          min={0}
          max={59}
          disabled={disabled}
          value={mins}
          onChange={(e) => onChange(fromDhm(days, hours, Number(e.target.value) || 0))}
          className="h-7 px-1.5 text-xs"
        />
        <span className="text-[10px] text-muted-foreground">Min</span>
      </div>
    </div>
  );
};

export const ClassicTmsView: React.FC<ClassicTmsViewProps> = ({
  tasks,
  loading,
  counts,
  employees,
  referenceFields,
  companyName,
  nextReferenceNo,
  selectedTaskId,
  onNavigateTask,
  user,
  tab,
  setTab,
  onRefresh,
  flash,
  uploadAttachment,
}) => {
  const [classicMode, setClassicMode] = useState<'new' | 'list' | 'detail'>('new');
  const [submitting, setSubmitting] = useState(false);

  // Section A state
  const [aRemarks, setARemarks] = useState('NA');
  const [assigneeId, setAssigneeId] = useState(employees[0]?.id || '');
  const [ccId, setCcId] = useState('');
  const [bccId, setBccId] = useState('');
  const [a2Remarks, setA2Remarks] = useState('NA');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<string>('general');
  const [routerType, setRouterType] = useState<string>('adhoc');
  const [detailText, setDetailText] = useState('');
  const [a3Remarks, setA3Remarks] = useState('NA');
  const [refMeta, setRefMeta] = useState<Record<string, string>>({});
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [dueDate, setDueDate] = useState(todayISO());
  const [dueTime, setDueTime] = useState('18:00');
  const [a4Remarks, setA4Remarks] = useState('NA');
  const [aFiles, setAFiles] = useState<File[]>([]);
  const [remMin, setRemMin] = useState(30);
  const [alert1Min, setAlert1Min] = useState(30);
  const [alert2Min, setAlert2Min] = useState(45);
  const [warnMin, setWarnMin] = useState(60);

  // Selected Task for Section B & C
  const [selected, setSelected] = useState<{ task: any; activities: any[]; attachments: any[] } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  // B1 Take Action
  const [b1Status, setB1Status] = useState<'in_progress' | 'open'>('in_progress');
  const [b1Note, setB1Note] = useState('');
  const [b1File, setB1File] = useState<File | null>(null);

  // B2 Next Action
  const [b2NextBy, setB2NextBy] = useState('');
  const [b2Reason, setB2Reason] = useState('');
  const [b2Status, setB2Status] = useState<'in_progress' | 'open'>('in_progress');
  const [b2File, setB2File] = useState<File | null>(null);

  // B3 + B4 Reschedule & Reminders
  const [b3Date, setB3Date] = useState(todayISO());
  const [b3Time, setB3Time] = useState('18:00');
  const [b4Rem, setB4Rem] = useState(30);
  const [b4Alert1, setB4Alert1] = useState(30);
  const [b4Alert2, setB4Alert2] = useState(45);
  const [b4Warn, setB4Warn] = useState(60);

  // B5 Close
  const [b5Remarks, setB5Remarks] = useState('NA');
  const [b5MailBody, setB5MailBody] = useState('');
  const [b5GmailTo, setB5GmailTo] = useState('');
  const [b5File, setB5File] = useState<File | null>(null);

  // C Approval
  const [cRemarks, setCRemarks] = useState('');

  const empOptions = useMemo(
    () =>
      employees.map((e) => ({
        value: e.id,
        label: `${e.nik ? `${e.nik} - ` : ''}${e.full_name}`,
      })),
    [employees]
  );

  const currentEmp = employees.find((e) => e.id === user?.employeeId);
  const selectedAssignee = employees.find((e) => e.id === assigneeId);

  const resetNewForm = () => {
    setSelected(null);
    setARemarks('NA');
    setAssigneeId(employees[0]?.id || '');
    setCcId('');
    setBccId('');
    setA2Remarks('NA');
    setSubject('');
    setCategory('general');
    setRouterType('adhoc');
    setDetailText('');
    setA3Remarks('NA');
    setRefMeta({});
    setPriority('medium');
    setDueDate(todayISO());
    setDueTime('18:00');
    setA4Remarks('NA');
    setAFiles([]);
    setRemMin(30);
    setAlert1Min(30);
    setAlert2Min(45);
    setWarnMin(60);
    setShowHistory(false);
  };

  const openTask = async (taskId: string) => {
    setClassicMode('detail');
    setDetailLoading(true);
    try {
      const res = await apiFetch(`/tasks/${taskId}`);
      setSelected(res);
      const t = res.task;
      const [dPart, tPart] = String(t.due_at || '').split(' ');
      setSubject(t.title || '');
      setDetailText(t.description || '');
      setCategory(t.category || 'general');
      setRouterType(t.router || 'adhoc');
      setPriority(t.priority || 'medium');
      setAssigneeId(t.assignee_id || '');
      setCcId(t.watchers?.[0] || '');
      setBccId(t.watchers?.[1] || '');
      setRefMeta(t.reference_meta || {});
      setDueDate(dPart || todayISO());
      setDueTime(tPart || '18:00');
      setARemarks(t.remarks || 'NA');
      setRemMin(Number(t.reminder_minutes ?? 30));
      setAlert1Min(Number(t.alert1_minutes ?? 30));
      setAlert2Min(Number(t.alert2_minutes ?? 45));
      setWarnMin(Number(t.warning_minutes ?? 60));

      setB3Date(dPart || todayISO());
      setB3Time(tPart || '18:00');
      setB4Rem(Number(t.reminder_minutes ?? 30));
      setB4Alert1(Number(t.alert1_minutes ?? 30));
      setB4Alert2(Number(t.alert2_minutes ?? 45));
      setB4Warn(Number(t.warning_minutes ?? 60));
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    if (selectedTaskId) {
      if (selected?.task?.id !== selectedTaskId || classicMode !== 'detail') {
        openTask(selectedTaskId);
      }
    } else {
      setSelected(null);
      if (classicMode === 'detail') {
        setClassicMode('list');
      }
    }
  }, [selectedTaskId]);

  const handleSectionASubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !assigneeId || !dueDate) {
      flash('err', 'Subject, Assignee Code/Name, and Due Date are required.');
      return;
    }
    setSubmitting(true);
    try {
      const watchers = [ccId, bccId].filter(Boolean);
      const created = await apiFetch('/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: subject.trim(),
          description: detailText.trim(),
          category,
          router: routerType,
          priority,
          assignee_id: assigneeId,
          watchers,
          reference_meta: refMeta,
          due_at: `${dueDate} ${dueTime || '18:00'}`,
          reminder_minutes: remMin,
          alert1_minutes: alert1Min,
          alert2_minutes: alert2Min,
          warning_minutes: warnMin,
          remarks: [aRemarks, a2Remarks, a3Remarks, a4Remarks].filter((r) => r && r !== 'NA').join(' | '),
        }),
      });
      for (const f of aFiles) {
        await uploadAttachment(created.id, f);
      }
      flash('ok', `Submitted ${created.reference_no}`);
      setSubject('');
      setDetailText('');
      setRefMeta({});
      setAFiles([]);
      setClassicMode('list');
      setTab('assigned');
      await onRefresh();
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const runTaskPost = async (url: string, payload: any, file?: File | null, msg = 'Updated') => {
    if (!selected) return;
    setSubmitting(true);
    try {
      const res = await apiFetch(url, { method: 'POST', body: JSON.stringify(payload) });
      if (file) await uploadAttachment(selected.task.id, file, res.activity_id);
      flash('ok', msg);
      await Promise.all([openTask(selected.task.id), onRefresh()]);
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-3 font-sans text-xs">
      {/* Classic Legacy Navigation Bar (hidden when inspecting a single task URL) */}
      {classicMode !== 'detail' ? (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-muted/40 p-1.5">
          <Button
            type="button"
            size="sm"
            variant={classicMode === 'new' ? 'default' : 'outline'}
            onClick={() => {
              resetNewForm();
              setClassicMode('new');
              if (selectedTaskId) onNavigateTask(null);
            }}
            className="h-8 text-[11px]"
          >
            Task New Assignment
          </Button>
          <Button
            type="button"
            size="sm"
            variant={classicMode === 'list' && tab === 'inbox' ? 'default' : 'outline'}
            onClick={() => {
              setTab('inbox');
              setClassicMode('list');
              if (selectedTaskId) onNavigateTask(null);
            }}
            className="h-8 text-[11px]"
          >
            Task Outstanding ({counts.inbox})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={classicMode === 'list' && tab === 'assigned' ? 'default' : 'outline'}
            onClick={() => {
              setTab('assigned');
              setClassicMode('list');
              if (selectedTaskId) onNavigateTask(null);
            }}
            className="h-8 text-[11px]"
          >
            Task Outstanding Assignor ({counts.assigned})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={classicMode === 'list' && tab === 'results' ? 'default' : 'outline'}
            onClick={() => {
              setTab('results');
              setClassicMode('list');
              if (selectedTaskId) onNavigateTask(null);
            }}
            className="h-8 text-[11px]"
          >
            Inbox ({counts.results})
          </Button>
        </div>
      ) : (
        <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 px-3 py-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setSelected(null);
              setClassicMode('list');
              onNavigateTask(null);
            }}
            className="h-8 text-[11px]"
          >
            ← Back to List
          </Button>
          {selected && (
            <div className="font-mono text-[11px] font-bold text-muted-foreground">
              {selected.task.reference_no} · <span className="uppercase text-foreground">{selected.task.status}</span>
            </div>
          )}
        </div>
      )}

      {/* Detail skeleton while opening a task */}
      {classicMode === 'detail' && detailLoading && (
        <div className="space-y-4">
          <Card className="animate-pulse space-y-3 p-4">
            <div className="h-5 w-64 rounded bg-muted" />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
              <div className="h-9 rounded bg-muted/60" />
              <div className="h-9 rounded bg-muted/60" />
              <div className="h-9 rounded bg-muted/60" />
              <div className="h-9 rounded bg-muted/60" />
            </div>
            <div className="h-24 rounded bg-muted/60" />
          </Card>
          <Card className="animate-pulse space-y-3 p-4">
            <div className="h-5 w-56 rounded bg-muted" />
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <div className="h-36 rounded bg-muted/60" />
              <div className="h-36 rounded bg-muted/60" />
            </div>
          </Card>
        </div>
      )}

      {/* SECTION A + B + C: Shown together in both Task New Assignment and Open Task */}
      {(classicMode === 'new' || (classicMode === 'detail' && !detailLoading && selected)) && (() => {
        const isDetail = classicMode === 'detail' && Boolean(selected);
        const activeTask = selected?.task;
        const bDisabled = !isDetail || activeTask?.status === 'approved' || submitting;
        return (
          <div className="space-y-4">
            <Card className="p-4">
              <form onSubmit={handleSectionASubmit} className="space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <div className="text-sm font-black uppercase text-foreground">
                    Section : A Task Details {isDetail ? `| ${activeTask.reference_no}` : ''}
                  </div>
                  {isDetail && (
                    <div className="flex gap-2">
                      {activeTask?.status === 'approved' && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            downloadTaskReportPdf({
                              companyName,
                              task: activeTask,
                              activities: selected?.activities || [],
                              attachments: selected?.attachments || [],
                            })
                          }
                          className="h-7 text-[11px]"
                        >
                          Download PDF Report
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setShowHistory((v) => !v)}
                        className="h-7 text-[11px]"
                      >
                        History ({selected!.activities.length})
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelected(null);
                          setClassicMode('list');
                          onNavigateTask(null);
                        }}
                        className="h-7 text-[11px]"
                      >
                        Back to List
                      </Button>
                    </div>
                  )}
                </div>

                <fieldset disabled={isDetail} className="space-y-3 disabled:opacity-90">
                  {/* A1 */}
                  <fieldset className="rounded-xl border border-border p-3">
                    <legend className="px-1.5 text-xs font-bold text-foreground">A1 TMS Reference</legend>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Reference Number ***</Label>
                        <Input
                          readOnly
                          value={isDetail ? activeTask.reference_no : nextReferenceNo}
                          className="h-8 bg-muted/50 font-mono text-[11px] font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Date ***</Label>
                        <Input
                          readOnly
                          value={isDetail ? String(activeTask.created_at || todayISO()).slice(0, 10) : todayISO()}
                          className="h-8 bg-muted/50 text-[11px]"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Time ***</Label>
                        <Input
                          readOnly
                          value={isDetail ? String(activeTask.created_at || nowTime()).slice(11, 16) || nowTime() : nowTime()}
                          className="h-8 bg-muted/50 text-[11px]"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Remarks</Label>
                        <Input value={aRemarks} onChange={(e) => setARemarks(e.target.value)} className="h-8 text-[11px]" />
                      </div>
                    </div>
                  </fieldset>

                  {/* A2 */}
                  <fieldset className="space-y-2 rounded-xl border border-border p-3">
                    <legend className="px-1.5 text-xs font-bold text-foreground">A2 TMS Assignor / Assignee Details</legend>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">*** Assignor Code / Name</Label>
                        <Input
                          readOnly
                          disabled
                          value={`${currentEmp?.nik ? `${currentEmp.nik} - ` : ''}${currentEmp?.full_name || user?.name || ''}`}
                          className="h-8 bg-muted/50 text-[11px]"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Company</Label>
                        <Input readOnly disabled value={companyName} className="h-8 bg-muted/50 text-[11px]" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Department</Label>
                        <Input readOnly disabled value={currentEmp?.department_name || '-'} className="h-8 bg-muted/50 text-[11px]" />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">*** Assignee Code / Name</Label>
                        <Select
                          disabled={isDetail}
                          value={assigneeId || '__none__'}
                          onValueChange={(v) => setAssigneeId(v === '__none__' ? '' : v)}
                        >
                          <SelectTrigger className="h-8 text-[11px]">
                            <SelectValue placeholder="select" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">select</SelectItem>
                            {empOptions.map((o) => (
                              <SelectItem key={o.value} value={o.value}>
                                {o.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Company</Label>
                        <Input readOnly disabled value={companyName} className="h-8 bg-muted/50 text-[11px]" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Department</Label>
                        <Input readOnly disabled value={selectedAssignee?.department_name || '-'} className="h-8 bg-muted/50 text-[11px]" />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">CC to</Label>
                        <Select
                          disabled={isDetail}
                          value={ccId || '__none__'}
                          onValueChange={(v) => setCcId(v === '__none__' ? '' : v)}
                        >
                          <SelectTrigger className="h-8 text-[11px]">
                            <SelectValue placeholder="Select..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">Select...</SelectItem>
                            {empOptions.map((o) => (
                              <SelectItem key={o.value} value={o.value}>
                                {o.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">BCC To</Label>
                        <Select
                          disabled={isDetail}
                          value={bccId || '__none__'}
                          onValueChange={(v) => setBccId(v === '__none__' ? '' : v)}
                        >
                          <SelectTrigger className="h-8 text-[11px]">
                            <SelectValue placeholder="Select..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">Select...</SelectItem>
                            {empOptions.map((o) => (
                              <SelectItem key={o.value} value={o.value}>
                                {o.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Remarks</Label>
                        <Input value={a2Remarks} onChange={(e) => setA2Remarks(e.target.value)} className="h-8 text-[11px]" />
                      </div>
                    </div>
                  </fieldset>

                  {/* A3 */}
                  <fieldset className="space-y-2 rounded-xl border border-border p-3">
                    <legend className="px-1.5 text-xs font-bold text-foreground">A3 TMS Details</legend>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Subject ***</Label>
                        <Input value={subject} onChange={(e) => setSubject(e.target.value)} className="h-8 text-[11px]" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Category</Label>
                        <Select disabled={isDetail} value={category} onValueChange={setCategory}>
                          <SelectTrigger className="h-8 text-[11px]">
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
                        <Label className="text-[10px] text-muted-foreground">Routine</Label>
                        <Select disabled={isDetail} value={routerType} onValueChange={setRouterType}>
                          <SelectTrigger className="h-8 text-[11px]">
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
                    </div>
                    {referenceFields.length > 0 && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                        {referenceFields.map((field) => (
                          <div key={field} className="space-y-1">
                            <Label className="text-[10px] text-muted-foreground">{field}</Label>
                            <Input
                              value={refMeta[field] || ''}
                              onChange={(e) => setRefMeta((p) => ({ ...p, [field]: e.target.value }))}
                              placeholder="NA"
                              className="h-8 text-[11px]"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="space-y-1">
                      <Label className="text-[10px] text-muted-foreground">Detail ***</Label>
                      <Textarea rows={2} value={detailText} onChange={(e) => setDetailText(e.target.value)} className="text-[11px]" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] text-muted-foreground">Remarks</Label>
                      <Input value={a3Remarks} onChange={(e) => setA3Remarks(e.target.value)} className="h-8 text-[11px]" />
                    </div>
                  </fieldset>

                  {/* A4 */}
                  <fieldset className="space-y-2 rounded-xl border border-border p-3">
                    <legend className="px-1.5 text-xs font-bold text-foreground">A4 TMS Schedule</legend>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Priority ***</Label>
                        <Select disabled={isDetail} value={priority} onValueChange={(v) => setPriority(v as any)}>
                          <SelectTrigger className="h-8 text-[11px]">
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
                        <Label className="text-[10px] text-muted-foreground">To be completed on date ***</Label>
                        <DatePicker disabled={isDetail} value={dueDate} onChange={setDueDate} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">To be completed on time ***</Label>
                        <Input type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} className="h-9 text-[11px]" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-muted-foreground">Attachment</Label>
                        <div className="flex items-center gap-2">
                          <Button type="button" variant="outline" size="sm" disabled={isDetail} asChild>
                            <label className={isDetail ? 'pointer-events-none opacity-50' : 'cursor-pointer'}>
                              <Paperclip size={12} />
                              <span>{aFiles.length > 0 ? `${aFiles.length} file(s)` : 'Choose Files'}</span>
                              <input
                                type="file"
                                multiple
                                disabled={isDetail}
                                className="hidden"
                                onChange={(e) => setAFiles(Array.from(e.target.files || []))}
                              />
                            </label>
                          </Button>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] text-muted-foreground">Remarks</Label>
                      <Input value={a4Remarks} onChange={(e) => setA4Remarks(e.target.value)} className="h-8 text-[11px]" />
                    </div>
                  </fieldset>

                  {/* A5 */}
                  <fieldset className="rounded-xl border border-border p-3">
                    <legend className="px-1.5 text-xs font-bold text-foreground">A5 Reminder & Alert</legend>
                    <DhmRow label="Reminder" minutes={remMin} disabled={isDetail} onChange={setRemMin} />
                    <DhmRow label="Alert 1" minutes={alert1Min} disabled={isDetail} onChange={setAlert1Min} />
                    <DhmRow label="Alert 2" minutes={alert2Min} disabled={isDetail} onChange={setAlert2Min} />
                    <DhmRow label="Warning" minutes={warnMin} disabled={isDetail} onChange={setWarnMin} />
                  </fieldset>
                </fieldset>

                {!isDetail && (
                  <div className="flex gap-2">
                    <Button type="submit" size="sm" disabled={submitting}>
                      Submit
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setClassicMode('list')}>
                      Cancel
                    </Button>
                  </div>
                )}
              </form>
            </Card>

            {/* SECTION B & C: Always visible below Section A */}
            <Card className="space-y-3 p-4">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <div className="text-sm font-black uppercase text-foreground">
                  Section : B Action Details {isDetail ? `| ${activeTask.reference_no}` : ''}
                </div>
                {isDetail && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowHistory((v) => !v)}
                    className="h-7 text-[11px]"
                  >
                    History ({selected!.activities.length})
                  </Button>
                )}
              </div>

              {isDetail && showHistory && (
                <div className="space-y-1.5 rounded-xl border border-border bg-muted/30 p-3">
                  <div className="font-bold text-foreground">History</div>
                  {selected!.activities.map((a) => (
                    <div key={a.id} className="text-[11px] text-muted-foreground">
                      [{String(a.created_at).slice(0, 16)}] <strong className="text-foreground">{a.actor_name}</strong> ({a.action_type}): {a.note}
                    </div>
                  ))}
                </div>
              )}

              {isDetail && selected!.attachments.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-bold text-foreground">Attachments:</span>
                  {selected!.attachments.map((att) => (
                    <Button key={att.id} type="button" variant="link" size="sm" className="h-auto p-0 text-[11px]" asChild>
                      <a
                        href={`${att.url}?token=${encodeURIComponent(getToken() || '')}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {att.file_name}
                      </a>
                    </Button>
                  ))}
                </div>
              )}

              <div className={`grid grid-cols-1 gap-3 lg:grid-cols-2 ${!isDetail ? 'opacity-60' : ''}`}>
                {/* B1 Take Action */}
                <fieldset disabled={bDisabled} className="space-y-2 rounded-xl border border-border p-3">
                  <legend className="px-1.5 text-xs font-bold text-foreground">B1 Take Action</legend>
                  <Select disabled={bDisabled} value={b1Status} onValueChange={(v) => setB1Status(v as any)}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="open">Open</SelectItem>
                    </SelectContent>
                  </Select>
                  <Textarea rows={2} value={b1Note} onChange={(e) => setB1Note(e.target.value)} placeholder="Action remarks..." className="text-xs" />
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" disabled={bDisabled} asChild>
                      <label className={bDisabled ? 'pointer-events-none opacity-50' : 'cursor-pointer'}>
                        <Paperclip size={12} />
                        <span>{b1File ? b1File.name : 'Attach File'}</span>
                        <input
                          type="file"
                          disabled={bDisabled}
                          className="hidden"
                          onChange={(e) => setB1File(e.target.files?.[0] || null)}
                        />
                      </label>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={bDisabled}
                      onClick={() => activeTask && runTaskPost(`/tasks/${activeTask.id}/action`, { status: b1Status, note: b1Note }, b1File, 'B1 Action submitted')}
                    >
                      Submit
                    </Button>
                  </div>
                </fieldset>

                {/* B2 Next Action */}
                <fieldset disabled={bDisabled} className="space-y-2 rounded-xl border border-border p-3">
                  <legend className="px-1.5 text-xs font-bold text-foreground">B2 Next Action to be Taken</legend>
                  <div className="text-[11px] text-muted-foreground">
                    Reference No: <strong className="text-foreground">{isDetail ? activeTask.reference_no : nextReferenceNo}</strong> | Task Detail:{' '}
                    <strong className="text-foreground">{isDetail ? activeTask.title : subject || '-'}</strong>
                  </div>
                  <Select
                    disabled={bDisabled}
                    value={b2NextBy || '__none__'}
                    onValueChange={(v) => setB2NextBy(v === '__none__' ? '' : v)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Select...</SelectItem>
                      {empOptions.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Textarea rows={2} value={b2Reason} onChange={(e) => setB2Reason(e.target.value)} placeholder="Next Action Details to be taken / Reason***" className="text-xs" />
                  <Select disabled={bDisabled} value={b2Status} onValueChange={(v) => setB2Status(v as any)}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="open">Open</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" disabled={bDisabled} asChild>
                      <label className={bDisabled ? 'pointer-events-none opacity-50' : 'cursor-pointer'}>
                        <Paperclip size={12} />
                        <span>{b2File ? b2File.name : 'Attach File'}</span>
                        <input
                          type="file"
                          disabled={bDisabled}
                          className="hidden"
                          onChange={(e) => setB2File(e.target.files?.[0] || null)}
                        />
                      </label>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={bDisabled}
                      onClick={() => activeTask && runTaskPost(`/tasks/${activeTask.id}/handover`, { next_assignee_id: b2NextBy, reason: b2Reason, status: b2Status }, b2File, 'B2 Next Action submitted')}
                    >
                      Submit
                    </Button>
                  </div>
                </fieldset>

                {/* B3 + B4 Reschedule & Reminder */}
                <fieldset disabled={bDisabled} className="space-y-2 rounded-xl border border-border p-3">
                  <legend className="px-1.5 text-xs font-bold text-foreground">B3 Reschedule & B4 Reminder & Alert</legend>
                  <div className="grid grid-cols-2 gap-2">
                    <DatePicker disabled={bDisabled} value={b3Date} onChange={setB3Date} />
                    <Input type="time" value={b3Time} onChange={(e) => setB3Time(e.target.value)} />
                  </div>
                  <DhmRow label="Reminder" minutes={b4Rem} disabled={bDisabled} onChange={setB4Rem} />
                  <DhmRow label="Alert 1" minutes={b4Alert1} disabled={bDisabled} onChange={setB4Alert1} />
                  <DhmRow label="Alert 2" minutes={b4Alert2} disabled={bDisabled} onChange={setB4Alert2} />
                  <DhmRow label="Warning" minutes={b4Warn} disabled={bDisabled} onChange={setB4Warn} />
                  <Button
                    type="button"
                    size="sm"
                    disabled={bDisabled}
                    onClick={() =>
                      activeTask &&
                      runTaskPost(
                        `/tasks/${activeTask.id}/reschedule`,
                        {
                          due_at: `${b3Date} ${b3Time || '18:00'}`,
                          reminder_minutes: b4Rem,
                          alert1_minutes: b4Alert1,
                          alert2_minutes: b4Alert2,
                          warning_minutes: b4Warn,
                        },
                        null,
                        'B3/B4 Rescheduled'
                      )
                    }
                  >
                    Submit
                  </Button>
                </fieldset>

                {/* B5 Close */}
                <fieldset disabled={bDisabled} className="space-y-2 rounded-xl border border-border p-3">
                  <legend className="px-1.5 text-xs font-bold text-foreground">B5 TMS Close</legend>
                  <div className="text-[11px] text-muted-foreground">
                    Completed By ***: <strong className="text-foreground">{currentEmp?.full_name || user?.name}</strong> | Date: {todayISO()} {nowTime()}
                  </div>
                  <Textarea rows={2} value={b5Remarks} onChange={(e) => setB5Remarks(e.target.value)} placeholder="Remarks ***" className="text-xs" />
                  <Input value={b5GmailTo} onChange={(e) => setB5GmailTo(e.target.value)} placeholder="Mail / Gmail to (comma-separated)..." className="h-8 text-xs" />
                  <Textarea rows={2} value={b5MailBody} onChange={(e) => setB5MailBody(e.target.value)} placeholder="Mail Body: Enter your queries" className="text-xs" />
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" disabled={bDisabled} asChild>
                      <label className={bDisabled ? 'pointer-events-none opacity-50' : 'cursor-pointer'}>
                        <Paperclip size={12} />
                        <span>{b5File ? b5File.name : 'Attach File'}</span>
                        <input
                          type="file"
                          disabled={bDisabled}
                          className="hidden"
                          onChange={(e) => setB5File(e.target.files?.[0] || null)}
                        />
                      </label>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={bDisabled}
                      className="bg-emerald-600 text-white hover:bg-emerald-700"
                      onClick={() =>
                        activeTask &&
                        runTaskPost(
                          `/tasks/${activeTask.id}/close`,
                          {
                            remarks: b5Remarks,
                            notify_emails: b5GmailTo.split(',').map((s) => s.trim()).filter(Boolean),
                            mail_body: b5MailBody,
                          },
                          b5File,
                          'B5 Closed / Sent for Approval'
                        )
                      }
                    >
                      Close
                    </Button>
                  </div>
                </fieldset>
              </div>
            </Card>

            {/* SECTION C: Standalone Approval Details */}
            <Card className={`space-y-3 p-4 ${!isDetail ? 'opacity-60' : ''}`}>
              <div className="border-b border-border pb-2 text-sm font-black uppercase text-foreground">
                Section : C Approval Details {isDetail ? `| ${activeTask.reference_no}` : ''}
              </div>
              <fieldset className="space-y-2 rounded-xl border border-border p-3">
                <legend className="px-1.5 text-xs font-bold text-foreground">C Approval</legend>
                <div className="grid grid-cols-1 gap-2 text-[11px] text-muted-foreground sm:grid-cols-4">
                  <div>Reference No: <strong className="text-foreground">{isDetail ? activeTask.reference_no : nextReferenceNo}</strong></div>
                  <div>Task Detail: <strong className="text-foreground">{isDetail ? activeTask.title : subject || '-'}</strong></div>
                  <div>Date / Time: <strong className="text-foreground">{todayISO()} {nowTime()}</strong></div>
                  <div>Status: <strong className="uppercase text-foreground">{isDetail ? activeTask.status : 'NEW'}</strong></div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Input
                    disabled={!isDetail || activeTask?.status !== 'pending_approval'}
                    value={cRemarks}
                    onChange={(e) => setCRemarks(e.target.value)}
                    placeholder="Approval remarks..."
                    className="h-8 flex-1 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={!isDetail || activeTask?.status !== 'pending_approval' || submitting}
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                    onClick={() => activeTask && runTaskPost(`/tasks/${activeTask.id}/approve`, { decision: 'approve', remarks: cRemarks }, null, 'Section C Approved')}
                  >
                    Approve
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={!isDetail || activeTask?.status !== 'pending_approval' || submitting}
                    onClick={() => activeTask && runTaskPost(`/tasks/${activeTask.id}/approve`, { decision: 'return', remarks: cRemarks }, null, 'Returned to Assignee')}
                  >
                    Return
                  </Button>
                  {isDetail && activeTask?.status === 'approved' && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() =>
                        downloadTaskReportPdf({
                          companyName,
                          task: activeTask,
                          activities: selected?.activities || [],
                          attachments: selected?.attachments || [],
                        })
                      }
                    >
                      Download PDF Report
                    </Button>
                  )}
                </div>
              </fieldset>
            </Card>
          </div>
        );
      })()}

      {/* CLASSIC TABLE LIST */}
      {classicMode === 'list' && (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference No</TableHead>
                <TableHead>Subject / Task Detail</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Assignor</TableHead>
                <TableHead>Assignee</TableHead>
                <TableHead>Due Date/Time</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={`skel-${idx}`} className="animate-pulse">
                    <TableCell><div className="h-3.5 w-28 rounded bg-muted" /></TableCell>
                    <TableCell><div className="h-3.5 w-48 rounded bg-muted" /></TableCell>
                    <TableCell><div className="h-3.5 w-16 rounded bg-muted" /></TableCell>
                    <TableCell><div className="h-3.5 w-14 rounded bg-muted" /></TableCell>
                    <TableCell><div className="h-3.5 w-24 rounded bg-muted" /></TableCell>
                    <TableCell><div className="h-3.5 w-24 rounded bg-muted" /></TableCell>
                    <TableCell><div className="h-3.5 w-24 rounded bg-muted" /></TableCell>
                    <TableCell><div className="h-3.5 w-20 rounded bg-muted" /></TableCell>
                    <TableCell><div className="h-6 w-12 rounded bg-muted" /></TableCell>
                  </TableRow>
                ))
              ) : tasks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="p-6 text-center text-muted-foreground">
                    No records found.
                  </TableCell>
                </TableRow>
              ) : (
                tasks.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-mono font-bold">{t.reference_no}</TableCell>
                    <TableCell className="font-semibold">{t.title}</TableCell>
                    <TableCell className="uppercase">{t.category}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          t.priority === 'urgent'
                            ? 'destructive'
                            : t.priority === 'high'
                            ? 'warning'
                            : t.priority === 'medium'
                            ? 'info'
                            : 'secondary'
                        }
                        className="text-[10px] uppercase"
                      >
                        {t.priority}
                      </Badge>
                    </TableCell>
                    <TableCell>{t.assignor_name}</TableCell>
                    <TableCell>{t.assignee_name}</TableCell>
                    <TableCell>{t.due_at}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          t.status === 'approved'
                            ? 'success'
                            : t.status === 'rejected'
                            ? 'destructive'
                            : t.status === 'pending_approval'
                            ? 'warning'
                            : 'secondary'
                        }
                        className="text-[10px] uppercase"
                      >
                        {t.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => onNavigateTask(t.id)}
                        className="h-7 px-2.5 text-[10px]"
                      >
                        Open
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
};
