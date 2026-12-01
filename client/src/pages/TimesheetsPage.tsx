import React, { useEffect, useMemo, useState } from 'react';
import { Clock3, Plus, FolderKanban, Check, X, Trash2 } from 'lucide-react';
import { apiFetch, getLocalDateString } from '../api';
import { useAuth } from '../context/AuthContext';
import { useCompany } from '../context/CompanyContext';
import { useLanguage } from '../context/LanguageContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { PageSkeleton } from '../components/Skeleton';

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
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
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
    await loadProjects();
  };

  const handleLogEntry = async (e: React.FormEvent) => {
    e.preventDefault();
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
    await loadEntries();
  };

  const totals = useMemo(() => {
    const totalHours = entries.reduce((sum, en) => sum + Number(en.hours || 0), 0);
    const billableHours = entries.reduce((sum, en) => sum + (en.billable === 1 ? Number(en.hours || 0) : 0), 0);
    return { totalHours, billableHours };
  }, [entries]);

  const reviewEntry = async (id: string, status: 'approved' | 'rejected') => {
    await apiFetch(`/timesheets/entries/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    await loadEntries();
  };

  const deleteEntry = async (id: string) => {
    await apiFetch(`/timesheets/entries/${id}`, { method: 'DELETE' });
    setEntries((prev) => prev.filter((en) => en.id !== id));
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
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-medium text-slate-500">{tr('Total Jam', 'Total Hours')}</p>
            <p className="mt-1 text-lg font-black text-slate-900 tabular-nums">{totals.totalHours}h</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-medium text-slate-500">{tr('Jam Billable', 'Billable Hours')}</p>
            <p className="mt-1 text-lg font-black text-emerald-700 tabular-nums">{totals.billableHours}h</p>
          </div>
        </div>

        {/* Segmented Tabs */}
        <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setEssTab('entries')}
            className={`rounded-xl py-2 transition cursor-pointer ${
              essTab === 'entries' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            {tr('Riwayat', 'Entries')} ({entries.length})
          </button>
          <button
            type="button"
            onClick={() => setEssTab('projects')}
            className={`rounded-xl py-2 transition cursor-pointer ${
              essTab === 'projects' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            {tr('Proyek', 'Projects')} ({projects.length})
          </button>
        </div>

        {essTab === 'projects' ? (
          <div className="space-y-2.5">
            {projects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
                {tr('Belum ada proyek timesheet.', 'No timesheet projects yet.')}
              </div>
            ) : (
              projects.map((p) => {
                const pct = p.budget_hours > 0 ? Math.min(100, Math.round((p.logged_hours / p.budget_hours) * 100)) : 0;
                return (
                  <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-violet-700 bg-violet-50 px-2.5 py-0.5 rounded-full">
                        <FolderKanban size={11} /> {p.code}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 truncate">{p.client_name || 'Internal'}</span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-sm">{p.name}</h3>
                    <div className="text-xs text-slate-600 flex justify-between items-center">
                      <span className="tabular-nums">
                        {p.logged_hours}h {p.budget_hours > 0 ? `/ ${p.budget_hours}h` : ''}
                      </span>
                      <span className="font-semibold text-emerald-700">
                        Rp {Number(p.billable_amount || 0).toLocaleString('id-ID')}
                      </span>
                    </div>
                    {p.budget_hours > 0 && (
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-violet-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {entries.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
                {tr('Belum ada entri timesheet. Ketuk + Catat Jam untuk mulai.', 'No timesheet entries yet. Tap + Log Time to add one.')}
              </div>
            ) : (
              entries.map((en) => (
                <div key={en.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-violet-700">{en.project_code}</span>
                        <span className="text-xs font-bold text-slate-900 truncate">{en.project_name}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                        {en.description || tr('Tanpa catatan aktivitas', 'No activity notes')}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        en.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-700'
                          : en.status === 'rejected'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {en.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px] text-slate-500">
                    <div className="flex items-center gap-2">
                      <span className="font-mono">{en.work_date}</span>
                      <span>·</span>
                      <span className="font-bold text-slate-800">{en.hours}h</span>
                      {en.billable === 1 && (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Billable
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteEntry(en.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                      aria-label={tr('Hapus', 'Delete')}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Mobile Log Time Bottom Sheet */}
        {showLogModal && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowLogModal(false);
            }}
          >
            <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">{tr('Catat Jam Kerja', 'Log Project Hours')}</h3>
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
                  className="p-1 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleLogEntry} className="p-5 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Proyek', 'Project')}</label>
                  <select
                    required
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
                  >
                    <option value="">{tr('-- Pilih Proyek --', '-- Select Project --')}</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        [{p.code}] {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Tanggal', 'Date')}</label>
                    <input
                      type="date"
                      required
                      value={workDate}
                      onChange={(e) => setWorkDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Jam Kerja', 'Hours')}</label>
                    <input
                      type="number"
                      step="0.25"
                      min="0.25"
                      max="24"
                      required
                      value={hours}
                      onChange={(e) => setHours(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Aktivitas / Catatan', 'Task / Notes')}</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={tr('Pekerjaan yang diselesaikan...', 'Work completed...')}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <label className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
                  <span>{tr('Jam Billable (Ditagihkan ke Klien)', 'Billable Hours')}</span>
                  <input
                    type="checkbox"
                    checked={billable}
                    onChange={(e) => setBillable(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                </label>
                <button
                  type="submit"
                  disabled={!projectId}
                  style={{ background: palette.gradient, color: palette.onPrimary }}
                  className="w-full rounded-full py-3 text-xs font-bold shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {tr('Simpan Timesheet', 'Save Entry')}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    ) : (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 md:pb-8">
      {!window.location.pathname.startsWith('/app/') && (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Clock3 className="text-violet-600" size={24} />
            {tr('Timesheet Proyek & Billable Hours', 'Project Timesheets')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {tr(
              'Catat alokasi jam kerja per proyek/klien serta pantau utilisasi jam billable.',
              'Log daily project hours, track budgets, and approve billable client work.'
            )}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowProjModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-700 cursor-pointer"
          >
            <Plus size={15} />
            {tr('Tambah Proyek', 'New Project')}
          </button>
        )}
      </div>
      )}

      {/* Project Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {projects.map((p) => {
          const pct = p.budget_hours > 0 ? Math.min(100, Math.round((p.logged_hours / p.budget_hours) * 100)) : 0;
          return (
            <div key={p.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-violet-700 bg-violet-50 px-2.5 py-0.5 rounded-full">
                  <FolderKanban size={12} /> {p.code}
                </span>
                <span className="text-[11px] font-semibold text-slate-500">{p.client_name || 'Internal'}</span>
              </div>
              <h3 className="font-bold text-slate-900 text-sm">{p.name}</h3>
              <div className="text-xs text-slate-600 flex justify-between">
                <span>
                  {p.logged_hours}h {p.budget_hours > 0 ? `/ ${p.budget_hours}h` : ''}
                </span>
                <span className="font-semibold text-emerald-700">
                  Rp {Number(p.billable_amount || 0).toLocaleString('id-ID')}
                </span>
              </div>
              {p.budget_hours > 0 && (
                <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-violet-500 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Log Time Form */}
      <form onSubmit={handleLogEntry} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">{tr('Proyek', 'Project')}</label>
          <select
            required
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          >
            <option value="">{tr('-- Pilih Proyek --', '-- Select Project --')}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                [{p.code}] {p.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">{tr('Tanggal', 'Date')}</label>
          <input
            type="date"
            required
            value={workDate}
            onChange={(e) => setWorkDate(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">{tr('Jam Kerja', 'Hours')}</label>
          <input
            type="number"
            step="0.25"
            min="0.25"
            max="24"
            required
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
        </div>
        <div className="sm:col-span-2 flex gap-2 items-center">
          <div className="flex-1">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">{tr('Aktivitas', 'Task / Notes')}</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={tr('Pekerjaan yang diselesaikan...', 'Work completed...')}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <label className="flex items-center gap-1 text-[11px] font-medium text-slate-600 pt-4">
            <input type="checkbox" checked={billable} onChange={(e) => setBillable(e.target.checked)} />
            Billable
          </label>
          <button
            type="submit"
            disabled={!projectId}
            className="mt-4 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50 cursor-pointer"
          >
            {tr('Catat', 'Log')}
          </button>
        </div>
      </form>

      {/* Entries Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">{tr('Tanggal', 'Date')}</th>
                <th className="px-4 py-3">{tr('Karyawan', 'Employee')}</th>
                <th className="px-4 py-3">{tr('Proyek', 'Project')}</th>
                <th className="px-4 py-3">{tr('Jam', 'Hours')}</th>
                <th className="px-4 py-3">{tr('Catatan', 'Notes')}</th>
                <th className="px-4 py-3">{tr('Status', 'Status')}</th>
                <th className="px-4 py-3 text-right">{tr('Aksi', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    {tr('Belum ada entri timesheet.', 'No timesheet entries yet.')}
                  </td>
                </tr>
              ) : (
                entries.map((en) => (
                  <tr key={en.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono">{en.work_date}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{en.employee_name}</td>
                    <td className="px-4 py-3">
                      <span className="font-mono font-bold text-violet-700">{en.project_code}</span> · {en.project_name}
                    </td>
                    <td className="px-4 py-3 font-bold">
                      {en.hours}h{' '}
                      {en.billable === 1 && (
                        <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700">BILLABLE</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{en.description || '-'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          en.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : en.status === 'rejected'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {en.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {canManage && en.status === 'submitted' && (
                          <>
                            <button
                              type="button"
                              onClick={() => reviewEntry(en.id, 'approved')}
                              className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                            >
                              <Check size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => reviewEntry(en.id, 'rejected')}
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                            >
                              <X size={14} />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteEntry(en.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Project Modal */}
      {showProjModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden rounded-3xl shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
              <h3 className="font-bold text-slate-900">{tr('Buat Proyek Timesheet', 'New Timesheet Project')}</h3>
              <button type="button" onClick={() => setShowProjModal(false)} className="p-1 text-slate-400 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateProject} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Kode Proyek', 'Code')}</label>
                  <input type="text" required value={pCode} onChange={(e) => setPCode(e.target.value)} placeholder="PRJ-01" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Klien', 'Client')}</label>
                  <input type="text" value={pClient} onChange={(e) => setPClient(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Nama Proyek', 'Project Name')}</label>
                <input type="text" required value={pName} onChange={(e) => setPName(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Tarif/Jam (Rp)', 'Hourly Rate')}</label>
                  <input type="number" value={pRate} onChange={(e) => setPRate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Budget Jam', 'Budget Hours')}</label>
                  <input type="number" value={pBudget} onChange={(e) => setPBudget(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowProjModal(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">
                  {tr('Batal', 'Cancel')}
                </button>
                <button type="submit" className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                  {tr('Simpan Proyek', 'Save Project')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    )}
    </EssSubpageShell>
  );
};
