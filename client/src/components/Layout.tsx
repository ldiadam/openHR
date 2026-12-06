import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Users,
  Clock,
  Calendar,
  Layers,
  DollarSign,
  FileText,
  Settings,
  LogOut,
  Menu,
  X,
  CreditCard,
  Receipt,
  Wallet,
  Wifi,
  WifiOff,
  UserCircle,
  Home,
  FileCheck,
  PenLine,
  CheckSquare,
  Megaphone,
  Laptop,
  UserMinus,
  Award,
  Briefcase,
  Contact,
  ShieldAlert,
  GraduationCap,
  HeartHandshake,
  Sparkles,
  BarChart3,
  LifeBuoy,
  Monitor,
  Clock3,
  Plane,
  ChevronDown,
  ChevronRight,
  Search,
  CalendarClock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import { getOfflineQueue, syncOfflineQueue } from '../api';
import { Toaster } from '@/components/ui/sonner';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Badge } from '@/components/ui/badge';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout, isOwnerAdmin, isManager, isFinance, isEmployee } = useAuth();
  const { t, tr } = useLanguage();
  const { companyName, isCustomCompany, initials, legalName, logoUrl, isModuleEnabled } = useCompany();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [navSearch, setNavSearch] = useState('');
  const [commandOpen, setCommandOpen] = useState(false);
  const [sidebarMode, setSidebarMode] = useState<'admin' | 'ess'>(() =>
    location.pathname.startsWith('/app') ? 'ess' : 'admin'
  );

  useEffect(() => {
    if (isEmployee) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isEmployee]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [offlineCount, setOfflineCount] = useState(getOfflineQueue().length);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      setSyncing(true);
      await syncOfflineQueue();
      setOfflineCount(getOfflineQueue().length);
      setSyncing(false);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setOfflineCount(getOfflineQueue().length);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const interval = setInterval(() => {
      setOfflineCount(getOfflineQueue().length);
    }, 5000);

    // Auto-sync any punches queued while offline as soon as the app opens online
    if (navigator.onLine && getOfflineQueue().length > 0) {
      setSyncing(true);
      syncOfflineQueue()
        .then(() => setOfflineCount(getOfflineQueue().length))
        .finally(() => setSyncing(false));
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const handleManualSync = async () => {
    setSyncing(true);
    setSyncNotice(null);
    try {
      const result = await syncOfflineQueue({
        promptGeofenceReason: (item) =>
          window.prompt(
            tr(
              'Presensi ini berada di luar radius kantor. Mohon isi alasan presensi:',
              'This punch is outside the office radius. Please enter a reason:'
            ),
            ''
          ),
      });
      setOfflineCount(getOfflineQueue().length);
      setSyncNotice(
        result.failed > 0
          ? tr(
              `${result.synced} tersinkron, ${result.failed} gagal. Periksa koneksi lalu coba lagi.`,
              `${result.synced} synced, ${result.failed} failed. Check your connection and try again.`
            )
          : tr(`${result.synced} catatan tersinkron.`, `${result.synced} records synced.`)
      );
    } catch {
      setSyncNotice(tr('Sinkronisasi gagal. Coba lagi.', 'Sync failed. Please try again.'));
    } finally {
      setSyncing(false);
      window.setTimeout(() => setSyncNotice(null), 5000);
    }
  };

  // Grouped Navigation Items for Admin/HR/Finance/Manager
  const adminGroups = [
    {
      id: 'people',
      label: tr('Karyawan & Organisasi', 'People & Org'),
      items: [
        { name: t.nav.employees, path: '/employees', icon: Users, show: isOwnerAdmin || isManager },
        { name: tr('Direktori & Ultah', 'Directory'), path: '/directory', icon: Contact, show: (isOwnerAdmin || isManager || isFinance) && isModuleEnabled('directory') },
        { name: tr('Rekrutmen', 'Recruitment'), path: '/recruitment', icon: Briefcase, show: (isOwnerAdmin || isManager) && isModuleEnabled('recruitment') },
        { name: tr('Offboarding', 'Offboarding'), path: '/offboarding', icon: UserMinus, show: (isOwnerAdmin || isFinance || isManager) && isModuleEnabled('offboarding') },
        { name: tr('Level Builder', 'Level Builder'), path: '/levels', icon: Layers, show: isOwnerAdmin },
      ],
    },
    {
      id: 'time',
      label: tr('Waktu & Perjalanan', 'Time & Travel'),
      items: [
        { name: t.nav.attendance, path: '/attendance', icon: Clock, show: (isOwnerAdmin || isManager) && isModuleEnabled('attendance') },
        { name: t.nav.leave, path: '/leave', icon: Calendar, show: (isOwnerAdmin || isManager) && isModuleEnabled('leave') },
        { name: t.nav.shifts, path: '/shifts', icon: Layers, show: (isOwnerAdmin || isManager) && isModuleEnabled('shifts') },
        { name: tr('Timesheet Proyek', 'Timesheets'), path: '/timesheets', icon: Clock3, show: (isOwnerAdmin || isManager || isFinance) && isModuleEnabled('timesheets') },
        { name: tr('Perjalanan Dinas (SPPD)', 'Business Travel'), path: '/travel', icon: Plane, show: (isOwnerAdmin || isManager || isFinance) && isModuleEnabled('travel') },
        { name: tr('Mode Kiosk Presensi', 'Kiosk Mode'), path: '/kiosk', icon: Monitor, show: (isOwnerAdmin || isManager) && isModuleEnabled('attendance') },
      ],
    },
    {
      id: 'finance',
      label: tr('Payroll & Keuangan', 'Payroll & Finance'),
      items: [
        { name: t.nav.payroll, path: '/payroll', icon: DollarSign, show: (isOwnerAdmin || isFinance) && isModuleEnabled('payroll') },
        { name: tr('Klaim Biaya', 'Expense Claims'), path: '/kasbon', icon: Receipt, show: (isOwnerAdmin || isFinance || isManager) && isModuleEnabled('claims') },
        { name: tr('Petty Cash', 'Petty Cash'), path: '/petty-cash', icon: Wallet, show: (isOwnerAdmin || isFinance || isManager) && isModuleEnabled('petty_cash') },
        { name: tr('Biaya Kantor', 'Office Expenses'), path: '/office-expenses', icon: CalendarClock, show: (isOwnerAdmin || isFinance || isManager) && isModuleEnabled('office_expenses') },
        { name: tr('Benefit & Plafon', 'Benefits & Plans'), path: '/benefits', icon: HeartHandshake, show: (isOwnerAdmin || isManager || isFinance) && isModuleEnabled('benefits') },
      ],
    },
    {
      id: 'operations',
      label: tr('Operasional & Kepatuhan', 'Operations & Growth'),
      items: [
        { name: tr('Tugas (TMS)', 'Tasks (TMS)'), path: '/tasks', icon: CheckSquare, show: isModuleEnabled('tasks') },
        { name: tr('Kinerja (KPI)', 'Performance'), path: '/performance', icon: Award, show: (isOwnerAdmin || isManager) && isModuleEnabled('performance') },
        { name: tr('Pelatihan & Sertifikat', 'Training & Certs'), path: '/training', icon: GraduationCap, show: (isOwnerAdmin || isManager) && isModuleEnabled('training') },
        { name: tr('Aset & Inventaris', 'Assets'), path: '/assets', icon: Laptop, show: (isOwnerAdmin || isFinance || isManager) && isModuleEnabled('assets') },
        { name: tr('Dokumen & Tanda Tangan', 'Documents & Signing'), path: '/documents', icon: PenLine, show: (isOwnerAdmin || isFinance || isManager) && isModuleEnabled('signing') },
        { name: tr('Kedisiplinan (SP)', 'Disciplinary'), path: '/disciplinary', icon: ShieldAlert, show: (isOwnerAdmin || isManager) && isModuleEnabled('disciplinary') },
      ],
    },
    {
      id: 'engagement',
      label: tr('Komunikasi & Dukungan', 'Engagement & Support'),
      items: [
        { name: tr('Pengumuman', 'Announcements'), path: '/announcements', icon: Megaphone, show: isModuleEnabled('announcements') },
        { name: tr('Sosial Feed & Kudos', 'Feed & Kudos'), path: '/feed', icon: Sparkles, show: (isOwnerAdmin || isManager || isFinance) && isModuleEnabled('feed') },
        { name: tr('Survei & eNPS', 'Surveys & eNPS'), path: '/surveys', icon: BarChart3, show: (isOwnerAdmin || isManager || isFinance) && isModuleEnabled('surveys') },
        { name: tr('Helpdesk & Tiket', 'Helpdesk'), path: '/helpdesk', icon: LifeBuoy, show: (isOwnerAdmin || isManager || isFinance) && isModuleEnabled('helpdesk') },
      ],
    },
    {
      id: 'system',
      label: tr('Laporan & Sistem', 'Reports & System'),
      items: [
        { name: t.nav.reports, path: '/reports', icon: FileText, show: (isOwnerAdmin || isFinance || isManager) && isModuleEnabled('reports') },
        { name: t.nav.settings, path: '/settings', icon: Settings, show: isOwnerAdmin },
      ],
    },
  ]
    .map((group) => ({ ...group, items: group.items.filter((item) => item.show !== false) }))
    .filter((group) => group.items.length > 0);

  const adminNav = [{ name: t.nav.dashboard, path: '/', icon: Home }, ...adminGroups.flatMap((g) => g.items)];

  // Core Employee Self-Service tabs (other modules are inside Beranda & Profil)
  const essNav = [
    { name: t.nav.home, path: '/app', icon: Home, bottomBar: true },
    { name: t.nav.myAttendance, path: '/app/attendance', icon: Clock, bottomBar: true },
    { name: t.nav.requests, path: '/app/requests', icon: FileCheck, bottomBar: true },
    { name: t.nav.payslips, path: '/app/payslips', icon: DollarSign, bottomBar: true },
    { name: t.nav.profile, path: '/app/profile', icon: UserCircle, bottomBar: true },
  ];
  const essBottomNav = essNav;

  // Any role that is also a staff member (manager, finance, admin) gets ESS too
  const hasEssAccess = Boolean(user?.employeeId);
  const showEssNav = isEmployee || hasEssAccess;

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const g of adminGroups) {
      initial[g.id] = g.items.some((item) => location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path)));
    }
    if (!Object.values(initial).some(Boolean)) initial.people = true;
    return initial;
  });

  useEffect(() => {
    setSidebarMode(location.pathname.startsWith('/app') ? 'ess' : 'admin');
    for (const g of adminGroups) {
      if (g.items.some((item) => location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path)))) {
        setOpenGroups((prev) => (prev[g.id] ? prev : { ...prev, [g.id]: true }));
      }
    }
  }, [location.pathname]);

  const roleBadgeMap: Record<string, { label: string; color: string }> = {
    owner_admin: { label: t.nav.roleAdmin, color: 'bg-purple-100 text-purple-700 border-purple-200' },
    manager: { label: t.nav.roleManager, color: 'bg-blue-100 text-blue-700 border-blue-200' },
    finance: { label: t.nav.roleFinance, color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    employee: { label: t.nav.roleEmployee, color: 'bg-slate-100 text-slate-700 border-slate-200' },
  };

  const currentRole = user?.role ? roleBadgeMap[user.role] : roleBadgeMap.employee;
  const isNavActive = (path: string) =>
    path === '/' || path === '/app'
      ? location.pathname === path
      : location.pathname === path || location.pathname.startsWith(`${path}/`);

  const renderSidebarNav = (onItemClick?: () => void) => {
    const q = navSearch.trim().toLowerCase();
    const canSwitchMode = !isEmployee && showEssNav;
    const effectiveMode = isEmployee ? 'ess' : sidebarMode;

    return (
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {canSwitchMode && (
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-900 p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setSidebarMode('admin');
                if (location.pathname.startsWith('/app')) navigate('/');
                onItemClick?.();
              }}
              className={`rounded-lg py-1.5 text-[11px] font-bold transition cursor-pointer ${
                effectiveMode === 'admin' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tr('Admin / HR', 'Admin / HR')}
            </button>
            <button
              type="button"
              onClick={() => {
                setSidebarMode('ess');
                if (!location.pathname.startsWith('/app')) navigate('/app');
                onItemClick?.();
              }}
              className={`rounded-lg py-1.5 text-[11px] font-bold transition cursor-pointer ${
                effectiveMode === 'ess' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tr('Self-Service', 'My ESS')}
            </button>
          </div>
        )}

        {effectiveMode === 'admin' && (
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            <input
              type="text"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder={tr('Cari menu...', 'Jump to...')}
              className="w-full rounded-lg bg-slate-900/90 border border-slate-800 pl-8 pr-7 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
            {navSearch && (
              <button
                type="button"
                onClick={() => setNavSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
                aria-label="Clear"
              >
                <X size={12} />
              </button>
            )}
          </div>
        )}

        <nav className="space-y-1">
          {effectiveMode === 'ess' ? (
            essNav.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={onItemClick}
                  className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-xs font-semibold transition ${
                    active ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon size={17} />
                  <span>{item.name}</span>
                </Link>
              );
            })
          ) : (
            <>
              {(!q || t.nav.dashboard.toLowerCase().includes(q)) && (
                <Link
                  to="/"
                  onClick={onItemClick}
                  className={`flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                    isNavActive('/') ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Home size={16} />
                  <span>{t.nav.dashboard}</span>
                </Link>
              )}

              {adminGroups.map((group) => {
                const visibleItems = q
                  ? group.items.filter((it) => it.name.toLowerCase().includes(q))
                  : group.items;
                if (visibleItems.length === 0) return null;
                const isOpen = q ? true : Boolean(openGroups[group.id]);
                const hasActive = visibleItems.some((it) => isNavActive(it.path));
                return (
                  <div key={group.id} className="pt-1">
                    <button
                      type="button"
                      onClick={() => setOpenGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }))}
                      className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
                        hasActive ? 'text-blue-400' : 'text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <span>{group.label}</span>
                      {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    </button>
                    {isOpen && (
                      <div className="mt-0.5 space-y-0.5">
                        {visibleItems.map((item) => {
                          const Icon = item.icon;
                          const active = isNavActive(item.path);
                          return (
                            <Link
                              key={item.path}
                              to={item.path}
                              onClick={onItemClick}
                              className={`flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                                active ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                              }`}
                            >
                              <Icon size={16} />
                              <span className="truncate">{item.name}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </nav>
      </div>
    );
  };
  const isClockInPage = location.pathname === '/app';
  const hideMobileHeader = isClockInPage || location.pathname.startsWith('/app/');

  return (
    <div
      className={
        isEmployee
          ? 'min-h-screen bg-slate-100 flex flex-col items-center ess-no-select overscroll-y-none'
          : 'min-h-screen bg-slate-50 flex flex-col md:flex-row overscroll-y-none'
      }
    >
      {/* Offline Alert Bar */}
      {(!isOnline || offlineCount > 0) && (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-amber-600 text-white text-xs px-4 py-2 flex items-center justify-between gap-2 shadow-md">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {!isOnline ? <WifiOff size={16} className="shrink-0" /> : <Wifi size={16} className="shrink-0" />}
            <span className="min-w-0 truncate">
              {syncNotice
                ? syncNotice
                : !isOnline
                ? t.common.offlineQueueBanner
                : tr(`${offlineCount} catatan presensi offline menunggu sinkron.`, `${offlineCount} offline attendance records pending sync.`)}
            </span>
          </div>
          {isOnline && offlineCount > 0 && (
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncing}
              className="shrink-0 bg-white text-amber-900 font-semibold px-2.5 py-1 rounded shadow text-xs hover:bg-amber-50 disabled:opacity-60 cursor-pointer"
            >
              {syncing ? t.common.submitting : t.common.syncNow}
            </button>
          )}
        </div>
      )}

      {/* Desktop Sidebar (Management / HR / Finance only — hidden for non-managerial roles) */}
      {!isEmployee && (
      <aside className="hidden md:flex flex-col w-64 shrink-0 sticky top-0 h-screen bg-slate-900 text-slate-100 border-r border-slate-800">
          <div className="p-5 border-b border-slate-800 flex items-center justify-between">
            {logoUrl ? (
              <div className="w-full space-y-1.5">
                <div className="bg-white rounded-xl px-3 py-2 flex items-center justify-center shadow-xs overflow-hidden">
                  <img src={logoUrl} alt={companyName} className="max-h-7 w-auto object-contain" />
                </div>
                <p className="text-[10px] text-slate-400 truncate text-center">
                  {isCustomCompany ? (legalName !== companyName ? legalName : companyName) : 'SME HR & Payroll'}
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white text-xs shadow shrink-0">
                  {initials}
                </div>
                <div className="overflow-hidden">
                  <h1 className="font-bold text-sm tracking-tight text-white truncate">{companyName}</h1>
                  <p className="text-[10px] text-slate-400 truncate">{isCustomCompany ? (legalName !== companyName ? legalName : 'HR & Payroll') : 'SME HR & Payroll'}</p>
                </div>
              </div>
            )}
          </div>

          {/* User info */}
          <div className="p-4 border-b border-slate-800/80 bg-slate-900/50">
            <div className="text-sm font-semibold text-white truncate">{user?.name}</div>
            <div className="text-xs text-slate-400 truncate mb-2">{user?.email}</div>
            <span className={`inline-block text-[10px] font-medium px-2 py-0.5 rounded border ${currentRole.color}`}>
              {currentRole.label}
            </span>
          </div>

          {renderSidebarNav()}

          <div className="p-4 border-t border-slate-800 space-y-3">
            <LanguageSwitcher />
            <button
              onClick={logout}
              className="flex items-center gap-3 w-full px-3.5 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-950/30 rounded-lg transition cursor-pointer"
            >
              <LogOut size={16} />
              <span>{t.nav.logout}</span>
            </button>
          </div>
        </aside>
      )}

      {/* Mobile Top Header (hidden on full-screen ESS pages) */}
      {!hideMobileHeader && (
      <header className="md:hidden fixed top-0 left-0 right-0 bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between z-40">
        <div className="flex items-center gap-2 overflow-hidden">
          {logoUrl ? (
            <img src={logoUrl} alt={companyName} className="h-7 w-auto max-w-[180px] object-contain" />
          ) : (
            <>
              <div className="w-7 h-7 rounded bg-slate-900 text-white font-bold flex items-center justify-center text-[10px] shadow shrink-0">
                {initials}
              </div>
              <div className="overflow-hidden">
                <span className="font-bold text-xs text-slate-900 truncate block">{companyName}</span>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <LanguageSwitcher compact />
          {!isEmployee && (
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          )}
          {isEmployee && (
            <button
              onClick={logout}
              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
              aria-label={t.nav.logout}
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
      </header>
      )}

      {/* Mobile Drawer Menu for Admin/Manager/Finance */}
      {!isEmployee && mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex"
          onClick={(event) => {
            if (event.target === event.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="w-72 bg-slate-900 text-slate-100 h-full flex flex-col p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              {logoUrl ? (
                <div className="bg-white rounded-lg px-2.5 py-1 flex items-center justify-center max-w-[190px] overflow-hidden">
                  <img src={logoUrl} alt={companyName} className="max-h-6 w-auto object-contain" />
                </div>
              ) : (
                <div className="flex items-center gap-2 overflow-hidden">
                  <div className="w-7 h-7 rounded bg-blue-600 text-white font-bold flex items-center justify-center text-[10px] shrink-0">
                    {initials}
                  </div>
                  <span className="font-bold text-white text-sm truncate">{companyName}</span>
                </div>
              )}
              <button onClick={() => setMobileMenuOpen(false)} className="text-slate-400">
                <X size={18} />
              </button>
            </div>

            {renderSidebarNav(() => setMobileMenuOpen(false))}

            <div className="space-y-3">
              <LanguageSwitcher />
              <button
                onClick={logout}
                className="flex items-center gap-3 w-full px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-950/30 rounded-lg cursor-pointer"
              >
                <LogOut size={16} />
                <span>{t.nav.logout}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {isEmployee ? (
        <main
          className={`w-full max-w-md min-h-screen bg-slate-50 md:border-x md:border-slate-200/80 md:shadow-xs flex flex-col ${
            hideMobileHeader ? 'pt-0' : 'pt-12'
          }`}
        >
          <div key={location.pathname} className="ess-page-enter flex-1 w-full pb-8">{children}</div>
        </main>
      ) : (
        <main
          className={`flex-1 flex flex-col min-w-0 pb-8 md:pb-6 ${
            hideMobileHeader ? 'pt-0' : 'pt-12'
          } md:pt-0`}
        >
          {!location.pathname.startsWith('/app') && (
            <div className="hidden md:flex items-center justify-between border-b border-slate-200/80 bg-white/80 backdrop-blur-sm px-8 py-3 sticky top-0 z-30">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-xs font-medium text-slate-400">openHR</span>
                <span className="text-slate-300">/</span>
                <span className="text-sm font-semibold text-slate-900 truncate">
                  {adminNav.find((item) => isNavActive(item.path))?.name || t.nav.dashboard}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setCommandOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition cursor-pointer"
                >
                  <Search size={13} />
                  <span>{tr('Cari cepat...', 'Quick jump...')}</span>
                  <kbd className="ml-2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-mono text-slate-500">
                    Ctrl K
                  </kbd>
                </button>
                <Badge variant="outline" className="text-[11px] font-medium">
                  {currentRole.label}
                </Badge>
              </div>
            </div>
          )}
          <div
            className={`flex-1 max-w-7xl mx-auto w-full ${
              hideMobileHeader ? 'p-0 md:p-6' : 'p-4 md:p-8'
            }`}
          >
            {children}
          </div>
          <Toaster richColors position="top-right" />
          <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
            <CommandInput placeholder={tr('Ketik nama halaman atau modul...', 'Type a page or module name...')} />
            <CommandList>
              <CommandEmpty>{tr('Tidak ada hasil.', 'No results found.')}</CommandEmpty>
              <CommandGroup heading={tr('Navigasi Admin', 'Admin Navigation')}>
                {adminNav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <CommandItem
                      key={item.path}
                      value={`${item.name} ${item.path}`}
                      onSelect={() => {
                        setCommandOpen(false);
                        navigate(item.path);
                      }}
                    >
                      <Icon size={15} className="mr-2 text-slate-500" />
                      <span>{item.name}</span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
              {showEssNav && (
                <CommandGroup heading="Self-Service">
                  <CommandItem
                    value="My ESS Self-Service /app"
                    onSelect={() => {
                      setCommandOpen(false);
                      navigate('/app');
                    }}
                  >
                    <UserCircle size={15} className="mr-2 text-slate-500" />
                    <span>{tr('Buka Portal ESS', 'Open ESS Portal')}</span>
                  </CommandItem>
                </CommandGroup>
              )}
            </CommandList>
          </CommandDialog>
        </main>
      )}
    </div>
  );
};
