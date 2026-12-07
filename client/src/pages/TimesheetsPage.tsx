import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Clock3, Plus, FolderKanban, Check, X, Trash2 } from 'lucide-react';
import { apiFetch, getLocalDateString } from '../api';
import { useAuth } from '../context/AuthContext';
import { useCompany } from '../context/CompanyContext';
import { useLanguage } from '../context/LanguageContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { PageSkeleton } from '../components/Skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { confirmAction } from '@/components/ui/confirm-dialog';

export const TimesheetsPage: React.FC = () => {
  const { isOwnerAdmin, isManager, isFinance } = useAuth();
  const { palette } = useCompany();
  const { tr } = useLanguage();
  const isEss = window.location.pathname.startsWith('/app/');
  const canManage = !isEss && (isOwnerAdmin || isManager || isFinance);

  const [projects, setProjects] = useState<any[]>([]);
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [essTab, setEssTab] = useState<'entries' | 'projects'>('entries');
  const [showLogModal, setShowLogModal] = useState(false);

  const [showProjModal, setShowProjModal] = useState(false);
  const [pCode, setPCode] = useState('');
  const [pName, setPName] = useState('');
  const [pClient, setPClient] = useState('');
  const [pRate, setPRate] = useState('150000');
  const [pBudget, setPBudget] = useState('100');

  // Entry form
  const [projectId, setProjectId] = useState('');
  const [workDate, setWorkDate] = useState(getLocalDateString());
  const [hours, setHours] = useState('4');
  const [billable, setBillable] = useState(true);
  const [description, setDescription] = useState('');

  const loadProjects = async () => {
    const pRes = await apiFetch('/timesheets/projects');
    setProjects(pRes.projects || []);
    if (!projectId && pRes.projects?.length) setProjectId(pRes.projects[0].id);
  };

  const loadEntries = async () => {
    const eRes = await apiFetch('/timesheets/entries');
    setEntries(eRes.entries || []);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [pRes, eRes] = await Promise.all([apiFetch('/timesheets/projects'), apiFetch('/timesheets/entries')]);
      setProjects(pRes.projects || []);
      setEntries(eRes.entries || []);
      if (!projectId && pRes.projects?.length) setProjectId(pRes.projects[0].id);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/timesheets/projects', {
        method: 'POST',
        body: JSON.stringify({
          code: pCode,
          name: pName,
          client_name: pClient,
          hourly_rate: Number(pRate || 0),
          budget_hours: Number(pBudget || 0),
        }),
      });
      setShowProjModal(false);
      setPCode('');
      setPName('');
      setPClient('');
      toast.success(tr('Proyek berhasil dibuat.', 'Project created.'));
      await loadProjects();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleLogEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    try {
      await apiFetch('/timesheets/entries', {
        method: 'POST',
        body: JSON.stringify({
          project_id: projectId,
          work_date: workDate,
          hours: Number(hours),
          billable,
          description,
        }),
      });
      setDescription('');
      setShowLogModal(false);
      toast.success(tr('Timesheet tercatat.', 'Timesheet entry logged.'));
      await loadEntries();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const totals = useMemo(() => {
    const totalHours = entries.reduce((sum, en) => sum + Number(en.hours || 0), 0);
    const billableHours = entries.reduce((sum, en) => sum + (en.billable === 1 ? Number(en.hours || 0) : 0), 0);
    return { totalHours, billableHours };
  }, [entries]);

  const reviewEntry = async (id: string, status: 'approved' | 'rejected') => {
    try {
      await apiFetch(`/timesheets/entries/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      toast.success(status === 'approved' ? tr('Entri disetujui.', 'Entry approved.') : tr('Entri ditolak.', 'Entry rejected.'));
      await loadEntries();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deleteEntry = async (id: string) => {
    const ok = await confirmAction({
      title: tr('Hapus Entri Timesheet', 'Delete Timesheet Entry'),
      description: tr('Hapus entri timesheet ini?', 'Delete this timesheet entry?'),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/timesheets/entries/${id}`, { method: 'DELETE' });
      setEntries((prev) => prev.filter((en) => en.id !== id));
      toast.success(tr('Entri dihapus.', 'Entry deleted.'));
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <EssSubpageShell
      title={tr('Timesheet Proyek', 'Project Timesheets')}
      fab={
        isEss
          ? {
              onClick: () => setShowLogModal(true),
              label: tr('Catat Jam', 'Log Time'),
            }
          : undefined
      }
    >
      {loading && entries.length === 0 && projects.length === 0 ? (
        <PageSkeleton />
      ) : isEss ? (
        <div className="space-y-4">
          {/* Compact Summary */}
          <div className="grid grid-cols-2 gap-2.5">
            <Card className="p-3.5">
              <p className="text-[11px] font-medium text-muted-foreground">{tr('Total Jam', 'Total Hours')}</p>
              <p className="mt-1 text-lg font-black tabular-nums text-foreground">{totals.totalHours}h</p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] font-medium text-muted-foreground">{tr('Jam Billable', 'Billable Hours')}</p>
              <p className="mt-1 text-lg font-black tabular-nums text-emerald-600 dark:text-emerald-400">{totals.billableHours}h</p>
            </Card>
          </div>

          {/* Segmented Tabs */}
          <Tabs value={essTab} onValueChange={(v) => setEssTab(v as 'entries' | 'projects')} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="entries">
                {tr('Riwayat', 'Entries')} ({entries.length})
              </TabsTrigger>
              <TabsTrigger value="projects">
                {tr('Proyek', 'Projects')} ({projects.length})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {essTab === 'projects' ? (
            <div className="space-y-2.5">
              {projects.length === 0 ? (
                <Card className="border-dashed p-8 text-center text-xs text-muted-foreground">
                  {tr('Belum ada proyek timesheet.', 'No timesheet projects yet.')}
                </Card>
              ) : (
                projects.map((p) => {
                  const pct = p.budget_hours > 0 ? Math.min(100, Math.round((p.logged_hours / p.budget_hours) * 100)) : 0;
                  return (
                    <Card key={p.id} className="space-y-2 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="secondary" className="inline-flex items-center gap-1.5 font-mono text-[11px] text-violet-700 dark:text-violet-300">
                          <FolderKanban size={11} /> {p.code}
                        </Badge>
                        <span className="truncate text-[11px] font-semibold text-muted-foreground">{p.client_name || 'Internal'}</span>
                      </div>
                      <h3 className="text-sm font-bold text-foreground">{p.name}</h3>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="tabular-nums">
                          {p.logged_hours}h {p.budget_hours > 0 ? `/ ${p.budget_hours}h` : ''}
                        </span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          Rp {Number(p.billable_amount || 0).toLocaleString('id-ID')}
                        </span>
                      </div>
                      {p.budget_hours > 0 && (
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-violet-500" style={{ width: `${pct}%` }} />
                        </div>
                      )}
                    </Card>
                  );
                })
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {entries.length === 0 ? (
                <Card className="border-dashed p-8 text-center text-xs text-muted-foreground">
                  {tr('Belum ada entri timesheet. Ketuk + Catat Jam untuk mulai.', 'No timesheet entries yet. Tap + Log Time to add one.')}
                </Card>
              ) : (
                entries.map((en) => (
                  <Card key={en.id} className="space-y-2 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-violet-600 dark:text-violet-400">{en.project_code}</span>
                          <span className="truncate text-xs font-bold text-foreground">{en.project_name}</span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {en.description || tr('Tanpa catatan aktivitas', 'No activity notes')}
                        </p>
                      </div>
                      <Badge
                        variant={en.status === 'approved' ? 'success' : en.status === 'rejected' ? 'destructive' : 'warning'}
                        className="shrink-0 text-[10px] uppercase"
                      >
                        {en.status}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between border-t border-border pt-1.5 text-[11px] text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <span className="font-mono">{en.work_date}</span>
                        <span>·</span>
                        <span className="font-bold text-foreground">{en.hours}h</span>
                        {en.billable === 1 && (
                          <Badge variant="success" className="text-[10px]">Billable</Badge>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => deleteEntry(en.id)}
                        aria-label={tr('Hapus', 'Delete')}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}

          {/* Mobile Log Time Dialog */}
          <Dialog open={showLogModal} onOpenChange={setShowLogModal}>
            <DialogContent className="max-w-md p-0">
              <DialogHeader>
                <DialogTitle>{tr('Catat Jam Kerja', 'Log Project Hours')}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleLogEntry}>
                <div className="space-y-3.5 p-6">
                  <div className="space-y-1">
                    <Label>{tr('Proyek', 'Project')}</Label>
                    <Select
                      value={projectId || '__none__'}
                      onValueChange={(v) => setProjectId(v === '__none__' ? '' : v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={tr('-- Pilih Proyek --', '-- Select Project --')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">{tr('-- Pilih Proyek --', '-- Select Project --')}</SelectItem>
                        {projects.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            [{p.code}] {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>{tr('Tanggal', 'Date')}</Label>
                      <DatePicker required value={workDate} onChange={setWorkDate} />
                    </div>
                    <div className="space-y-1">
                      <Label>{tr('Jam Kerja', 'Hours')}</Label>
                      <Input
                        type="number"
                        step="0.25"
                        min="0.25"
                        max="24"
                        required
                        value={hours}
                        onChange={(e) => setHours(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Aktivitas / Catatan', 'Task / Notes')}</Label>
                    <Textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={tr('Pekerjaan yang diselesaikan...', 'Work completed...')}
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-border bg-muted/20 px-3.5 py-2.5 text-xs font-semibold text-foreground">
                    <span>{tr('Jam Billable (Ditagihkan ke Klien)', 'Billable Hours')}</span>
                    <Switch checked={billable} onCheckedChange={setBillable} />
                  </div>
                </div>
                <DialogFooter className="bg-muted/30">
                  <Button
                    type="submit"
                    disabled={!projectId}
                    style={{ background: palette.gradient, color: palette.onPrimary }}
                    className="w-full rounded-full"
                  >
                    {tr('Simpan Timesheet', 'Save Entry')}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      ) : (
        <div className="mx-auto max-w-6xl space-y-6 pb-20 md:pb-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
                <Clock3 className="text-violet-600 dark:text-violet-400" size={24} />
                {tr('Timesheet Proyek & Billable Hours', 'Project Timesheets')}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {tr(
                  'Catat alokasi jam kerja per proyek/klien serta pantau utilisasi jam billable.',
                  'Log daily project hours, track budgets, and approve billable client work.'
                )}
              </p>
            </div>
            {canManage && (
              <Button type="button" onClick={() => setShowProjModal(true)}>
                <Plus size={15} />
                {tr('Tambah Proyek', 'New Project')}
              </Button>
            )}
          </div>

          {/* Project Summary Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {projects.map((p) => {
              const pct = p.budget_hours > 0 ? Math.min(100, Math.round((p.logged_hours / p.budget_hours) * 100)) : 0;
              return (
                <Card key={p.id} className="space-y-2 p-4">
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary" className="inline-flex items-center gap-1.5 font-mono text-xs text-violet-700 dark:text-violet-300">
                      <FolderKanban size={12} /> {p.code}
                    </Badge>
                    <span className="text-[11px] font-semibold text-muted-foreground">{p.client_name || 'Internal'}</span>
                  </div>
                  <h3 className="text-sm font-bold text-foreground">{p.name}</h3>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>
                      {p.logged_hours}h {p.budget_hours > 0 ? `/ ${p.budget_hours}h` : ''}
                    </span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      Rp {Number(p.billable_amount || 0).toLocaleString('id-ID')}
                    </span>
                  </div>
                  {p.budget_hours > 0 && (
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-violet-500" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          {/* Log Time Form */}
          <Card className="p-5">
            <form onSubmit={handleLogEntry} className="grid grid-cols-1 items-end gap-3 sm:grid-cols-6">
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-[11px]">{tr('Proyek', 'Project')}</Label>
                <Select
                  value={projectId || '__none__'}
                  onValueChange={(v) => setProjectId(v === '__none__' ? '' : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={tr('-- Pilih Proyek --', '-- Select Project --')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{tr('-- Pilih Proyek --', '-- Select Project --')}</SelectItem>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        [{p.code}] {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">{tr('Tanggal', 'Date')}</Label>
                <DatePicker required value={workDate} onChange={setWorkDate} />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">{tr('Jam Kerja', 'Hours')}</Label>
                <Input
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="24"
                  required
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                />
              </div>
              <div className="flex items-end gap-2 sm:col-span-2">
                <div className="flex-1 space-y-1">
                  <Label className="text-[11px]">{tr('Aktivitas', 'Task / Notes')}</Label>
                  <Input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={tr('Pekerjaan yang diselesaikan...', 'Work completed...')}
                  />
                </div>
                <div className="flex h-9 items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                  <Switch checked={billable} onCheckedChange={setBillable} />
                  <span>Billable</span>
                </div>
                <Button type="submit" disabled={!projectId}>
                  {tr('Catat', 'Log')}
                </Button>
              </div>
            </form>
          </Card>

          {/* Entries DataTable */}
          <Card>
            <CardContent className="p-4 sm:p-5">
              <DataTable
                data={entries}
                getRowKey={(en) => en.id}
                searchPlaceholder={tr('Cari karyawan, proyek, atau catatan...', 'Search employee, project, or notes...')}
                searchText={(en) => `${en.employee_name || ''} ${en.project_code || ''} ${en.project_name || ''} ${en.description || ''} ${en.work_date || ''}`}
                emptyMessage={tr('Belum ada entri timesheet.', 'No timesheet entries yet.')}
                columns={[
                  {
                    id: 'date',
                    header: tr('Tanggal', 'Date'),
                    sortValue: (en) => en.work_date || '',
                    cell: (en) => <span className="font-mono">{en.work_date}</span>,
                  },
                  {
                    id: 'employee',
                    header: tr('Karyawan', 'Employee'),
                    sortValue: (en) => en.employee_name || '',
                    cell: (en) => <span className="font-semibold text-foreground">{en.employee_name}</span>,
                  },
                  {
                    id: 'project',
                    header: tr('Proyek', 'Project'),
                    sortValue: (en) => en.project_code || '',
                    cell: (en) => (
                      <span>
                        <span className="font-mono font-bold text-violet-600 dark:text-violet-400">{en.project_code}</span> · {en.project_name}
                      </span>
                    ),
                  },
                  {
                    id: 'hours',
                    header: tr('Jam', 'Hours'),
                    sortValue: (en) => Number(en.hours || 0),
                    cell: (en) => (
                      <div className="flex items-center gap-1.5 font-semibold">
                        <span>{en.hours}h</span>
                        {en.billable === 1 && <Badge variant="success" className="text-[10px]">BILLABLE</Badge>}
                      </div>
                    ),
                  },
                  {
                    id: 'notes',
                    header: tr('Catatan', 'Notes'),
                    cell: (en) => <span className="text-muted-foreground">{en.description || '-'}</span>,
                  },
                  {
                    id: 'status',
                    header: 'Status',
                    sortValue: (en) => en.status || '',
                    cell: (en) => (
                      <Badge variant={en.status === 'approved' ? 'success' : en.status === 'rejected' ? 'destructive' : 'warning'} className="text-[10px] uppercase">
                        {en.status}
                      </Badge>
                    ),
                  },
                  {
                    id: 'actions',
                    header: tr('Aksi', 'Actions'),
                    headerClassName: 'text-right',
                    className: 'text-right',
                    cell: (en) => (
                      <div className="inline-flex items-center gap-1">
                        {canManage && en.status === 'submitted' && (
                          <>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400"
                              onClick={() => reviewEntry(en.id, 'approved')}
                            >
                              <Check size={14} />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-destructive hover:bg-destructive/10"
                              onClick={() => reviewEntry(en.id, 'rejected')}
                            >
                              <X size={14} />
                            </Button>
                          </>
                        )}
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => deleteEntry(en.id)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    ),
                  },
                ]}
              />
            </CardContent>
          </Card>

          {/* New Project Dialog */}
          <Dialog open={showProjModal} onOpenChange={setShowProjModal}>
            <DialogContent className="max-w-md p-0">
              <DialogHeader>
                <DialogTitle>{tr('Buat Proyek Timesheet', 'New Timesheet Project')}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreateProject} className="flex min-h-0 flex-1 flex-col">
                <div className="flex-1 space-y-4 overflow-y-auto p-6">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>{tr('Kode Proyek', 'Code')}</Label>
                      <Input type="text" required value={pCode} onChange={(e) => setPCode(e.target.value)} placeholder="PRJ-01" />
                    </div>
                    <div className="space-y-1">
                      <Label>{tr('Klien', 'Client')}</Label>
                      <Input type="text" value={pClient} onChange={(e) => setPClient(e.target.value)} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Nama Proyek', 'Project Name')}</Label>
                    <Input type="text" required value={pName} onChange={(e) => setPName(e.target.value)} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>{tr('Tarif/Jam (Rp)', 'Hourly Rate')}</Label>
                      <Input type="number" value={pRate} onChange={(e) => setPRate(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label>{tr('Budget Jam', 'Budget Hours')}</Label>
                      <Input type="number" value={pBudget} onChange={(e) => setPBudget(e.target.value)} />
                    </div>
                  </div>
                </div>
                <DialogFooter className="bg-muted/30">
                  <Button type="button" variant="outline" onClick={() => setShowProjModal(false)}>
                    {tr('Batal', 'Cancel')}
                  </Button>
                  <Button type="submit">{tr('Simpan Proyek', 'Save Project')}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </EssSubpageShell>
  );
};
