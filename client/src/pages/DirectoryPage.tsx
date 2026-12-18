import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  Search,
  Cake,
  Award,
  Mail,
  Phone,
  IdCard,
  MapPin,
} from 'lucide-react';
import { apiFetch, getToken } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { PageSkeleton } from '../components/Skeleton';
import { EmployeeIdCardModal } from '../components/EmployeeIdCardModal';
import { EssSubpageShell } from '../components/EssSubpageShell';

export const DirectoryPage: React.FC = () => {
  const { tr } = useLanguage();
  const [directory, setDirectory] = useState<any[]>([]);
  const [celebrations, setCelebrations] = useState<{ birthdays: any[]; anniversaries: any[] }>({
    birthdays: [],
    anniversaries: [],
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [cardTarget, setCardTarget] = useState<any>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiFetch('/employees/directory'),
      apiFetch('/employees/celebrations').catch(() => ({ birthdays: [], anniversaries: [] })),
    ])
      .then(([dirRes, celRes]) => {
        setDirectory(dirRes.directory || []);
        setCelebrations({
          birthdays: celRes.birthdays || [],
          anniversaries: celRes.anniversaries || [],
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const departments = useMemo(
    () => Array.from(new Set(directory.map((e) => e.department_name).filter(Boolean))).sort(),
    [directory]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return directory.filter((e) => {
      if (deptFilter !== 'all' && e.department_name !== deptFilter) return false;
      if (!q) return true;
      return (
        String(e.full_name || '').toLowerCase().includes(q) ||
        String(e.nik || '').toLowerCase().includes(q) ||
        String(e.job_title || '').toLowerCase().includes(q) ||
        String(e.department_name || '').toLowerCase().includes(q)
      );
    });
  }, [directory, search, deptFilter]);

  return (
    <EssSubpageShell
      title={tr('Direktori Rekan', 'Employee Directory')}
    >
    {loading ? (
      <PageSkeleton cards={4} rows={6} />
    ) : (
    <div className="space-y-4">
      {!window.location.pathname.startsWith('/app/') && (
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Users size={24} className="text-blue-600" />
            <span>{tr('Direktori & Perayaan Karyawan', 'Employee Directory & Celebrations')}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {tr(
              'Temukan kontak rekan kerja, kartu ID digital, serta ulang tahun & anniversary bulan ini.',
              'Browse colleague contacts, digital ID cards, and this month’s birthdays & work anniversaries.'
            )}
          </p>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={tr('Cari nama, jabatan, atau divisi...', 'Search name, role, or department...')}
          className="w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Department Filter Pills */}
      {departments.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setDeptFilter('all')}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
              deptFilter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tr('Semua', 'All')} ({directory.length})
          </button>
          {departments.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDeptFilter(d)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                deptFilter === d
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      )}

      {/* Compact Celebrations Strip */}
      {(celebrations.birthdays.length > 0 || celebrations.anniversaries.length > 0) && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {celebrations.birthdays.map((b) => (
            <div
              key={`bd-${b.id}`}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50/80 px-3 py-1 text-[11px] text-pink-900"
            >
              <Cake size={12} className="text-pink-600" />
              <span className="font-semibold">{b.full_name}</span>
              <span className="text-pink-600 font-bold">· {b.day}</span>
            </div>
          ))}
          {celebrations.anniversaries.map((a) => (
            <div
              key={`an-${a.id}`}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50/80 px-3 py-1 text-[11px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/20 dark:text-amber-200"
            >
              <Award size={12} className="text-amber-600 dark:text-amber-300" />
              <span className="font-semibold">{a.full_name}</span>
              <span className="text-amber-700 dark:text-amber-300 font-bold">· {a.years} {tr('th', 'yr')}</span>
            </div>
          ))}
        </div>
      )}

      {/* Clean Contact List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
          {tr('Tidak ada rekan kerja yang cocok.', 'No matching colleagues found.')}
        </div>
      ) : (
        <div className={`grid gap-2.5 ${window.location.pathname.startsWith('/app/') ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'}`}>
          {filtered.map((emp) => (
            <div
              key={emp.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs flex items-center gap-3"
            >
              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-blue-50 border border-slate-200/80 flex items-center justify-center font-bold text-xs text-blue-700 dark:bg-blue-500/20 dark:border-blue-500/30 dark:text-blue-200">
                {emp.photo_url ? (
                  <img
                    src={`${emp.photo_url}&token=${encodeURIComponent(getToken() || '')}`}
                    alt={emp.full_name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  (emp.full_name || 'U').slice(0, 2).toUpperCase()
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-bold text-sm text-slate-900 truncate">{emp.full_name}</h3>
                  {emp.level_code && (
                    <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                      {emp.level_code}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 truncate">
                  {[emp.job_title, emp.department_name].filter(Boolean).join(' · ') || '-'}
                </p>
                {emp.branch_name && (
                  <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                    <MapPin size={11} className="shrink-0" />
                    <span className="truncate">{emp.branch_name}</span>
                  </p>
                )}
              </div>

              <div className="shrink-0 flex items-center gap-1.5">
                {emp.phone && (
                  <a
                    href={`tel:${emp.phone}`}
                    className="w-8 h-8 rounded-full bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-600 flex items-center justify-center transition"
                    title={emp.phone}
                    aria-label="Call"
                  >
                    <Phone size={14} />
                  </a>
                )}
                {emp.company_email && (
                  <a
                    href={`mailto:${emp.company_email}`}
                    className="w-8 h-8 rounded-full bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 flex items-center justify-center transition"
                    title={emp.company_email}
                    aria-label="Email"
                  >
                    <Mail size={14} />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setCardTarget(emp)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition cursor-pointer"
                  title={tr('Kartu ID', 'ID Card')}
                  aria-label="ID Card"
                >
                  <IdCard size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <EmployeeIdCardModal
        isOpen={!!cardTarget}
        onClose={() => setCardTarget(null)}
        employee={cardTarget}
        canEdit={false}
      />
    </div>
    )}
    </EssSubpageShell>
  );
};
