import React, { useState, useEffect } from 'react';
import { Layers, Clock, Plus, CheckCircle2, AlertCircle, Edit, Trash2 } from 'lucide-react';
import { apiFetch, apiFetchMeta, getLocalDateString, invalidateApiMeta } from '../api';
import { TableSkeleton, CardsSkeleton } from '../components/Skeleton';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable } from '@/components/ui/data-table';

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
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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
    if (!confirm(tr(`Hapus pola shift "${name}"?`, `Delete shift pattern "${name}"?`))) return;
    try {
      const res = await apiFetch(`/shifts/patterns/${id}`, { method: 'DELETE' });
      setMsg({ type: 'success', text: res.message });
      invalidateApiMeta('/shifts/patterns');
      setPatterns((prev) => prev.filter((p) => p.id !== id));
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">{t.shifts.title}</h1>
          <p className="text-xs text-slate-500">
            {t.shifts.subtitle}
          </p>
        </div>

        {activeTab === 'patterns' && (
          <button
            onClick={() => setShowPatternModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer"
          >
            <Plus size={16} />
            <span>{tr('Tambah Pola Shift', 'Add Shift Pattern')}</span>
          </button>
        )}
      </div>

      {msg && (
        <div
          className={`p-4 rounded-2xl text-xs flex items-center gap-2 shadow-2xs ${
            msg.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {msg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span className="flex-1 font-medium">{msg.text}</span>
          <button onClick={() => setMsg(null)}>✕</button>
        </div>
      )}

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
          <div className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-end gap-2 text-xs">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">{tr('Dari Tanggal', 'From Date')}</label>
                <input
                  type="date"
                  value={rosterStart}
                  onChange={(e) => setRosterStart(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">{tr('Sampai Tanggal', 'To Date')}</label>
                <input
                  type="date"
                  value={rosterEnd}
                  onChange={(e) => setRosterEnd(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <button
                type="button"
                onClick={() => loadRoster()}
                className="rounded-xl bg-slate-900 px-4 py-2 font-bold text-white hover:bg-slate-800 cursor-pointer"
              >
                {tr('Muat Roster', 'Load Roster')}
              </button>
            </div>

            <form onSubmit={handleSaveRoster} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 border-t border-slate-100 pt-3 text-xs">
              <div className="lg:col-span-2">
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">{tr('Karyawan', 'Employee')}</label>
                <select
                  required
                  value={rosterForm.employee_id}
                  onChange={(e) => setRosterForm({ ...rosterForm, employee_id: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                >
                  <option value="">{tr('Pilih karyawan', 'Select employee')}</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.full_name} ({emp.nik})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">{tr('Tanggal', 'Date')}</label>
                <input
                  type="date"
                  required
                  value={rosterForm.date}
                  onChange={(e) => setRosterForm({ ...rosterForm, date: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">{tr('Shift', 'Shift')}</label>
                <select
                  value={rosterForm.shift_pattern_id}
                  disabled={rosterForm.is_off}
                  onChange={(e) => setRosterForm({ ...rosterForm, shift_pattern_id: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                >
                  <option value="">{tr('Pilih shift', 'Select shift')}</option>
                  {patterns.map((pattern) => (
                    <option key={pattern.id} value={pattern.id}>
                      {pattern.name} ({pattern.start_time}-{pattern.end_time})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end gap-2">
                <label className="flex items-center gap-1.5 pb-2 text-[11px] font-medium text-slate-600">
                  <input
                    type="checkbox"
                    checked={rosterForm.is_off}
                    onChange={(e) => setRosterForm({ ...rosterForm, is_off: e.target.checked })}
                  />
                  {tr('Libur', 'Day off')}
                </label>
                <button
                  type="submit"
                  disabled={savingRoster}
                  className="flex-1 rounded-xl bg-indigo-600 px-3 py-2 font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {savingRoster ? tr('Menyimpan...', 'Saving...') : tr('Simpan', 'Save')}
                </button>
              </div>
            </form>

            {/* Rotating Shift Generator */}
            <form onSubmit={handleGenerateRotation} className="border-t border-slate-100 pt-3 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800">{tr('Generator Rotasi Shift Otomatis', 'Auto Rotating Roster Generator')}</span>
                <div className="flex items-center gap-2">
                  <label className="text-[11px] text-slate-500">{tr('Durasi (hari):', 'Days:')}</label>
                  <input
                    type="number"
                    min="1"
                    max="62"
                    value={rotDays}
                    onChange={(e) => setRotDays(e.target.value)}
                    className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={generatingRoster}
                    className="rounded-xl bg-emerald-600 px-3.5 py-1.5 font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    {generatingRoster ? tr('Menyusun...', 'Generating...') : tr('Generate Rotasi', 'Generate Rotation')}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] font-semibold text-slate-500 mb-1">{tr('Pilih Karyawan (multi-pilih)', 'Select Employees')}</p>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 rounded-xl border border-slate-200 bg-slate-50">
                    {employees.map((emp) => {
                      const active = rotEmpIds.includes(emp.id);
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() =>
                            setRotEmpIds((prev) =>
                              active ? prev.filter((x) => x !== emp.id) : [...prev, emp.id]
                            )
                          }
                          className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            active ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
                          }`}
                        >
                          {emp.full_name}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-slate-500 mb-1">
                    {tr('Urutan Pola Rotasi (klik untuk tambah, klik badge untuk hapus)', 'Rotation Sequence (click to append)')}
                  </p>
                  <div className="flex flex-wrap gap-1 mb-1.5">
                    {patterns.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setRotPatternSeq((prev) => [...prev, p.id])}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
                      >
                        + {p.name}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setRotPatternSeq((prev) => [...prev, 'OFF'])}
                      className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-[11px] font-semibold text-rose-700 cursor-pointer"
                    >
                      + OFF
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {rotPatternSeq.map((slot, idx) => (
                      <button
                        key={`${slot}-${idx}`}
                        type="button"
                        onClick={() => setRotPatternSeq((prev) => prev.filter((_, i) => i !== idx))}
                        className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold cursor-pointer"
                        title="Klik untuk hapus"
                      >
                        #{idx + 1}: {slot === 'OFF' ? 'OFF' : patterns.find((p) => p.id === slot)?.code || slot} ✕
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </form>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">{tr('Tanggal', 'Date')}</th>
                    <th className="px-4 py-3">{tr('Karyawan', 'Employee')}</th>
                    <th className="px-4 py-3">{tr('Shift', 'Shift')}</th>
                    <th className="px-4 py-3">{tr('Jam', 'Time')}</th>
                  </tr>
                </thead>
                {loading ? (
                  <TableSkeleton rows={6} columns={4} />
                ) : (
                <tbody className="divide-y divide-slate-100">
                  {roster.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                        {tr('Belum ada roster untuk rentang tanggal ini.', 'No roster for this date range yet.')}
                      </td>
                    </tr>
                  ) : (
                    roster.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-2.5 font-mono font-semibold text-slate-700">{formatDate(entry.date)}</td>
                        <td className="px-4 py-2.5">
                          {entry.full_name} <span className="text-[10px] text-slate-400">({entry.nik})</span>
                        </td>
                        <td className="px-4 py-2.5">
                          {entry.is_off ? (
                            <span className="font-semibold text-rose-600">{tr('Libur', 'Day off')}</span>
                          ) : (
                            entry.shift_name || '-'
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-mono">
                          {entry.is_off ? '-' : `${entry.start_time || '-'} - ${entry.end_time || '-'}`}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                )}
              </table>
            </div>
          </div>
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
                    cell: (ot) => <span className="font-semibold text-slate-900">{ot.full_name}</span>,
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
                    cell: (ot) => <span className="font-bold text-slate-900">{ot.planned_hours} {tr('Jam', 'Hours')}</span>,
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
                    cell: (ot) => <span className="italic text-slate-600 max-w-xs block truncate">{ot.reason}</span>,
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
                            className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700"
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
            <div key={sp.id} className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-2xs space-y-3 relative flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-lg">
                    {sp.code}
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium">{tr('Istirahat', 'Break')} {sp.break_minutes}m</span>
                </div>
                <h3 className="font-extrabold text-slate-900 text-base">{sp.name}</h3>
                <div className="text-xl font-mono font-black text-slate-800 pt-1">
                  {sp.start_time} - {sp.end_time}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setEditingPattern({ ...sp })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 text-slate-700 text-xs font-semibold transition cursor-pointer"
                >
                  <Edit size={13} />
                  <span>{tr('Ubah Jam Kerja', 'Edit Work Hours')}</span>
                </button>

                {sp.id !== 'shift-reg' && (
                  <button
                    type="button"
                    onClick={() => handleDeletePattern(sp.id, sp.name)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    title={tr('Hapus Pola Shift', 'Delete Shift Pattern')}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>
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
                  cell: (sw) => <span className="font-semibold text-zinc-900">{sw.requester_name}</span>,
                },
                {
                  id: 'target',
                  header: tr('Rekan Pengganti', 'Target Colleague'),
                  sortValue: (sw) => sw.target_name || '',
                  cell: (sw) => <span className="font-medium text-zinc-800">{sw.target_name}</span>,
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
                          className="h-7 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700"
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
      {showPatternModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) setShowPatternModal(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-base text-slate-900">{tr('Tambah Pola Shift Baru', 'Add New Shift Pattern')}</h3>
            <form onSubmit={handleCreatePattern} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-medium mb-1">{tr('Nama Pola Shift *', 'Shift Pattern Name *')}</label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder={tr('Shift Malam Operasional...', 'Night Shift Operations...')}
                  className="w-full p-2.5 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">{tr('Kode *', 'Code *')}</label>
                <input
                  type="text"
                  required
                  value={pCode}
                  onChange={(e) => setPCode(e.target.value)}
                  placeholder={tr('malam', 'night')}
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">{tr('Jam Mulai', 'Start Time')}</label>
                  <input
                    type="time"
                    required
                    value={pStart}
                    onChange={(e) => setPStart(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-medium mb-1">{tr('Jam Selesai', 'End Time')}</label>
                  <input
                    type="time"
                    required
                    value={pEnd}
                    onChange={(e) => setPEnd(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">{tr('Istirahat (Menit)', 'Break (Minutes)')}</label>
                <input
                  type="number"
                  value={pBreak}
                  onChange={(e) => setPBreak(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPatternModal(false)}
                  className="px-4 py-2 text-slate-600 font-semibold rounded-xl hover:bg-slate-100 text-xs"
                >
                  {tr('Batal', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 text-white font-bold rounded-xl shadow-md text-xs hover:bg-blue-700"
                >
                  {tr('Simpan Pola', 'Save Pattern')}
                </button>
              </div>
            </form>

            {/* Rotating Shift Generator */}
            <form onSubmit={handleGenerateRotation} className="border-t border-slate-100 pt-3 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800">{tr('Generator Rotasi Shift Otomatis', 'Auto Rotating Roster Generator')}</span>
                <div className="flex items-center gap-2">
                  <label className="text-[11px] text-slate-500">{tr('Durasi (hari):', 'Days:')}</label>
                  <input
                    type="number"
                    min="1"
                    max="62"
                    value={rotDays}
                    onChange={(e) => setRotDays(e.target.value)}
                    className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={generatingRoster}
                    className="rounded-xl bg-emerald-600 px-3.5 py-1.5 font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    {generatingRoster ? tr('Menyusun...', 'Generating...') : tr('Generate Rotasi', 'Generate Rotation')}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] font-semibold text-slate-500 mb-1">{tr('Pilih Karyawan (multi-pilih)', 'Select Employees')}</p>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 rounded-xl border border-slate-200 bg-slate-50">
                    {employees.map((emp) => {
                      const active = rotEmpIds.includes(emp.id);
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() =>
                            setRotEmpIds((prev) =>
                              active ? prev.filter((x) => x !== emp.id) : [...prev, emp.id]
                            )
                          }
                          className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            active ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
                          }`}
                        >
                          {emp.full_name}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-slate-500 mb-1">
                    {tr('Urutan Pola Rotasi (klik untuk tambah, klik badge untuk hapus)', 'Rotation Sequence (click to append)')}
                  </p>
                  <div className="flex flex-wrap gap-1 mb-1.5">
                    {patterns.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setRotPatternSeq((prev) => [...prev, p.id])}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
                      >
                        + {p.name}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setRotPatternSeq((prev) => [...prev, 'OFF'])}
                      className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-[11px] font-semibold text-rose-700 cursor-pointer"
                    >
                      + OFF
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {rotPatternSeq.map((slot, idx) => (
                      <button
                        key={`${slot}-${idx}`}
                        type="button"
                        onClick={() => setRotPatternSeq((prev) => prev.filter((_, i) => i !== idx))}
                        className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold cursor-pointer"
                        title="Klik untuk hapus"
                      >
                        #{idx + 1}: {slot === 'OFF' ? 'OFF' : patterns.find((p) => p.id === slot)?.code || slot} ✕
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT PATTERN MODAL */}
      {editingPattern && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) setEditingPattern(null);
          }}
        >
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-base text-slate-900">{tr('Ubah Jam Kerja Shift', 'Edit Shift Work Hours')}</h3>
            <form onSubmit={handleUpdatePattern} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-medium mb-1">{tr('Nama Pola Shift *', 'Shift Pattern Name *')}</label>
                <input
                  type="text"
                  required
                  value={editingPattern.name}
                  onChange={(e) => setEditingPattern({ ...editingPattern, name: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">{tr('Kode *', 'Code *')}</label>
                <input
                  type="text"
                  required
                  value={editingPattern.code}
                  onChange={(e) => setEditingPattern({ ...editingPattern, code: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 font-medium mb-1 font-bold text-blue-700">{tr('Jam Masuk', 'Clock In')}</label>
                  <input
                    type="time"
                    required
                    value={editingPattern.start_time}
                    onChange={(e) => setEditingPattern({ ...editingPattern, start_time: e.target.value })}
                    className="w-full p-2 border border-blue-300 rounded-xl font-mono font-bold bg-blue-50/50"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-medium mb-1 font-bold text-blue-700">{tr('Jam Pulang', 'Clock Out')}</label>
                  <input
                    type="time"
                    required
                    value={editingPattern.end_time}
                    onChange={(e) => setEditingPattern({ ...editingPattern, end_time: e.target.value })}
                    className="w-full p-2 border border-blue-300 rounded-xl font-mono font-bold bg-blue-50/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">{tr('Istirahat (Menit)', 'Break (Minutes)')}</label>
                <input
                  type="number"
                  value={editingPattern.break_minutes}
                  onChange={(e) => setEditingPattern({ ...editingPattern, break_minutes: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPattern(null)}
                  className="px-4 py-2 text-slate-600 font-semibold rounded-xl hover:bg-slate-100 text-xs"
                >
                  {tr('Batal', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 text-white font-bold rounded-xl shadow-md text-xs hover:bg-blue-700"
                >
                  {tr('Simpan Perubahan', 'Save Changes')}
                </button>
              </div>
            </form>

            {/* Rotating Shift Generator */}
            <form onSubmit={handleGenerateRotation} className="border-t border-slate-100 pt-3 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800">{tr('Generator Rotasi Shift Otomatis', 'Auto Rotating Roster Generator')}</span>
                <div className="flex items-center gap-2">
                  <label className="text-[11px] text-slate-500">{tr('Durasi (hari):', 'Days:')}</label>
                  <input
                    type="number"
                    min="1"
                    max="62"
                    value={rotDays}
                    onChange={(e) => setRotDays(e.target.value)}
                    className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={generatingRoster}
                    className="rounded-xl bg-emerald-600 px-3.5 py-1.5 font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    {generatingRoster ? tr('Menyusun...', 'Generating...') : tr('Generate Rotasi', 'Generate Rotation')}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] font-semibold text-slate-500 mb-1">{tr('Pilih Karyawan (multi-pilih)', 'Select Employees')}</p>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 rounded-xl border border-slate-200 bg-slate-50">
                    {employees.map((emp) => {
                      const active = rotEmpIds.includes(emp.id);
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() =>
                            setRotEmpIds((prev) =>
                              active ? prev.filter((x) => x !== emp.id) : [...prev, emp.id]
                            )
                          }
                          className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            active ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
                          }`}
                        >
                          {emp.full_name}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-semibold text-slate-500 mb-1">
                    {tr('Urutan Pola Rotasi (klik untuk tambah, klik badge untuk hapus)', 'Rotation Sequence (click to append)')}
                  </p>
                  <div className="flex flex-wrap gap-1 mb-1.5">
                    {patterns.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setRotPatternSeq((prev) => [...prev, p.id])}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
                      >
                        + {p.name}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setRotPatternSeq((prev) => [...prev, 'OFF'])}
                      className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-[11px] font-semibold text-rose-700 cursor-pointer"
                    >
                      + OFF
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {rotPatternSeq.map((slot, idx) => (
                      <button
                        key={`${slot}-${idx}`}
                        type="button"
                        onClick={() => setRotPatternSeq((prev) => prev.filter((_, i) => i !== idx))}
                        className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold cursor-pointer"
                        title="Klik untuk hapus"
                      >
                        #{idx + 1}: {slot === 'OFF' ? 'OFF' : patterns.find((p) => p.id === slot)?.code || slot} ✕
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
