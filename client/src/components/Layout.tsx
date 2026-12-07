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
  ChevronLeft,
  ChevronRight,
  Search,
  CalendarClock,
  PanelLeft,
  ChevronsUpDown,
  Globe,
  Sun,
  Moon,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PLAY_STORE_URL, PlayStoreIcon } from './PlayStoreBadge';
import { getOfflineQueue, syncOfflineQueue } from '../api';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useAppHistory } from '../hooks/useAppHistory';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout, isOwnerAdmin, isManager, isFinance, isEmployee } = useAuth();
  const { t, tr, lang, setLang } = useLanguage();
  const { companyName, isCustomCompany, initials, legalName, logoUrl, isModuleEnabled } = useCompany();
  const location = useLocation();
  const navigate = useNavigate();
  const { canGoBack, canGoForward, goBack, goForward } = useAppHistory();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [adminTheme, setAdminTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('openhr_admin_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
      return 'light';
    } catch {
      return 'light';
    }
  });
  const [navSearch, setNavSearch] = useState('');
  const [commandOpen, setCommandOpen] = useState(false);
  const [sidebarMode, setSidebarMode] = useState<'admin' | 'ess'>(() =>
    location.pathname.startsWith('/app') ? 'ess' : 'admin'
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => {
      try {
        if (!localStorage.getItem('openhr_admin_theme')) {
          setAdminTheme(e.matches ? 'dark' : 'light');
        }
      } catch {
        setAdminTheme(e.matches ? 'dark' : 'light');
      }
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const applyDark = !isEmployee && !location.pathname.startsWith('/app') && adminTheme === 'dark';
    document.documentElement.classList.toggle('admin-dark', applyDark);
    return () => {
      document.documentElement.classList.remove('admin-dark');
    };
  }, [isEmployee, location.pathname, adminTheme]);

  const toggleAdminTheme = () => {
    setAdminTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('openhr_admin_theme', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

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
      icon: Users,
      items: [
        { name: t.nav.employees, path: '/employees', icon: Users, show: isOwnerAdmin || isManager },
        { name: tr('Rekrutmen', 'Recruitment'), path: '/recruitment', icon: Briefcase, show: (isOwnerAdmin || isManager) && isModuleEnabled('recruitment') },
        { name: tr('Offboarding', 'Offboarding'), path: '/offboarding', icon: UserMinus, show: (isOwnerAdmin || isFinance || isManager) && isModuleEnabled('offboarding') },
        { name: tr('Level Builder', 'Level Builder'), path: '/levels', icon: Layers, show: isOwnerAdmin },
      ],
    },
    {
      id: 'time',
      label: tr('Waktu & Perjalanan', 'Time & Travel'),
      icon: Clock,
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
      icon: DollarSign,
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
      icon: Layers,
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
      icon: Megaphone,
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
      icon: Settings,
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

  const userInitials = (user?.name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const renderSidebarNav = (onItemClick?: () => void, collapsed = false) => {
    const q = navSearch.trim().toLowerCase();
    const effectiveMode = isEmployee ? 'ess' : sidebarMode;

    return (
      <div className={`flex-1 overflow-y-auto ${collapsed ? 'px-2 py-2' : 'px-3 py-2'} space-y-2`}>
        {!collapsed && effectiveMode === 'admin' && (
          <div className="px-2 pt-1 pb-0.5 text-xs font-medium text-zinc-500">
            {tr('Platform', 'Platform')}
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
                  title={collapsed ? item.name : undefined}
                  className={`flex items-center ${collapsed ? 'justify-center px-0 py-2' : 'gap-2.5 px-2 py-1.5'} rounded-md text-[13px] font-medium transition ${
                    active ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-950'
                  }`}
                >
                  <Icon size={16} className={active ? 'text-zinc-950' : 'text-zinc-500'} />
                  {!collapsed && <span className="truncate">{item.name}</span>}
                </Link>
              );
            })
          ) : (
            <>
              {(!q || t.nav.dashboard.toLowerCase().includes(q)) && (
                <Link
                  to="/"
                  onClick={onItemClick}
                  title={collapsed ? t.nav.dashboard : undefined}
                  className={`flex items-center ${collapsed ? 'justify-center px-0 py-2' : 'gap-2.5 px-2 py-1.5'} rounded-md text-[13px] font-medium transition ${
                    isNavActive('/') ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-700 hover:bg-zinc-100/80 hover:text-zinc-950'
                  }`}
                >
                  <Home size={16} className={isNavActive('/') ? 'text-zinc-950' : 'text-zinc-500'} />
                  {!collapsed && <span className="truncate">{t.nav.dashboard}</span>}
                </Link>
              )}

              {adminGroups.map((group) => {
                const GroupIcon = group.icon;
                const visibleItems = q
                  ? group.items.filter((it) => it.name.toLowerCase().includes(q))
                  : group.items;
                if (visibleItems.length === 0) return null;
                const isOpen = q ? true : Boolean(openGroups[group.id]);
                const hasActive = visibleItems.some((it) => isNavActive(it.path));
                return (
                  <div key={group.id}>
                    <button
                      type="button"
                      title={collapsed ? group.label : undefined}
                      onClick={() => {
                        if (collapsed) {
                          setSidebarCollapsed(false);
                          setOpenGroups((prev) => ({ ...prev, [group.id]: true }));
                        } else {
                          setOpenGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }));
                        }
                      }}
                      className={`flex w-full items-center ${collapsed ? 'justify-center px-0 py-2' : 'gap-2.5 px-2 py-1.5'} rounded-md text-[13px] font-medium transition cursor-pointer ${
                        hasActive
                          ? 'text-zinc-950 bg-zinc-100/70'
                          : 'text-zinc-700 hover:bg-zinc-100/80 hover:text-zinc-950'
                      }`}
                    >
                      <GroupIcon size={16} className={`shrink-0 ${hasActive ? 'text-zinc-950' : 'text-zinc-500'}`} />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate text-left">{group.label}</span>
                          <ChevronRight
                            size={14}
                            className={`shrink-0 text-zinc-400 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`}
                          />
                        </>
                      )}
                    </button>
                    {!collapsed && isOpen && (
                      <div className="ml-4 mt-0.5 space-y-0.5 border-l border-zinc-200 pl-3 py-0.5">
                        {visibleItems.map((item) => {
                          const active = isNavActive(item.path);
                          return (
                            <Link
                              key={item.path}
                              to={item.path}
                              onClick={onItemClick}
                              className={`block rounded-md px-2 py-1.5 text-[13px] transition truncate ${
                                active
                                  ? 'bg-zinc-100 font-medium text-zinc-950'
                                  : 'text-zinc-600 hover:bg-zinc-100/70 hover:text-zinc-950'
                              }`}
                            >
                              {item.name}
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
          : 'admin-root min-h-screen bg-zinc-50/60 flex flex-col md:flex-row overscroll-y-none'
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

      {/* Desktop Sidebar — shadcn sidebar-07 (collapsible icon rail + nested tree + user dropdown) */}
      {!isEmployee && (
        <aside
          className={`admin-sidebar hidden md:flex flex-col shrink-0 sticky top-0 h-screen bg-white text-zinc-700 border-r border-zinc-200/90 transition-all duration-200 ${
            sidebarCollapsed ? 'w-14' : 'w-64'
          }`}
        >
          {/* Workspace Switcher Header */}
          <div className={`p-2 ${sidebarCollapsed ? 'flex justify-center' : ''}`}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={`flex w-full items-center ${
                    sidebarCollapsed ? 'justify-center p-1.5' : 'gap-2.5 px-2 py-1.5'
                  } rounded-lg hover:bg-zinc-100 transition cursor-pointer text-left`}
                >
                  {logoUrl ? (
                    <img src={logoUrl} alt={companyName} className="h-8 w-8 rounded-lg object-contain bg-zinc-50 p-1 border border-zinc-200 shrink-0" />
                  ) : (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white shadow-2xs">
                      {initials}
                    </div>
                  )}
                  {!sidebarCollapsed && (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold leading-tight text-zinc-950">
                          {companyName}
                        </div>
                        <div className="truncate text-xs text-zinc-500">
                          {isCustomCompany ? (legalName !== companyName ? legalName : 'Enterprise') : 'Enterprise'}
                        </div>
                      </div>
                      <ChevronsUpDown size={14} className="shrink-0 text-zinc-400" />
                    </>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side={sidebarCollapsed ? 'right' : 'bottom'} className="w-56">
                <DropdownMenuLabel className="text-xs text-zinc-500 font-normal">
                  {tr('Mode Workspace', 'Workspace Mode')}
                </DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={() => {
                    setSidebarMode('admin');
                    if (location.pathname.startsWith('/app')) navigate('/');
                  }}
                >
                  <Layers size={14} className="mr-2 text-zinc-500" />
                  <span>{tr('Admin / HR', 'Admin / HR')}</span>
                </DropdownMenuItem>
                {showEssNav && (
                  <DropdownMenuItem
                    onClick={() => {
                      setSidebarMode('ess');
                      if (!location.pathname.startsWith('/app')) navigate('/app');
                    }}
                  >
                    <UserCircle size={14} className="mr-2 text-zinc-500" />
                    <span>{tr('Portal Self-Service (ESS)', 'My Self-Service (ESS)')}</span>
                  </DropdownMenuItem>
                )}
                {isOwnerAdmin && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => navigate('/settings')}>
                      <Settings size={14} className="mr-2 text-zinc-500" />
                      <span>{t.nav.settings}</span>
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {renderSidebarNav(undefined, sidebarCollapsed)}

          {/* User Profile Footer Dropdown */}
          <div className="p-2 border-t border-zinc-200/70">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={`flex w-full items-center ${
                    sidebarCollapsed ? 'justify-center p-1.5' : 'gap-2.5 px-2 py-1.5'
                  } rounded-lg hover:bg-zinc-100 transition cursor-pointer text-left`}
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white">
                    {userInitials}
                  </div>
                  {!sidebarCollapsed && (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-semibold leading-tight text-zinc-950">
                          {user?.name}
                        </div>
                        <div className="truncate text-[11px] text-zinc-500">
                          {user?.email}
                        </div>
                      </div>
                      <ChevronsUpDown size={14} className="shrink-0 text-zinc-400" />
                    </>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" side="right" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-xs font-semibold text-zinc-950 leading-none">{user?.name}</p>
                    <p className="text-[11px] text-zinc-500 leading-none">{user?.email}</p>
                    <div className="pt-1">
                      <Badge variant="outline" className="text-[10px]">
                        {currentRole.label}
                      </Badge>
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={toggleAdminTheme}>
                  {adminTheme === 'dark' ? (
                    <Sun size={14} className="mr-2 text-amber-400" />
                  ) : (
                    <Moon size={14} className="mr-2 text-zinc-500" />
                  )}
                  <span>{adminTheme === 'dark' ? tr('Mode Terang', 'Light Mode') : tr('Mode Gelap', 'Dark Mode')}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setLang(lang === 'id' ? 'en' : 'id')}>
                  <Globe size={14} className="mr-2 text-zinc-500" />
                  <span>{lang === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}</span>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer">
                    <PlayStoreIcon className="mr-2 h-3.5 w-3.5 shrink-0" />
                    <span>{tr('Unduh di Google Play', 'Get on Google Play')}</span>
                  </a>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="text-rose-600 focus:text-rose-600">
                  <LogOut size={14} className="mr-2" />
                  <span>{t.nav.logout}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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
      {!isEmployee && (
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetContent side="left" className="md:hidden w-72 max-w-[85vw] p-0 bg-card text-foreground border-border">
            <SheetHeader className="px-4 py-4 pr-12">
              {logoUrl ? (
                <div className="flex items-center max-w-[190px] overflow-hidden">
                  <img src={logoUrl} alt={companyName} className="max-h-6 w-auto object-contain" />
                  <SheetTitle className="sr-only">{companyName}</SheetTitle>
                </div>
              ) : (
                <div className="flex items-center gap-2 overflow-hidden">
                  <div className="w-7 h-7 rounded-md bg-primary text-primary-foreground font-bold flex items-center justify-center text-[10px] shrink-0">
                    {initials}
                  </div>
                  <SheetTitle className="text-sm font-semibold text-foreground truncate">{companyName}</SheetTitle>
                </div>
              )}
            </SheetHeader>

            {renderSidebarNav(() => setMobileMenuOpen(false))}

            <div className="space-y-3 border-t border-border p-4">
              <LanguageSwitcher />
              <Button
                type="button"
                variant="ghost"
                onClick={logout}
                className="w-full justify-start gap-3 px-3 text-xs font-semibold text-rose-600 hover:bg-rose-500/10 hover:text-rose-600 dark:text-rose-400 dark:hover:text-rose-400"
              >
                <LogOut size={16} />
                <span>{t.nav.logout}</span>
              </Button>
            </div>
          </SheetContent>
        </Sheet>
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
          className={`admin-shell flex-1 flex flex-col min-w-0 pb-8 md:pb-6 ${
            hideMobileHeader ? 'pt-0' : 'pt-12'
          } md:pt-0`}
        >
          {!location.pathname.startsWith('/app') && (
            <div className="admin-topbar hidden md:flex h-14 items-center justify-between border-b border-zinc-200/80 bg-white/95 backdrop-blur-sm px-6 sticky top-0 z-30">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed((prev) => !prev)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition cursor-pointer"
                  title={tr('Tampilkan/sembunyikan sidebar', 'Toggle sidebar')}
                >
                  <PanelLeft size={16} />
                </button>
                <div className="h-4 w-px bg-zinc-200" />
                <span className="text-xs font-medium text-zinc-400">{companyName}</span>
                <span className="text-zinc-300">/</span>
                {location.pathname === '/employees/add' ? (
                  <>
                    <Link
                      to="/employees"
                      className="text-xs font-medium text-zinc-400 hover:text-zinc-900 transition truncate"
                    >
                      {t.nav.employees}
                    </Link>
                    <span className="text-zinc-300">/</span>
                    <span className="text-sm font-semibold text-zinc-950 truncate">
                      {t.employees.addEmployee}
                    </span>
                  </>
                ) : location.pathname.startsWith('/employees/') && location.pathname.endsWith('/edit') ? (
                  <>
                    <Link
                      to="/employees"
                      className="text-xs font-medium text-zinc-400 hover:text-zinc-900 transition truncate"
                    >
                      {t.nav.employees}
                    </Link>
                    <span className="text-zinc-300">/</span>
                    <span className="text-sm font-semibold text-zinc-950 truncate">
                      {tr('Edit Karyawan', 'Edit Employee')}
                    </span>
                  </>
                ) : location.pathname.startsWith('/employees/') ? (
                  <>
                    <Link
                      to="/employees"
                      className="text-xs font-medium text-zinc-400 hover:text-zinc-900 transition truncate"
                    >
                      {t.nav.employees}
                    </Link>
                    <span className="text-zinc-300">/</span>
                    <span className="text-sm font-semibold text-zinc-950 truncate">
                      {tr('Detail Karyawan', 'Employee Detail')}
                    </span>
                  </>
                ) : (
                  <span className="text-sm font-semibold text-zinc-950 truncate">
                    {adminNav.find((item) => isNavActive(item.path))?.name || t.nav.dashboard}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center rounded-lg border border-border bg-background overflow-hidden">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={goBack}
                    disabled={!canGoBack}
                    className="h-8 w-8 rounded-none border-r border-border"
                    title={tr('Kembali (Alt + ←)', 'Back (Alt + ←)')}
                    aria-label={tr('Kembali', 'Back')}
                  >
                    <ChevronLeft size={15} />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={goForward}
                    disabled={!canGoForward}
                    className="h-8 w-8 rounded-none"
                    title={tr('Maju (Alt + →)', 'Forward (Alt + →)')}
                    aria-label={tr('Maju', 'Forward')}
                  >
                    <ChevronRight size={15} />
                  </Button>
                </div>
                <button
                  type="button"
                  onClick={() => setCommandOpen(true)}
                  className="inline-flex w-64 items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50/80 px-3 py-1.5 text-xs text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Search size={13} />
                    <span>{tr('Cari cepat...', 'Search modules...')}</span>
                  </span>
                  <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] font-mono text-zinc-500">
                    Ctrl K
                  </kbd>
                </button>
                <button
                  type="button"
                  onClick={toggleAdminTheme}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 transition cursor-pointer"
                  title={adminTheme === 'dark' ? tr('Ganti ke Mode Terang', 'Switch to Light Mode') : tr('Ganti ke Mode Gelap', 'Switch to Dark Mode')}
                  aria-label="Toggle theme"
                >
                  {adminTheme === 'dark' ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} />}
                </button>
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
