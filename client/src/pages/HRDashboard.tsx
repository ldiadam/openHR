import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  Calendar,
  AlertTriangle,
  FileCheck,
  TrendingUp,
  ArrowRight,
  Users,
  Layers,
  DollarSign,
  Receipt,
  Wallet,
  CheckSquare,
  Megaphone,
  Laptop,
  Award,
  Briefcase,
  UserMinus,
  PenLine,
  FileText,
  Settings,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { apiFetch, getLocalDateString } from '../api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const HRDashboard: React.FC = () => {
  const { user } = useAuth();
  const { t, tr, formatDate } = useLanguage();
  const { isModuleEnabled } = useCompany();
  const [todaySummary, setTodaySummary] = useState<any>({ total: 0, present: 0, late: 0, on_leave: 0, absent: 0 });
  const [contractAlerts, setContractAlerts] = useState<any[]>([]);
  const [pendingCounts, setPendingCounts] = useState({
    corrections: 0,
    leave: 0,
    overtime: 0,
    reimbursements: 0,
  });
  const [loading, setLoading] = useState(true);
  const [leaveSla, setLeaveSla] = useState<{ open: number; overdue: number }>({ open: 0, overdue: 0 });

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const todayStr = getLocalDateString();
        const [attRes, alertRes, corrRes, lvrRes, otRes, rmbRes, slaRes] = await Promise.all([
          apiFetch(`/attendance/today?date=${todayStr}`),
          apiFetch('/employees/contract-alerts'),
          apiFetch('/attendance/corrections'),
          apiFetch('/leave/requests'),
          apiFetch('/shifts/overtime/requests'),
          apiFetch('/kasbon/reimbursements'),
          // Applications past their one-working-day notification SLA.
          apiFetch('/leave/sla-summary').catch(() => ({ open: 0, overdue: 0 })),
        ]);

        setLeaveSla({ open: slaRes.open || 0, overdue: slaRes.overdue || 0 });

        setTodaySummary(attRes.summary || {});
        setContractAlerts(alertRes.alerts || []);
        setPendingCounts({
          corrections: (corrRes.corrections || []).filter((c: any) => c.status === 'pending').length,
          leave: (lvrRes.requests || []).filter((r: any) => r.status === 'pending').length,
          overtime: (otRes.requests || []).filter((r: any) => r.status === 'pending').length,
          reimbursements: (rmbRes.reimbursements || []).filter((r: any) => r.status === 'pending').length,
        });
      } catch (err: any) {
        console.warn('Dashboard load error:', err.message);
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, []);

  const totalPending =
    pendingCounts.corrections +
    pendingCounts.leave +
    pendingCounts.overtime +
    pendingCounts.reimbursements;

  const isAdmin = user?.role === 'owner_admin';
  const isManager = user?.role === 'manager';
  const isFinance = user?.role === 'finance';

  const moduleMenu = [
    { to: '/employees', icon: Users, title: t.nav.employees, desc: tr('Direktori & profil karyawan', 'Directory & staff profiles'), color: 'text-blue-600 bg-blue-500/10', show: isAdmin || isManager },
    { to: '/attendance', icon: Clock, title: t.nav.attendance, desc: tr('Presensi GPS & koreksi', 'GPS punches & corrections'), color: 'text-emerald-600 bg-emerald-500/10', show: (isAdmin || isManager) && isModuleEnabled('attendance') },
    { to: '/leave', icon: Calendar, title: t.nav.leave, desc: tr('Pengajuan & saldo cuti', 'Leave requests & balances'), color: 'text-indigo-600 bg-indigo-500/10', show: (isAdmin || isManager) && isModuleEnabled('leave') },
    { to: '/shifts', icon: Layers, title: t.nav.shifts, desc: tr('Jadwal kerja & lembur', 'Shift schedules & overtime'), color: 'text-amber-600 bg-amber-500/10', show: (isAdmin || isManager) && isModuleEnabled('shifts') },
    { to: '/payroll', icon: DollarSign, title: t.nav.payroll, desc: tr('Gaji, BPJS, PPh 21 & slip', 'Payroll, BPJS, tax & payslips'), color: 'text-emerald-600 bg-emerald-500/10', show: (isAdmin || isFinance) && isModuleEnabled('payroll') },
    { to: '/kasbon', icon: Receipt, title: tr('Klaim & Kasbon', 'Claims & Kasbon'), desc: tr('Reimbursement & pinjaman', 'Reimbursements & loans'), color: 'text-teal-600 bg-teal-500/10', show: (isAdmin || isFinance || isManager) && isModuleEnabled('claims') },
    { to: '/petty-cash', icon: Wallet, title: 'Petty Cash', desc: tr('Dana kas & laporan QR', 'Operational float & QR PDF'), color: 'text-cyan-600 bg-cyan-500/10', show: (isAdmin || isFinance || isManager) && isModuleEnabled('petty_cash') },
    { to: '/tasks', icon: CheckSquare, title: tr('Tugas (TMS)', 'Tasks (TMS)'), desc: tr('Penugasan & alur kerja', 'Task assignments & workflow'), color: 'text-violet-600 bg-violet-500/10', show: isModuleEnabled('tasks') },
    { to: '/announcements', icon: Megaphone, title: tr('Pengumuman', 'Announcements'), desc: tr('Memo & kebijakan HR', 'Memos & policy acks'), color: 'text-sky-600 bg-sky-500/10', show: isModuleEnabled('announcements') },
    { to: '/assets', icon: Laptop, title: tr('Aset & Inventaris', 'Assets'), desc: tr('Perangkat & serah-terima', 'Equipment & assignments'), color: 'text-foreground bg-muted', show: (isAdmin || isFinance || isManager) && isModuleEnabled('assets') },
    { to: '/performance', icon: Award, title: tr('Kinerja (KPI)', 'Performance'), desc: tr('KPI & siklus penilaian', 'KPI goals & appraisals'), color: 'text-amber-600 bg-amber-500/10', show: (isAdmin || isManager) && isModuleEnabled('performance') },
    { to: '/recruitment', icon: Briefcase, title: tr('Rekrutmen', 'Recruitment'), desc: tr('Lowongan & onboarding', 'Hiring pipeline & onboarding'), color: 'text-blue-600 bg-blue-500/10', show: (isAdmin || isManager) && isModuleEnabled('recruitment') },
    { to: '/offboarding', icon: UserMinus, title: 'Offboarding', desc: tr('Clearance keluar karyawan', 'Exit checklist & clearance'), color: 'text-rose-600 bg-rose-500/10', show: (isAdmin || isFinance || isManager) && isModuleEnabled('offboarding') },
    { to: '/documents', icon: PenLine, title: tr('Dokumen & TTD', 'Documents & Signing'), desc: tr('Kontrak & DocuSeal', 'Templates & e-signatures'), color: 'text-purple-600 bg-purple-500/10', show: (isAdmin || isFinance || isManager) && isModuleEnabled('signing') },
    { to: '/reports', icon: FileText, title: t.nav.reports, desc: tr('Ekspor Excel & pajak', 'Excel & tax exports'), color: 'text-foreground bg-muted', show: (isAdmin || isFinance || isManager) && isModuleEnabled('reports') },
    { to: '/settings', icon: Settings, title: t.nav.settings, desc: tr('Aturan, cabang & modul', 'Rules, branches & modules'), color: 'text-foreground bg-muted', show: isAdmin },
  ].filter((m) => m.show);

  const metricSkeletons = (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
      {[0, 1, 2, 3, 4].map((index) => (
        <Card key={index}>
          <CardContent className="p-4">
            <div className="h-2.5 w-20 animate-pulse rounded bg-muted" />
            <div className="mt-2.5 h-7 w-10 animate-pulse rounded bg-muted" />
          </CardContent>
        </Card>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Clean shadcn Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t.dashboard.welcome}, {user?.name}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {formatDate(getLocalDateString())} · {tr('Ringkasan operasional HR & penggajian', 'HR operations & payroll overview')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(isAdmin || isManager) && (
            <Button asChild size="sm" variant="outline">
              <Link to="/employees">
                <Users size={14} />
                {t.nav.employees}
              </Link>
            </Button>
          )}
          {(isAdmin || isFinance) && isModuleEnabled('payroll') && (
            <Button asChild size="sm">
              <Link to="/payroll">
                <DollarSign size={14} />
                {t.nav.payroll}
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Main Menu — Quick Module Launcher */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-3 border-b border-border">
          <div>
            <CardTitle className="text-sm">{tr('Menu Utama Modul', 'Modules')}</CardTitle>
            <CardDescription className="text-xs mt-0.5">{tr('Akses cepat ke seluruh modul HRIS aktif', 'Quick access to enabled HRIS modules')}</CardDescription>
          </div>
          {isAdmin && (
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link to="/settings">{tr('Kelola Modul', 'Manage Modules')}</Link>
            </Button>
          )}
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {moduleMenu.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.to}
                  to={mod.to}
                  className="group flex items-center gap-3 rounded-lg border border-border bg-card p-3 transition hover:border-foreground/30 hover:bg-accent/60"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-foreground group-hover:bg-primary group-hover:text-primary-foreground group-hover:border-primary transition">
                    <Icon size={15} />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-foreground">{mod.title}</div>
                    <div className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">{mod.desc}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Contract Expiry Alerts (30 & 7 days warning) */}
      {contractAlerts.length > 0 && (
        <Card className="border-amber-500/30 bg-amber-500/10">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-amber-800 dark:text-amber-300 text-sm">
              <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400" />
              <span>{t.dashboard.contractAlerts} ({contractAlerts.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {contractAlerts.map((a) => (
                <div
                  key={a.id}
                  className={`p-3 rounded-lg bg-card border flex items-center justify-between ${
                    a.severity === 'danger' ? 'border-rose-500/40' : 'border-amber-500/30'
                  }`}
                >
                  <div>
                    <h4 className="font-semibold text-xs text-foreground">{a.full_name}</h4>
                    <p className="text-[11px] text-muted-foreground">
                      {a.job_title} • {a.employment_status}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {t.employees.contractEnd}: {formatDate(a.contract_end_date)}
                    </p>
                  </div>
                  <Badge variant={a.severity === 'danger' ? 'destructive' : 'warning'}>
                    {a.days_left} {t.employees.daysRemaining}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Today's Attendance KPI Cards (Top Row — shadcn Dashboard pattern) */}
      {loading ? (
        metricSkeletons
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">{t.dashboard.totalHeadcount}</CardTitle>
              <Users size={15} className="text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums text-foreground">{todaySummary.total || 0}</div>
              <p className="text-[11px] text-muted-foreground mt-1">{tr('Karyawan aktif', 'Active employees')}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">{t.dashboard.present}</CardTitle>
              <Clock size={15} className="text-emerald-600 dark:text-emerald-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{todaySummary.present || 0}</div>
              <p className="text-[11px] text-muted-foreground mt-1">
                {todaySummary.total > 0 ? `${Math.round(((todaySummary.present || 0) / todaySummary.total) * 100)}% ${tr('kehadiran', 'attendance')}` : '—'}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">{t.dashboard.late}</CardTitle>
              <AlertTriangle size={15} className="text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">{todaySummary.late || 0}</div>
              <p className="text-[11px] text-muted-foreground mt-1">{tr('Terlambat masuk', 'Late clock-in')}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">{t.dashboard.onLeave}</CardTitle>
              <Calendar size={15} className="text-blue-600 dark:text-blue-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400">{todaySummary.on_leave || 0}</div>
              <p className="text-[11px] text-muted-foreground mt-1">{tr('Cuti / izin disetujui', 'Approved leave')}</p>
            </CardContent>
          </Card>
          <Card className="col-span-2 md:col-span-1">
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">{t.dashboard.absent}</CardTitle>
              <UserMinus size={15} className="text-rose-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">{todaySummary.absent || 0}</div>
              <p className="text-[11px] text-muted-foreground mt-1">{tr('Belum presensi', 'Not clocked in')}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main Analytics + Approvals Split (shadcn Dashboard-01 grid) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
        {/* Attendance Breakdown Chart */}
        <Card className="lg:col-span-4">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-4 border-b border-border">
            <div>
              <CardTitle className="text-sm">{t.dashboard.todayAttendance}</CardTitle>
              <CardDescription className="text-xs mt-0.5">{formatDate(getLocalDateString())}</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm" className="h-7 text-xs">
              <Link to="/attendance">
                {t.dashboard.viewReports} <ArrowRight size={13} />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            {[
              { label: t.dashboard.present, count: todaySummary.present || 0, bar: 'bg-primary', text: 'text-foreground' },
              { label: t.dashboard.late, count: todaySummary.late || 0, bar: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' },
              { label: t.dashboard.onLeave, count: todaySummary.on_leave || 0, bar: 'bg-blue-600', text: 'text-blue-600 dark:text-blue-400' },
              { label: t.dashboard.absent, count: todaySummary.absent || 0, bar: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400' },
            ].map((item) => {
              const total = Math.max(todaySummary.total || 0, 1);
              const pct = Math.min(100, Math.round((item.count / total) * 100));
              return (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">{item.label}</span>
                    <span className={`font-semibold tabular-nums ${item.text}`}>
                      {item.count} <span className="text-muted-foreground font-normal">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${item.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Pending Approvals List */}
        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-4 border-b border-border">
            <div>
              <CardTitle className="text-sm">{t.dashboard.pendingApprovals}</CardTitle>
              <CardDescription className="text-xs mt-0.5">{t.dashboard.pendingSubtitle}</CardDescription>
            </div>
            {loading ? (
              <div className="h-6 w-16 animate-pulse rounded-full bg-muted" />
            ) : (
              <Badge variant={totalPending > 0 ? 'warning' : 'secondary'}>
                {totalPending} {t.leave.pending}
              </Badge>
            )}
          </CardHeader>

          <CardContent className="pt-3 divide-y divide-border">
            {[
              {
                to: '/leave',
                icon: Calendar,
                label: t.dashboard.leaveRequests,
                count: leaveSla.open || pendingCounts.leave,
                extra: leaveSla.overdue > 0 ? `${leaveSla.overdue} ${tr('lewat SLA', 'past SLA')}` : null,
              },
              {
                to: '/shifts',
                icon: Clock,
                label: t.dashboard.overtimeRequests,
                count: pendingCounts.overtime,
                extra: null,
              },
              {
                to: '/attendance',
                icon: FileCheck,
                label: t.dashboard.corrections,
                count: pendingCounts.corrections,
                extra: null,
              },
              {
                to: '/kasbon',
                icon: TrendingUp,
                label: t.dashboard.reimbursements,
                count: pendingCounts.reimbursements,
                extra: null,
              },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <Link
                  key={row.to}
                  to={row.to}
                  className="flex items-center justify-between py-3 px-2 -mx-2 rounded-lg hover:bg-accent/60 transition group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground group-hover:border-primary transition">
                      <Icon size={15} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground truncate">{row.label}</div>
                      {row.extra && (
                        <div className="text-[10px] font-medium text-rose-600 dark:text-rose-400">{row.extra}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={row.count > 0 ? 'default' : 'secondary'} className="tabular-nums">
                      {row.count}
                    </Badge>
                    <ArrowRight size={13} className="text-muted-foreground group-hover:text-foreground transition" />
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
