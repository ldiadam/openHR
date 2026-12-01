import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plane,
  Sparkles,
  CheckSquare,
  Copy,
  Check,
  Rss,
} from 'lucide-react';
import { apiFetchCached } from '../utils/offlineCache';
import { getLocalDateString } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { PageSkeleton } from '../components/Skeleton';

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

function formatDuration(minutes?: number | null): string {
  const mins = Number(minutes || 0);
  if (!mins) return '-';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export const EmployeeCalendar: React.FC = () => {
  const { tr, lang, formatDate } = useLanguage();
  const { palette, isModuleEnabled } = useCompany();
  const todayISO = getLocalDateString();

  const [selectedDay, setSelectedDay] = useState(todayISO);
  const [activeMonth, setActiveMonth] = useState(todayISO.slice(0, 7));
  const [records, setRecords] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedIcs, setCopiedIcs] = useState(false);

  const subscribeHttpUrl = `${window.location.origin}/api/public/holidays.ics`;
  const subscribeWebcalUrl = subscribeHttpUrl.replace(/^https?:\/\//i, 'webcal://');

  const copySubscribeUrl = () => {
    navigator.clipboard?.writeText(subscribeHttpUrl);
    setCopiedIcs(true);
    setTimeout(() => setCopiedIcs(false), 2000);
  };

  const activeYear = activeMonth.slice(0, 4);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const attendanceReq = isModuleEnabled('attendance')
      ? apiFetchCached(`/attendance/my?month=${activeMonth}`).catch(() => ({ records: [] }))
      : Promise.resolve({ records: [] });

    const holidaysReq = isModuleEnabled('leave')
      ? apiFetchCached(`/leave/holidays?year=${activeYear}`).catch(() => ({ holidays: [] }))
      : Promise.resolve({ holidays: [] });

    const leaveReq = isModuleEnabled('leave')
      ? apiFetchCached('/leave/requests?scope=mine').catch(() => ({ requests: [] }))
      : Promise.resolve({ requests: [] });

    const tasksReq = isModuleEnabled('tasks')
      ? apiFetchCached('/tasks?tab=all').catch(() => ({ tasks: [] }))
      : Promise.resolve({ tasks: [] });

    Promise.all([attendanceReq, holidaysReq, leaveReq, tasksReq])
      .then(([attRes, holRes, lvRes, taskRes]) => {
        if (cancelled) return;
        setRecords(attRes?.records || []);
        setHolidays(holRes?.holidays || []);
        setLeaves((lvRes?.requests || []).filter((r: any) => r.status === 'approved' || r.status === 'pending'));
        setTasks(taskRes?.tasks || []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeMonth, activeYear, isModuleEnabled]);

  const recordMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const r of records) {
      if (r.date) map.set(r.date, r);
    }
    return map;
  }, [records]);

  const holidayMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const h of holidays) {
      if (h.date) map.set(h.date, h);
    }
    return map;
  }, [holidays]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const t of tasks) {
      const due = String(t.due_at || '').slice(0, 10);
      if (!due) continue;
      const list = map.get(due) || [];
      list.push(t);
      map.set(due, list);
    }
    return map;
  }, [tasks]);

  const monthTasks = useMemo(
    () =>
      tasks
        .filter((t) => String(t.due_at || '').startsWith(activeMonth))
        .sort((a, b) => String(a.due_at || '').localeCompare(String(b.due_at || ''))),
    [tasks, activeMonth]
  );

  const leaveForDate = (iso: string) =>
    leaves.find(
      (lv) =>
        lv.start_date &&
        lv.end_date &&
        iso >= String(lv.start_date).slice(0, 10) &&
        iso <= String(lv.end_date).slice(0, 10)
    );

  const monthLabel = useMemo(() => {
    const [y, m] = activeMonth.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }, [activeMonth, lang]);

  const calendarCells = useMemo(() => {
    const [y, m] = activeMonth.split('-').map(Number);
    const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells: Array<{ iso: string | null; dayNum: number; isWeekend: boolean }> = [];

    for (let i = 0; i < firstDow; i++) {
      cells.push({ iso: null, dayNum: 0, isWeekend: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${activeMonth}-${String(d).padStart(2, '0')}`;
      const dow = (firstDow + d - 1) % 7;
      cells.push({ iso, dayNum: d, isWeekend: dow === 0 || dow === 6 });
    }
    return cells;
  }, [activeMonth]);

  const monthHolidays = useMemo(
    () => holidays.filter((h) => String(h.date || '').startsWith(activeMonth)),
    [holidays, activeMonth]
  );

  const monthStats = useMemo(() => {
    let present = 0;
    let late = 0;
    for (const r of records) {
      if (r.status === 'late') late += 1;
      else if (r.status === 'present') present += 1;
    }
    return {
      present,
      late,
      holidays: monthHolidays.length,
      openTasks: monthTasks.filter((t) => t.status !== 'approved' && t.status !== 'rejected').length,
    };
  }, [records, monthHolidays, monthTasks]);

  const selectedRecord = recordMap.get(selectedDay);
  const selectedHoliday = holidayMap.get(selectedDay);
  const selectedLeave = leaveForDate(selectedDay);
  const selectedTasks = tasksByDate.get(selectedDay) || [];
  const selectedDow = new Date(`${selectedDay}T00:00:00`).getDay();
  const isSelectedWeekend = selectedDow === 0 || selectedDow === 6;

  const weekdayHeaders =
    lang === 'id'
      ? ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const goToMonth = (nextMonth: string) => {
    setActiveMonth(nextMonth);
    if (!selectedDay.startsWith(nextMonth)) {
      setSelectedDay(nextMonth === todayISO.slice(0, 7) ? todayISO : `${nextMonth}-01`);
    }
  };

  return (
    <div className="max-w-md mx-auto pb-8">
      {/* Colored Hero Header */}
      <div
        className="sticky top-0 z-30 px-4 pt-5 pb-5 rounded-b-[28px] shadow-sm"
        style={{ background: palette.gradient, color: palette.onPrimary, viewTransitionName: 'ess-hero' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              to="/app"
              viewTransition
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
              aria-label={tr('Kembali', 'Back')}
            >
              <ArrowLeft size={18} />
            </Link>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">{tr('Kalender Kerja', 'Work Calendar')}</h2>
              <p className="text-[11px] opacity-80 truncate">{monthLabel}</p>
            </div>
          </div>
          {activeMonth !== todayISO.slice(0, 7) || selectedDay !== todayISO ? (
            <button
              type="button"
              onClick={() => {
                setActiveMonth(todayISO.slice(0, 7));
                setSelectedDay(todayISO);
              }}
              className="px-3 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-[11px] font-bold cursor-pointer"
            >
              {tr('Hari Ini', 'Today')}
            </button>
          ) : (
            <span className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
              <Calendar size={18} />
            </span>
          )}
        </div>
      </div>

      {loading ? (
        <div className="p-4">
          <PageSkeleton />
        </div>
      ) : (
        <div className="px-4 pt-4 space-y-4">
          {/* Monthly Calendar Grid Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => goToMonth(shiftMonth(activeMonth, -1))}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label={tr('Bulan sebelumnya', 'Previous month')}
              >
                <ChevronLeft size={17} />
              </button>
              <span className="text-sm font-bold text-slate-900">{monthLabel}</span>
              <button
                type="button"
                onClick={() => goToMonth(shiftMonth(activeMonth, 1))}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label={tr('Bulan berikutnya', 'Next month')}
              >
                <ChevronRight size={17} />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {weekdayHeaders.map((lbl, idx) => (
                <div
                  key={lbl}
                  className={`py-1 text-[10px] font-bold uppercase ${
                    idx === 0 || idx === 6 ? 'text-rose-400' : 'text-slate-400'
                  }`}
                >
                  {lbl}
                </div>
              ))}

              {calendarCells.map((cell, idx) => {
                if (!cell.iso) {
                  return <div key={`pad-${idx}`} className="h-10" />;
                }
                const rec = recordMap.get(cell.iso);
                const hol = holidayMap.get(cell.iso);
                const lv = leaveForDate(cell.iso);
                const dayTasks = tasksByDate.get(cell.iso) || [];
                const hasOpenTask = dayTasks.some((t) => t.status !== 'approved' && t.status !== 'rejected');
                const isSelected = cell.iso === selectedDay;
                const isToday = cell.iso === todayISO;

                let dotColor: string | null = null;
                if (hol) dotColor = '#E11D48';
                else if (lv) dotColor = '#0284C7';
                else if (rec?.status === 'late') dotColor = '#D97706';
                else if (rec?.status === 'present') dotColor = '#059669';

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDay(cell.iso!)}
                    className={`h-10 rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition cursor-pointer ${
                      isSelected
                        ? 'text-white shadow-xs'
                        : isToday
                          ? 'bg-slate-100 text-slate-900 ring-1 ring-slate-300'
                          : cell.isWeekend || hol
                            ? 'text-rose-600 hover:bg-rose-50/60'
                            : 'text-slate-700 hover:bg-slate-50'
                    }`}
                    style={isSelected ? { backgroundColor: palette.primary } : undefined}
                  >
                    <span className="leading-none">{cell.dayNum}</span>
                    <span className="flex items-center gap-0.5 h-1.5">
                      {dotColor && (
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: isSelected ? '#FFFFFF' : dotColor }}
                        />
                      )}
                      {dayTasks.length > 0 && (
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: isSelected
                              ? '#FFFFFF'
                              : hasOpenTask
                                ? '#7C3AED'
                                : '#94A3B8',
                          }}
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-slate-100 pt-2.5 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-600" />
                {tr('Hadir', 'Present')}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-600" />
                {tr('Terlambat', 'Late')}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-sky-600" />
                {tr('Cuti', 'Leave')}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-rose-600" />
                {tr('Libur', 'Holiday')}
              </span>
              {isModuleEnabled('tasks') && (
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-violet-600" />
                  {tr('Tugas (TMS)', 'Task Due')}
                </span>
              )}
            </div>
          </div>

          {/* Monthly Summary Strip */}
          <div className={`grid gap-2 ${isModuleEnabled('tasks') ? 'grid-cols-4' : 'grid-cols-3'}`}>
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-2.5 text-center">
              <p className="text-[9px] font-bold uppercase text-emerald-700">{tr('Hadir', 'Present')}</p>
              <p className="mt-0.5 text-base font-bold text-emerald-900">{monthStats.present}</p>
            </div>
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-2.5 text-center">
              <p className="text-[9px] font-bold uppercase text-amber-700">{tr('Terlambat', 'Late')}</p>
              <p className="mt-0.5 text-base font-bold text-amber-900">{monthStats.late}</p>
            </div>
            <div className="rounded-2xl border border-rose-200/80 bg-rose-50/50 p-2.5 text-center">
              <p className="text-[9px] font-bold uppercase text-rose-700">{tr('Libur', 'Holidays')}</p>
              <p className="mt-0.5 text-base font-bold text-rose-900">{monthStats.holidays}</p>
            </div>
            {isModuleEnabled('tasks') && (
              <div className="rounded-2xl border border-violet-200/80 bg-violet-50/50 p-2.5 text-center">
                <p className="text-[9px] font-bold uppercase text-violet-700">{tr('Deadline', 'Tasks')}</p>
                <p className="mt-0.5 text-base font-bold text-violet-900">{monthStats.openTasks}</p>
              </div>
            )}
          </div>

          {/* Selected Day Detail Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">{formatDate(selectedDay)}</h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  selectedHoliday
                    ? 'bg-rose-100 text-rose-700'
                    : selectedLeave
                      ? 'bg-sky-100 text-sky-700'
                      : selectedRecord?.status === 'late'
                        ? 'bg-amber-100 text-amber-800'
                        : selectedRecord?.status === 'present'
                          ? 'bg-emerald-100 text-emerald-800'
                          : isSelectedWeekend
                            ? 'bg-slate-100 text-slate-600'
                            : 'bg-slate-100 text-slate-700'
                }`}
              >
                {selectedHoliday
                  ? tr('Hari Libur', 'Holiday')
                  : selectedLeave
                    ? selectedLeave.status === 'approved'
                      ? tr('Cuti Disetujui', 'Approved Leave')
                      : tr('Cuti Menunggu', 'Pending Leave')
                    : selectedRecord?.status === 'late'
                      ? tr('Terlambat', 'Late')
                      : selectedRecord?.status === 'present'
                        ? tr('Hadir', 'Present')
                        : isSelectedWeekend
                          ? tr('Akhir Pekan', 'Weekend')
                          : tr('Hari Kerja', 'Workday')}
              </span>
            </div>

            {selectedHoliday && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                <Sparkles size={15} className="mt-0.5 shrink-0 text-rose-600" />
                <div>
                  <p className="font-bold">{selectedHoliday.name}</p>
                  <p className="text-[11px] text-rose-700">
                    {selectedHoliday.type === 'cuti_bersama'
                      ? tr('Cuti Bersama', 'Joint Holiday (Cuti Bersama)')
                      : tr('Hari Libur Nasional', 'National Holiday')}
                  </p>
                </div>
              </div>
            )}

            {selectedLeave && (
              <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
                <Plane size={15} className="mt-0.5 shrink-0 text-sky-600" />
                <div>
                  <p className="font-bold">
                    {selectedLeave.leave_type_name || tr('Pengajuan Cuti', 'Leave Request')}
                  </p>
                  <p className="text-[11px] text-sky-700">
                    {formatDate(selectedLeave.start_date)} – {formatDate(selectedLeave.end_date)}
                  </p>
                </div>
              </div>
            )}

            {selectedTasks.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-violet-700">
                  {tr('Deadline Tugas (TMS)', 'Task Deadlines (TMS)')}
                </p>
                {selectedTasks.map((task) => {
                  const isClosed = task.status === 'approved' || task.status === 'rejected';
                  const isOverdue = !isClosed && String(task.due_at || '').slice(0, 10) < todayISO;
                  const dueTime = String(task.due_at || '').slice(11, 16);
                  return (
                    <Link
                      key={task.id}
                      to={`/app/tasks/${task.id}`}
                      className="flex items-start justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50/70 p-2.5 text-xs hover:bg-violet-50 transition"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <CheckSquare size={14} className="mt-0.5 shrink-0 text-violet-600" />
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{task.title}</p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {task.reference_code ? `${task.reference_code} · ` : ''}
                            {dueTime ? `${tr('Batas', 'Due')} ${dueTime}` : ''}
                            {task.assignee_name ? ` · ${task.assignee_name}` : ''}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                          isOverdue
                            ? 'bg-rose-100 text-rose-700'
                            : isClosed
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-violet-100 text-violet-800'
                        }`}
                      >
                        {isOverdue ? tr('Terlambat', 'Overdue') : task.status}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}

            {selectedRecord ? (
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                <div>
                  <p className="text-[10px] font-semibold uppercase text-slate-400">
                    {tr('Masuk', 'Clock In')}
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-slate-900">
                    {selectedRecord.clock_in_time || '--:--'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-slate-400">
                    {tr('Pulang', 'Clock Out')}
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-slate-900">
                    {selectedRecord.clock_out_time || '--:--'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-slate-400">
                    {tr('Durasi', 'Duration')}
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-slate-900">
                    {formatDuration(selectedRecord.actual_work_minutes)}
                  </p>
                </div>
                {Number(selectedRecord.late_minutes || 0) > 0 && (
                  <div className="col-span-3 border-t border-slate-200 pt-2 text-[11px] font-semibold text-amber-700">
                    {tr(
                      `Terlambat ${selectedRecord.late_minutes} menit`,
                      `Late by ${selectedRecord.late_minutes} minutes`
                    )}
                  </div>
                )}
              </div>
            ) : !selectedHoliday && !selectedLeave && selectedTasks.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
                <Clock size={14} className="shrink-0 text-slate-400" />
                <span>
                  {isSelectedWeekend
                    ? tr('Hari libur akhir pekan — tidak ada jadwal kerja.', 'Weekend off — no scheduled shift.')
                    : selectedDay > todayISO
                      ? tr('Belum ada catatan absensi untuk tanggal ini.', 'No attendance recorded for this date yet.')
                      : tr('Tidak ada catatan absensi pada tanggal ini.', 'No attendance record on this date.')}
                </span>
              </div>
            ) : null}
          </div>

          {/* Holidays This Month */}
          {monthHolidays.length > 0 && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                {tr('Hari Libur Bulan Ini', 'Holidays This Month')}
              </h4>
              <div className="space-y-1.5">
                {monthHolidays.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setSelectedDay(h.date)}
                    className="flex w-full items-center justify-between rounded-xl bg-rose-50/60 px-3 py-2 text-left text-xs hover:bg-rose-50 cursor-pointer"
                  >
                    <span className="font-semibold text-slate-900">{h.name}</span>
                    <span className="font-mono text-[11px] text-rose-700">{formatDate(h.date)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Task Deadlines This Month */}
          {isModuleEnabled('tasks') && monthTasks.length > 0 && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                {tr('Deadline Tugas Bulan Ini (TMS)', 'Task Deadlines This Month (TMS)')}
              </h4>
              <div className="space-y-1.5">
                {monthTasks.map((t) => {
                  const dueDate = String(t.due_at || '').slice(0, 10);
                  const isClosed = t.status === 'approved' || t.status === 'rejected';
                  const isOverdue = !isClosed && dueDate < todayISO;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedDay(dueDate)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl bg-violet-50/60 px-3 py-2 text-left text-xs hover:bg-violet-50 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{t.title}</p>
                        <p className="text-[10px] text-slate-500 truncate">
                          {t.reference_code ? `${t.reference_code} · ` : ''}
                          {t.status}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 font-mono text-[11px] font-semibold ${
                          isOverdue ? 'text-rose-600' : 'text-violet-700'
                        }`}
                      >
                        {formatDate(dueDate)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Subscribe to Company Holidays ICS */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-2.5">
            <div className="flex items-center gap-2">
              <Rss size={14} className="text-blue-600 shrink-0" />
              <h4 className="text-xs font-bold text-slate-900">
                {tr('Langganan Kalender Libur (.ics)', 'Subscribe to Holidays (.ics)')}
              </h4>
            </div>
            <p className="text-[11px] text-slate-500">
              {tr(
                'Sinkronkan hari libur nasional & perusahaan ke Google Calendar, Apple Calendar, atau Outlook.',
                'Sync national & company holidays to Google Calendar, Apple Calendar, or Outlook.'
              )}
            </p>
            <div className="flex items-center gap-2">
              <a
                href={subscribeWebcalUrl}
                className="flex-1 text-center rounded-xl bg-slate-900 px-3 py-2 text-[11px] font-bold text-white hover:bg-slate-800"
              >
                {tr('Langganan Kalender', 'Subscribe Calendar')}
              </a>
              <button
                type="button"
                onClick={copySubscribeUrl}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {copiedIcs ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                <span>{copiedIcs ? tr('Disalin', 'Copied') : tr('Salin URL', 'Copy URL')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
