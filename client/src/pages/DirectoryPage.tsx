import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  Search,
  Cake,
  Award,
  Mail,
  Phone,
  IdCard,
  Building2,
  MapPin,
} from 'lucide-react';
import { apiFetch, getToken } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { PageSkeleton } from '../components/Skeleton';
import { EmployeeIdCardModal } from '../components/EmployeeIdCardModal';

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

  if (loading) return <PageSkeleton cards={4} rows={6} />;

  return (
    <div className="space-y-6">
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

      {/* Celebrations Banner */}
      {(celebrations.birthdays.length > 0 || celebrations.anniversaries.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-3xl border border-pink-200 bg-gradient-to-br from-pink-50 to-white p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-black text-pink-800 uppercase tracking-wide">
              <Cake size={15} className="text-pink-600" />
              <span>{tr('Ulang Tahun Bulan Ini', 'Birthdays This Month')}</span>
            </div>
            {celebrations.birthdays.length === 0 ? (
              <p className="text-xs text-slate-400">{tr('Tidak ada ulang tahun bulan ini.', 'No birthdays this month.')}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {celebrations.birthdays.map((b) => (
                  <div key={b.id} className="inline-flex items-center gap-2 rounded-2xl border border-pink-200 bg-white px-3 py-1.5 text-xs">
                    <span className="font-bold text-slate-900">{b.full_name}</span>
                    <span className="rounded-full bg-pink-100 px-2 py-0.5 text-[10px] font-bold text-pink-700">
                      Tgl {b.day}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-black text-amber-800 uppercase tracking-wide">
              <Award size={15} className="text-amber-600" />
              <span>{tr('Anniversary Kerja Bulan Ini', 'Work Anniversaries This Month')}</span>
            </div>
            {celebrations.anniversaries.length === 0 ? (
              <p className="text-xs text-slate-400">{tr('Tidak ada anniversary bulan ini.', 'No anniversaries this month.')}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {celebrations.anniversaries.map((a) => (
                  <div key={a.id} className="inline-flex items-center gap-2 rounded-2xl border border-amber-200 bg-white px-3 py-1.5 text-xs">
                    <span className="font-bold text-slate-900">{a.full_name}</span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                      {a.years} {tr('Tahun', 'Yrs')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr('Cari nama, NIK, atau jabatan...', 'Search name, NIK, or job title...')}
            className="w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-xs"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700"
        >
          <option value="all">{tr('Semua Departemen', 'All Departments')}</option>
          {departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((emp) => (
          <div key={emp.id} className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center font-black text-slate-700">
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
                <h3 className="font-black text-sm text-slate-900 truncate">{emp.full_name}</h3>
                <p className="text-xs text-slate-500 truncate">{emp.job_title}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] font-bold">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-slate-700">{emp.nik}</span>
                  {emp.level_code && (
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700">{emp.level_code}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-slate-600 border-t border-slate-100 pt-3">
              {emp.department_name && (
                <div className="flex items-center gap-2"><Building2 size={13} className="text-slate-400" /> {emp.department_name}</div>
              )}
              {emp.branch_name && (
                <div className="flex items-center gap-2"><MapPin size={13} className="text-slate-400" /> {emp.branch_name}</div>
              )}
              {emp.company_email && (
                <div className="flex items-center gap-2 truncate"><Mail size={13} className="text-slate-400" /> <a href={`mailto:${emp.company_email}`} className="text-blue-600 hover:underline truncate">{emp.company_email}</a></div>
              )}
              {emp.phone && (
                <div className="flex items-center gap-2"><Phone size={13} className="text-slate-400" /> <a href={`tel:${emp.phone}`} className="hover:underline">{emp.phone}</a></div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setCardTarget(emp)}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <IdCard size={14} />
              <span>{tr('Lihat Kartu ID', 'View ID Card')}</span>
            </button>
          </div>
        ))}
      </div>

      <EmployeeIdCardModal
        isOpen={!!cardTarget}
        onClose={() => setCardTarget(null)}
        employee={cardTarget}
        canEdit={false}
      />
    </div>
  );
};
