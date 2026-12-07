import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Layers, Plus, Edit, Trash2 } from 'lucide-react';
import { apiFetch, apiFetchMeta, getLocalDateString, invalidateApiMeta } from '../api';
import { TableSkeleton, CardsSkeleton } from '../components/Skeleton';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
} from '@/components/ui/dialog';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';

export const HRShifts: React.FC = () => {
  const { t, tr, formatDate } = useLanguage();
  const [activeTab, setActiveTab] = useState<'roster' | 'patterns' | 'overtime' | 'swaps'>('overtime');
  const [patterns, setPatterns] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [overtimes, setOvertimes] = useState<any[]>([]);
  const [swaps, setSwaps] = useState<any[]>([]);
  const [roster, setRoster] = useState<any[]>([]);
  const [rosterStart, setRosterStart] = useState(getLocalDateString());
  const [rosterEnd, setRosterEnd] = useState(getLocalDateString());
  const [rosterForm, setRosterForm] = useState({ employee_id: '', date: getLocalDateString(), shift_pattern_id: '', is_off: false });
  const [savingRoster, setSavingRoster] = useState(false);
  const [rotDays, setRotDays] = useState('7');
  const [rotEmpIds, setRotEmpIds] = useState<string[]>([]);
  const [rotPatternSeq, setRotPatternSeq] = useState<string[]>([]);
  const [generatingRoster, setGeneratingRoster] = useState(false);
  const [loading, setLoading] = useState(true);
  const setMsg = (next: { type: 'success' | 'error' | 'info' | 'warning'; text: string } | null) => {
    if (!next) return;
    if (next.type === 'success') toast.success(next.text);
    else if (next.type === 'error') toast.error(next.text);
    else toast(next.text);
  };

  // New Pattern Form
  const [showPatternModal, setShowPatternModal] = useState(false);
  const [pName, setPName] = useState('');
  const [pCode, setPCode] = useState('shift-custom');
  const [pStart, setPStart] = useState('09:00');
  const [pEnd, setPEnd] = useState('18:00');
  const [pBreak, setPBreak] = useState('60');

  // Edit Pattern Form
  const [editingPattern, setEditingPattern] = useState<any | null>(null);

  const refreshSwaps = async () => {
    const swRes = await apiFetch('/shifts/swaps').catch(() => ({ swaps: [] }));
    setSwaps(swRes.swaps || []);
  };

  const refreshOvertimes = async () => {
    const otRes = await apiFetch('/shifts/overtime/requests');
    setOvertimes(otRes.requests || []);
  };

  const refreshPatterns = async () => {
    invalidateApiMeta('/shifts/patterns');
    const pRes = await apiFetch('/shifts/patterns');
    setPatterns(pRes.patterns || []);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [pRes, otRes, eRes, swRes] = await Promise.all([
        apiFetch('/shifts/patterns'),
        apiFetch('/shifts/overtime/requests'),
        apiFetchMeta('/employees').catch(() => ({ employees: [] })),
        apiFetch('/shifts/swaps').catch(() => ({ swaps: [] })),
      ]);
      setPatterns(pRes.patterns || []);
      setOvertimes(otRes.requests || []);
      setEmployees(eRes.employees || []);
      setSwaps(swRes.swaps || []);
    } catch (err: any) {
      console.warn('Shifts err:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadRoster = async (start = rosterStart, end = rosterEnd) => {
    try {
      const res = await apiFetch(`/shifts/roster?start_date=${start}&end_date=${end}`);
      setRoster(res.roster || []);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  useEffect(() => {
    if (activeTab === 'roster') loadRoster();
  }, [activeTab]);

  const handleSaveRoster = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!rosterForm.employee_id || !rosterForm.date) return;
    if (!rosterForm.is_off && !rosterForm.shift_pattern_id) {
      setMsg({ type: 'error', text: tr('Pilih shift atau tandai sebagai hari libur.', 'Pick a shift or mark it as a day off.') });
      return;
    }
    setSavingRoster(true);
    try {
      const res = await apiFetch('/shifts/roster/batch', {
        method: 'POST',
        body: JSON.stringify({
          assignments: [
            {
              employee_id: rosterForm.employee_id,
              date: rosterForm.date,
              shift_pattern_id: rosterForm.is_off ? null : rosterForm.shift_pattern_id,
              is_off: rosterForm.is_off,
            },
          ],
        }),
      });
      setMsg({ type: 'success', text: res.message });
      loadRoster(rosterStart, rosterEnd);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSavingRoster(false);
    }
  };

  const handleGenerateRotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rotEmpIds.length === 0 || rotPatternSeq.length === 0) {
      setMsg({ type: 'error', text: tr('Pilih minimal 1 karyawan dan urutan pola shift.', 'Select at least 1 employee and shift rotation slots.') });
      return;
    }
    setGeneratingRoster(true);
    try {
      const res = await apiFetch('/shifts/generate-roster', {
        method: 'POST',
        body: JSON.stringify({
          start_date: rosterStart,
          days_count: parseInt(rotDays || '7', 10),
          employee_ids: rotEmpIds,
          rotation_pattern_ids: rotPatternSeq,
        }),
      });
      setMsg({ type: 'success', text: res.message });
      await loadRoster(rosterStart, rosterEnd);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setGeneratingRoster(false);
    }
  };

  const handleReviewSwap = async (id: string, status: 'approved' | 'rejected') => {
    try {
      const res = await apiFetch(`/shifts/swaps/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      setMsg({ type: 'success', text: res.message });
      await refreshSwaps();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleReviewOt = async (id: string, status: 'approved' | 'rejected', defaultHours: number) => {
    let actualHours = defaultHours;
    if (status === 'approved') {
      const inputHours = prompt(tr('Jam lembur yang disetujui (aktual):', 'Approved overtime hours (actual):'), String(defaultHours));
      if (inputHours !== null) {
        actualHours = parseFloat(inputHours) || defaultHours;
      }
    }

    try {
      const res = await apiFetch(`/shifts/overtime/requests/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ status, actual_hours: actualHours }),
      });
      setMsg({ type: 'success', text: res.message });
      refreshOvertimes();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleCreatePattern = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/shifts/patterns', {
        method: 'POST',
        body: JSON.stringify({
          name: pName,
          code: pCode,
          start_time: pStart,
          end_time: pEnd,
          break_minutes: parseInt(pBreak, 10),
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setShowPatternModal(false);
      refreshPatterns();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleUpdatePattern = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPattern) return;
    try {
      const res = await apiFetch(`/shifts/patterns/${editingPattern.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editingPattern.name,
          code: editingPattern.code,
          start_time: editingPattern.start_time,
          end_time: editingPattern.end_time,
          break_minutes: parseInt(editingPattern.break_minutes || '60', 10),
        }),
      });
      setMsg({ type: 'success', text: res.message });
      setEditingPattern(null);
      refreshPatterns();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleDeletePattern = async (id: string, name: string) => {
    const confirmed = await confirmAction({
      title: tr('Hapus Pola Shift', 'Delete Shift Pattern'),
      description: tr(`Hapus pola shift "${name}"?`, `Delete shift pattern "${name}"?`),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!confirmed) return;
    try {
      const res = await apiFetch(`/shifts/patterns/${id}`, { method: 'DELETE' });
      setMsg({ type: 'success', text: res.message });
      invalidateApiMeta('/shifts/patterns');
      setPatterns((prev) => prev.filter((p) => p.id !== id));
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const renderRotationGenerator = () => (
    <form onSubmit={handleGenerateRotation} className="border-t border-border pt-3 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-foreground">{tr('Generator Rotasi Shift Otomatis', 'Auto Rotating Roster Generator')}</span>
        <div className="flex items-center gap-2">
          <Label className="text-[11px] text-muted-foreground">{tr('Durasi (hari):', 'Days:')}</Label>
          <Input
            type="number"
            min="1"
            max="62"
            value={rotDays}
            onChange={(e) => setRotDays(e.target.value)}
            className="w-16 h-8 px-2 py-1 text-xs"
          />
          <Button
            type="submit"
            size="sm"
            disabled={generatingRoster}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {generatingRoster ? tr('Menyusun...', 'Generating...') : tr('Generate Rotasi', 'Generate Rotation')}
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <p className="text-[10px] font-semibold text-muted-foreground mb-1">{tr('Pilih Karyawan (multi-pilih)', 'Select Employees')}</p>
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 rounded-xl border border-border bg-muted/30">
            {employees.map((emp) => {
              const active = rotEmpIds.includes(emp.id);
              return (
                <Button
                  key={emp.id}
                  type="button"
                  size="sm"
                  variant={active ? 'default' : 'outline'}
                  onClick={() =>
                    setRotEmpIds((prev) =>
                      active ? prev.filter((x) => x !== emp.id) : [...prev, emp.id]
                    )
                  }
                  className="h-7 px-2 text-[11px]"
                >
                  {emp.full_name}
                </Button>
              );
            })}
          </div>
        </div>
        <div>
          <p className="text-[10px] font-semibold text-muted-foreground mb-1">
            {tr('Urutan Pola Rotasi (klik untuk tambah, klik badge untuk hapus)', 'Rotation Sequence (click to append)')}
          </p>
          <div className="flex flex-wrap gap-1 mb-1.5">
            {patterns.map((p) => (
              <Button
                key={p.id}
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setRotPatternSeq((prev) => [...prev, p.id])}
                className="h-7 px-2 text-[11px]"
              >
                + {p.name}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setRotPatternSeq((prev) => [...prev, 'OFF'])}
              className="h-7 px-2 text-[11px] border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950/80"
            >
              + OFF
            </Button>
          </div>
          <div className="flex flex-wrap gap-1">
            {rotPatternSeq.map((slot, idx) => (
              <Button
                key={`${slot}-${idx}`}
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setRotPatternSeq((prev) => prev.filter((_, i) => i !== idx))}
                className="h-6 px-2 text-[10px]"
                title="Klik untuk hapus"
              >
                #{idx + 1}: {slot === 'OFF' ? 'OFF' : patterns.find((p) => p.id === slot)?.code || slot} ✕
              </Button>
            ))}
          </div>
        </div>
      </div>
    </form>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-foreground tracking-tight">{t.shifts.title}</h1>
          <p className="text-xs text-muted-foreground">
            {t.shifts.subtitle}
          </p>
        </div>

        {activeTab === 'patterns' && (
          <Button size="sm" onClick={() => setShowPatternModal(true)}>
            <Plus size={16} />
            <span>{tr('Tambah Pola Shift', 'Add Shift Pattern')}</span>
          </Button>
        )}
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="roster" className="gap-1.5">
            <Layers size={14} />
            <span>{tr('Roster Shift', 'Shift Roster')}</span>
          </TabsTrigger>
          <TabsTrigger value="overtime" className="gap-1.5">
            <span>{t.dashboard.overtimeRequests}</span>
            {overtimes.filter((o) => o.status === 'pending').length > 0 && (
              <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
                {overtimes.filter((o) => o.status === 'pending').length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="patterns">{t.shifts.shiftPatterns}</TabsTrigger>
          <TabsTrigger value="swaps" className="gap-1.5">
            <span>{tr('Tukar Shift', 'Shift Swaps')}</span>
            {swaps.filter((s) => s.hr_status === 'pending').length > 0 && (
              <Badge variant="success" className="px-1.5 py-0 text-[10px]">
                {swaps.filter((s) => s.hr_status === 'pending').length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* ROSTER TAB */}
      {activeTab === 'roster' && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-end gap-2 text-xs">
                <div>
                  <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">{tr('Dari Tanggal', 'From Date')}</Label>
                  <DatePicker
                    value={rosterStart}
                    onChange={setRosterStart}
                    className="w-44"
                  />
                </div>
                <div>
                  <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">{tr('Sampai Tanggal', 'To Date')}</Label>
                  <DatePicker
                    value={rosterEnd}
                    onChange={setRosterEnd}
                    className="w-44"
                  />
                </div>
                <Button type="button" onClick={() => loadRoster()}>
                  {tr('Muat Roster', 'Load Roster')}
                </Button>
              </div>

              <form onSubmit={handleSaveRoster} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 border-t border-border pt-3 text-xs">
                <div className="lg:col-span-2">
                  <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">{tr('Karyawan', 'Employee')}</Label>
                  <Select
                    value={rosterForm.employee_id || '__none__'}
                    onValueChange={(v) => setRosterForm({ ...rosterForm, employee_id: v === '__none__' ? '' : v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={tr('Pilih karyawan', 'Select employee')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">{tr('Pilih karyawan', 'Select employee')}</SelectItem>
                      {employees.map((emp) => (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.full_name} ({emp.nik})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">{tr('Tanggal', 'Date')}</Label>
                  <DatePicker
                    required
                    value={rosterForm.date}
                    onChange={(val) => setRosterForm({ ...rosterForm, date: val })}
                  />
                </div>
                <div>
                  <Label className="block text-[10px] font-semibold text-muted-foreground mb-1">{tr('Shift', 'Shift')}</Label>
                  <Select
                    value={rosterForm.shift_pattern_id || '__none__'}
                    disabled={rosterForm.is_off}
                    onValueChange={(v) => setRosterForm({ ...rosterForm, shift_pattern_id: v === '__none__' ? '' : v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={tr('Pilih shift', 'Select shift')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">{tr('Pilih shift', 'Select shift')}</SelectItem>
                      {patterns.map((pattern) => (
                        <SelectItem key={pattern.id} value={pattern.id}>
                          {pattern.name} ({pattern.start_time}-{pattern.end_time})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex items-center gap-2 pb-2">
                    <Switch
                      id="roster-is-off"
                      checked={rosterForm.is_off}
                      onCheckedChange={(checked) => setRosterForm({ ...rosterForm, is_off: checked })}
                    />
                    <Label htmlFor="roster-is-off" className="text-[11px] font-medium text-muted-foreground cursor-pointer">
                      {tr('Libur', 'Day off')}
                    </Label>
                  </div>
                  <Button type="submit" disabled={savingRoster} className="flex-1">
                    {savingRoster ? tr('Menyimpan...', 'Saving...') : tr('Simpan', 'Save')}
                  </Button>
                </div>
              </form>

              {/* Rotating Shift Generator */}
              {renderRotationGenerator()}
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tr('Tanggal', 'Date')}</TableHead>
                  <TableHead>{tr('Karyawan', 'Employee')}</TableHead>
                  <TableHead>{tr('Shift', 'Shift')}</TableHead>
                  <TableHead>{tr('Jam', 'Time')}</TableHead>
                </TableRow>
              </TableHeader>
              {loading ? (
                <TableSkeleton rows={6} columns={4} />
              ) : (
                <TableBody>
                  {roster.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                        {tr('Belum ada roster untuk rentang tanggal ini.', 'No roster for this date range yet.')}
                      </TableCell>
                    </TableRow>
                  ) : (
                    roster.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="font-mono font-semibold text-foreground">{formatDate(entry.date)}</TableCell>
                        <TableCell>
                          {entry.full_name} <span className="text-[10px] text-muted-foreground">({entry.nik})</span>
                        </TableCell>
                        <TableCell>
                          {entry.is_off ? (
                            <Badge variant="destructive">{tr('Libur', 'Day off')}</Badge>
                          ) : (
                            entry.shift_name || '-'
                          )}
                        </TableCell>
                        <TableCell className="font-mono">
                          {entry.is_off ? '-' : `${entry.start_time || '-'} - ${entry.end_time || '-'}`}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              )}
            </Table>
          </Card>
        </div>
      )}

      {/* OVERTIME TAB */}
      {activeTab === 'overtime' && (
        <Card>
          <CardContent className="p-4 sm:p-5">
            {loading ? (
              <table className="w-full">
                <TableSkeleton rows={6} columns={8} />
              </table>
            ) : (
              <DataTable
                data={overtimes}
                getRowKey={(ot) => ot.id}
                searchPlaceholder={tr('Cari karyawan atau uraian lembur...', 'Search employee or task...')}
                searchText={(ot) => `${ot.full_name || ''} ${ot.reason || ''} ${ot.date || ''}`}
                emptyMessage={tr('Belum ada pengajuan lembur.', 'No overtime requests yet.')}
                columns={[
                  {
                    id: 'employee',
                    header: tr('Karyawan', 'Employee'),
                    sortValue: (ot) => ot.full_name || '',
                    cell: (ot) => <span className="font-semibold text-foreground">{ot.full_name}</span>,
                  },
                  {
                    id: 'date',
                    header: tr('Tanggal', 'Date'),
                    sortValue: (ot) => ot.date || '',
                    cell: (ot) => formatDate(ot.date),
                  },
                  {
                    id: 'time',
                    header: tr('Jam', 'Time'),
                    cell: (ot) => <span className="font-mono font-medium">{ot.start_time} - {ot.end_time}</span>,
                  },
                  {
                    id: 'duration',
                    header: tr('Durasi Rencana', 'Planned Duration'),
                    sortValue: (ot) => Number(ot.planned_hours || 0),
                    cell: (ot) => <span className="font-bold text-foreground">{ot.planned_hours} {tr('Jam', 'Hours')}</span>,
                  },
                  {
                    id: 'dayType',
                    header: tr('Jenis Hari', 'Day Type'),
                    cell: (ot) =>
                      ot.is_holiday_or_rest_day === 1 ? (
                        <Badge variant="warning">{tr('Hari Libur', 'Public Holiday')}</Badge>
                      ) : (
                        <Badge variant="info">{tr('Hari Kerja', 'Workday')}</Badge>
                      ),
                  },
                  {
                    id: 'reason',
                    header: tr('Uraian Tugas', 'Task Description'),
                    cell: (ot) => <span className="italic text-muted-foreground max-w-xs block truncate">{ot.reason}</span>,
                  },
                  {
                    id: 'status',
                    header: 'Status',
                    sortValue: (ot) => ot.status || '',
                    cell: (ot) => (
                      <Badge
                        variant={
                          ot.status === 'approved' ? 'success' : ot.status === 'rejected' ? 'destructive' : 'warning'
                        }
                      >
                        {ot.status === 'approved'
                          ? tr('Disetujui', 'Approved')
                          : ot.status === 'rejected'
                            ? tr('Ditolak', 'Rejected')
                            : tr('Menunggu', 'Pending')}{' '}
                        ({ot.actual_hours}h)
                      </Badge>
                    ),
                  },
                  {
                    id: 'actions',
                    header: tr('Aksi', 'Actions'),
                    headerClassName: 'text-right',
                    className: 'text-right',
                    cell: (ot) =>
                      ot.status === 'pending' ? (
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                            onClick={() => handleReviewOt(ot.id, 'approved', ot.planned_hours)}
                          >
                            {tr('Setujui', 'Approve')}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            className="h-7 px-2.5 text-xs"
                            onClick={() => handleReviewOt(ot.id, 'rejected', ot.planned_hours)}
                          >
                            {tr('Tolak', 'Reject')}
                          </Button>
                        </div>
                      ) : null,
                  },
                ]}
              />
            )}
          </CardContent>
        </Card>
      )}

      {/* SHIFT PATTERNS TAB */}
      {activeTab === 'patterns' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {loading && <CardsSkeleton cards={3} className="md:col-span-3" />}
          {!loading && patterns.map((sp) => (
            <Card key={sp.id}>
              <CardContent className="p-5 space-y-3 flex flex-col justify-between h-full">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge variant="info" className="uppercase tracking-wider">
                      {sp.code}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground font-medium">{tr('Istirahat', 'Break')} {sp.break_minutes}m</span>
                  </div>
                  <h3 className="font-extrabold text-foreground text-base">{sp.name}</h3>
                  <div className="text-xl font-mono font-black text-foreground pt-1">
                    {sp.start_time} - {sp.end_time}
                  </div>
                </div>

                <div className="pt-3 border-t border-border flex items-center justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingPattern({ ...sp })}
                  >
                    <Edit size={13} />
                    <span>{tr('Ubah Jam Kerja', 'Edit Work Hours')}</span>
                  </Button>

                  {sp.id !== 'shift-reg' && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeletePattern(sp.id, sp.name)}
                      className="h-8 w-8 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                      title={tr('Hapus Pola Shift', 'Delete Shift Pattern')}
                    >
                      <Trash2 size={15} />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* SHIFT SWAPS TAB */}
      {activeTab === 'swaps' && (
        <Card>
          <CardContent className="p-4 sm:p-5">
            <DataTable
              data={swaps}
              getRowKey={(sw) => sw.id}
              searchPlaceholder={tr('Cari pengaju atau rekan pengganti...', 'Search requester or colleague...')}
              searchText={(sw) => `${sw.requester_name || ''} ${sw.target_name || ''} ${sw.requester_date || ''} ${sw.target_date || ''}`}
              emptyMessage={tr('Belum ada pengajuan tukar shift.', 'No shift swap requests yet.')}
              columns={[
                {
                  id: 'requester',
                  header: tr('Pengaju', 'Requester'),
                  sortValue: (sw) => sw.requester_name || '',
                  cell: (sw) => <span className="font-semibold text-foreground">{sw.requester_name}</span>,
                },
                {
                  id: 'target',
                  header: tr('Rekan Pengganti', 'Target Colleague'),
                  sortValue: (sw) => sw.target_name || '',
                  cell: (sw) => <span className="font-medium text-foreground">{sw.target_name}</span>,
                },
                {
                  id: 'dates',
                  header: tr('Tanggal Tukar', 'Dates'),
                  cell: (sw) => (
                    <span className="font-mono text-xs">
                      {formatDate(sw.requester_date)} ↔ {formatDate(sw.target_date)}
                    </span>
                  ),
                },
                {
                  id: 'peer',
                  header: tr('Persetujuan Rekan', 'Peer Consent'),
                  cell: (sw) => (
                    <Badge variant={sw.target_status === 'approved' ? 'success' : sw.target_status === 'rejected' ? 'destructive' : 'secondary'}>
                      {sw.target_status}
                    </Badge>
                  ),
                },
                {
                  id: 'hr',
                  header: tr('Status HR', 'HR Status'),
                  cell: (sw) => (
                    <Badge variant={sw.hr_status === 'approved' ? 'success' : sw.hr_status === 'rejected' ? 'destructive' : 'warning'}>
                      {sw.hr_status}
                    </Badge>
                  ),
                },
                {
                  id: 'actions',
                  header: tr('Aksi', 'Actions'),
                  headerClassName: 'text-right',
                  className: 'text-right',
                  cell: (sw) =>
                    sw.hr_status === 'pending' ? (
                      <div className="inline-flex gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                          onClick={() => handleReviewSwap(sw.id, 'approved')}
                        >
                          {tr('Setujui', 'Approve')}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          className="h-7 px-2.5 text-xs"
                          onClick={() => handleReviewSwap(sw.id, 'rejected')}
                        >
                          {tr('Tolak', 'Reject')}
                        </Button>
                      </div>
                    ) : null,
                },
              ]}
            />
          </CardContent>
        </Card>
      )}

      {/* PATTERN MODAL */}
      <Dialog open={showPatternModal} onOpenChange={(open) => !open && setShowPatternModal(false)}>
        <DialogContent className="max-w-md p-0">
          <DialogHeader>
            <DialogTitle>{tr('Tambah Pola Shift Baru', 'Add New Shift Pattern')}</DialogTitle>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 space-y-4">
            <form onSubmit={handleCreatePattern} className="space-y-3 text-xs">
              <div>
                <Label className="block mb-1">{tr('Nama Pola Shift *', 'Shift Pattern Name *')}</Label>
                <Input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder={tr('Shift Malam Operasional...', 'Night Shift Operations...')}
                />
              </div>

              <div>
                <Label className="block mb-1">{tr('Kode *', 'Code *')}</Label>
                <Input
                  type="text"
                  required
                  value={pCode}
                  onChange={(e) => setPCode(e.target.value)}
                  placeholder={tr('malam', 'night')}
                  className="font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="block mb-1">{tr('Jam Mulai', 'Start Time')}</Label>
                  <Input
                    type="time"
                    required
                    value={pStart}
                    onChange={(e) => setPStart(e.target.value)}
                  />
                </div>
                <div>
                  <Label className="block mb-1">{tr('Jam Selesai', 'End Time')}</Label>
                  <Input
                    type="time"
                    required
                    value={pEnd}
                    onChange={(e) => setPEnd(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Label className="block mb-1">{tr('Istirahat (Menit)', 'Break (Minutes)')}</Label>
                <Input
                  type="number"
                  value={pBreak}
                  onChange={(e) => setPBreak(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowPatternModal(false)}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button type="submit">
                  {tr('Simpan Pola', 'Save Pattern')}
                </Button>
              </div>
            </form>

            {/* Rotating Shift Generator */}
            {renderRotationGenerator()}
          </div>
        </DialogContent>
      </Dialog>

      {/* EDIT PATTERN MODAL */}
      <Dialog open={Boolean(editingPattern)} onOpenChange={(open) => !open && setEditingPattern(null)}>
        <DialogContent className="max-w-md p-0">
          {editingPattern && (
            <>
              <DialogHeader>
                <DialogTitle>{tr('Ubah Jam Kerja Shift', 'Edit Shift Work Hours')}</DialogTitle>
              </DialogHeader>
              <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 space-y-4">
                <form onSubmit={handleUpdatePattern} className="space-y-3 text-xs">
                  <div>
                    <Label className="block mb-1">{tr('Nama Pola Shift *', 'Shift Pattern Name *')}</Label>
                    <Input
                      type="text"
                      required
                      value={editingPattern.name}
                      onChange={(e) => setEditingPattern({ ...editingPattern, name: e.target.value })}
                    />
                  </div>

                  <div>
                    <Label className="block mb-1">{tr('Kode *', 'Code *')}</Label>
                    <Input
                      type="text"
                      required
                      value={editingPattern.code}
                      onChange={(e) => setEditingPattern({ ...editingPattern, code: e.target.value })}
                      className="font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="block mb-1 text-primary">{tr('Jam Masuk', 'Clock In')}</Label>
                      <Input
                        type="time"
                        required
                        value={editingPattern.start_time}
                        onChange={(e) => setEditingPattern({ ...editingPattern, start_time: e.target.value })}
                        className="font-mono font-bold"
                      />
                    </div>
                    <div>
                      <Label className="block mb-1 text-primary">{tr('Jam Pulang', 'Clock Out')}</Label>
                      <Input
                        type="time"
                        required
                        value={editingPattern.end_time}
                        onChange={(e) => setEditingPattern({ ...editingPattern, end_time: e.target.value })}
                        className="font-mono font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <Label className="block mb-1">{tr('Istirahat (Menit)', 'Break (Minutes)')}</Label>
                    <Input
                      type="number"
                      value={editingPattern.break_minutes}
                      onChange={(e) => setEditingPattern({ ...editingPattern, break_minutes: e.target.value })}
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="outline" onClick={() => setEditingPattern(null)}>
                      {tr('Batal', 'Cancel')}
                    </Button>
                    <Button type="submit">
                      {tr('Simpan Perubahan', 'Save Changes')}
                    </Button>
                  </div>
                </form>

                {/* Rotating Shift Generator */}
                {renderRotationGenerator()}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
