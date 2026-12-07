import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Award, Plus, Target, Star, Pencil, Trash2, FileDown, Eye, Search } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { useLanguage } from '../context/LanguageContext';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { confirmAction } from '@/components/ui/confirm-dialog';

export const PerformancePage: React.FC = () => {
  const { user } = useAuth();
  const { tr } = useLanguage();
  const isEss = window.location.pathname.startsWith('/app/');
  const canManage = !isEss && (user?.role === 'owner_admin' || user?.role === 'manager');

  const [cycles, setCycles] = useState<any[]>([]);
  const [goals, setGoals] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'reviews' | 'goals' | 'cycles'>('reviews');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Cycle modal
  const [showCycle, setShowCycle] = useState(false);
  const [editingCycleId, setEditingCycleId] = useState<string | null>(null);
  const [cycleTitle, setCycleTitle] = useState('');
  const [cycleType, setCycleType] = useState('annual');
  const [cycleStatus, setCycleStatus] = useState('active');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));

  // Goal modal
  const [showGoal, setShowGoal] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [goalCycleId, setGoalCycleId] = useState('');
  const [goalEmpId, setGoalEmpId] = useState('');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalMetric, setGoalMetric] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalActual, setGoalActual] = useState('');
  const [goalWeight, setGoalWeight] = useState('0');
  const [goalStatus, setGoalStatus] = useState('on_track');

  // Review submit modal
  const [activeReview, setActiveReview] = useState<any | null>(null);
  const [activeReviewDetail, setActiveReviewDetail] = useState<any | null>(null);
  const [rating, setRating] = useState('4');
  const [finalRating, setFinalRating] = useState('4');
  const [comments, setComments] = useState('');

  // Review detail modal (read-only + PDF export)
  const [detailModal, setDetailModal] = useState<any | null>(null);

  const flash = (type: 'ok' | 'err', text: string) => {
    if (type === 'ok') toast.success(text);
    else toast.error(text);
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/performance');
      setCycles(res.cycles || []);
      setGoals(res.goals || []);
      setReviews(res.reviews || []);
      setEmployees(res.employees || []);
      if (!goalCycleId && res.cycles?.[0]?.id) setGoalCycleId(res.cycles[0].id);
      if (!goalEmpId && (res.employees?.[0]?.id || user?.employeeId)) setGoalEmpId(res.employees?.[0]?.id || user?.employeeId || '');
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openNewCycle = () => {
    setEditingCycleId(null);
    setCycleTitle('');
    setCycleType('annual');
    setCycleStatus('active');
    setStartDate(new Date().toISOString().slice(0, 10));
    setEndDate(new Date().toISOString().slice(0, 10));
    setShowCycle(true);
  };

  const openEditCycle = (c: any) => {
    setEditingCycleId(c.id);
    setCycleTitle(c.title || '');
    setCycleType(c.cycle_type || 'annual');
    setCycleStatus(c.status || 'active');
    setStartDate(c.start_date || '');
    setEndDate(c.end_date || '');
    setShowCycle(true);
  };

  const handleSaveCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { title: cycleTitle.trim(), cycle_type: cycleType, status: cycleStatus, start_date: startDate, end_date: endDate };
      if (editingCycleId) {
        await apiFetch(`/performance/cycles/${editingCycleId}`, { method: 'PUT', body: JSON.stringify(payload) });
        flash('ok', tr('Siklus diperbarui.', 'Review cycle updated.'));
      } else {
        await apiFetch('/performance/cycles', { method: 'POST', body: JSON.stringify(payload) });
        flash('ok', tr('Siklus penilaian dibuat.', 'Review cycle created.'));
      }
      setShowCycle(false);
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const handleDeleteCycle = async (c: any) => {
    const ok = await confirmAction({
      title: tr('Hapus Siklus', 'Delete Cycle'),
      description: tr(`Hapus siklus "${c.title}" beserta semua target & penilaiannya?`, `Delete cycle "${c.title}" and its goals/reviews?`),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/performance/cycles/${c.id}`, { method: 'DELETE' });
      flash('ok', tr('Siklus dihapus.', 'Cycle deleted.'));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const openNewGoal = () => {
    setEditingGoalId(null);
    setGoalCycleId(cycles[0]?.id || '');
    setGoalEmpId(employees[0]?.id || user?.employeeId || '');
    setGoalTitle('');
    setGoalMetric('');
    setGoalTarget('');
    setGoalActual('');
    setGoalWeight('25');
    setGoalStatus('on_track');
    setShowGoal(true);
  };

  const openEditGoal = (g: any) => {
    setEditingGoalId(g.id);
    setGoalCycleId(g.cycle_id || '');
    setGoalEmpId(g.employee_id || '');
    setGoalTitle(g.title || '');
    setGoalMetric(g.metric || '');
    setGoalTarget(g.target_value || '');
    setGoalActual(g.actual_value || '');
    setGoalWeight(String(g.weight || 0));
    setGoalStatus(g.status || 'on_track');
    setShowGoal(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        cycle_id: goalCycleId,
        employee_id: goalEmpId,
        title: goalTitle.trim(),
        metric: goalMetric.trim(),
        target_value: goalTarget.trim(),
        actual_value: goalActual.trim(),
        weight: Number(goalWeight || 0) || 0,
        status: goalStatus,
      };
      if (editingGoalId) {
        await apiFetch(`/performance/goals/${editingGoalId}`, { method: 'PUT', body: JSON.stringify(payload) });
        flash('ok', tr('Target KPI diperbarui.', 'KPI goal updated.'));
      } else {
        await apiFetch('/performance/goals', { method: 'POST', body: JSON.stringify(payload) });
        flash('ok', tr('Target KPI ditambahkan.', 'Goal added.'));
      }
      setShowGoal(false);
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const handleDeleteGoal = async (g: any) => {
    const ok = await confirmAction({
      title: tr('Hapus Target KPI', 'Delete KPI Goal'),
      description: tr(`Hapus KPI "${g.title}"?`, `Delete goal "${g.title}"?`),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/performance/goals/${g.id}`, { method: 'DELETE' });
      flash('ok', tr('Target KPI dihapus.', 'KPI goal deleted.'));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const openReviewSubmit = async (r: any) => {
    setActiveReview(r);
    setActiveReviewDetail(null);
    setComments('');
    setRating('4');
    setFinalRating('4');
    try {
      const detail = await apiFetch(`/performance/reviews/${r.id}`);
      setActiveReviewDetail(detail);
      if (detail.suggested_rating) {
        const rounded = String(Math.round(detail.suggested_rating));
        setRating(rounded);
        setFinalRating(String(detail.suggested_rating));
      }
    } catch {
      // fallback without detail
    }
  };

  const openReviewDetail = async (r: any) => {
    try {
      const detail = await apiFetch(`/performance/reviews/${r.id}`);
      setDetailModal(detail);
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReview) return;
    const isSelf = activeReview.status === 'pending_self' && activeReview.employee_id === user?.employeeId;
    const endpoint = isSelf ? `/performance/reviews/${activeReview.id}/self` : `/performance/reviews/${activeReview.id}/manager`;
    try {
      await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          rating: Number(rating),
          final_rating: isSelf ? undefined : Number(finalRating || rating),
          comments,
        }),
      });
      setActiveReview(null);
      setActiveReviewDetail(null);
      setComments('');
      flash('ok', tr('Penilaian tersimpan.', 'Review saved.'));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const handleDeleteReview = async (r: any) => {
    const ok = await confirmAction({
      title: tr('Hapus Penilaian', 'Delete Review'),
      description: tr(`Hapus penilaian ${r.employee_name}?`, `Delete review for ${r.employee_name}?`),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/performance/reviews/${r.id}`, { method: 'DELETE' });
      flash('ok', tr('Penilaian dihapus.', 'Review deleted.'));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const exportAppraisalPdf = (detail: any) => {
    const r = detail.review;
    const rGoals: any[] = detail.goals || [];
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('PERFORMANCE APPRAISAL SUMMARY', 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Cycle: ${r.cycle_title} (${r.cycle_type}) · ${r.start_date} to ${r.end_date}`, 14, 27);
    doc.setTextColor(0);
    doc.line(14, 31, 196, 31);

    let y = 39;
    doc.setFontSize(11);
    doc.text(`Employee: ${r.employee_name} (${r.nik || '-'})`, 14, y);
    y += 6;
    doc.text(`Position: ${r.job_title || '-'}   |   Reviewer: ${r.reviewer_name || '-'}`, 14, y);
    y += 6;
    doc.text(`Status: ${String(r.status).toUpperCase()}`, 14, y);
    y += 9;

    doc.setFontSize(12);
    doc.text('Ratings Summary', 14, y);
    y += 6;
    doc.setFontSize(10);
    doc.text(`Self Rating: ${r.self_rating ?? '-'} / 5`, 14, y);
    doc.text(`Manager Rating: ${r.manager_rating ?? '-'} / 5`, 75, y);
    doc.text(`Final Rating: ${r.final_rating ?? '-'} / 5`, 140, y);
    y += 7;
    if (r.self_comments) {
      doc.text(`Self Comments: ${String(r.self_comments).slice(0, 110)}`, 14, y);
      y += 6;
    }
    if (r.manager_comments) {
      doc.text(`Manager Comments: ${String(r.manager_comments).slice(0, 110)}`, 14, y);
      y += 6;
    }

    y += 4;
    doc.setFontSize(12);
    doc.text(
      `KPI Goals (${rGoals.length})${detail.weighted_achievement_pct !== null ? ` — Weighted Achievement: ${detail.weighted_achievement_pct}%` : ''}`,
      14,
      y
    );
    y += 7;
    doc.setFontSize(9);
    if (rGoals.length === 0) {
      doc.text('No KPI goals recorded for this cycle.', 14, y);
    } else {
      for (const g of rGoals) {
        if (y > 270) {
          doc.addPage();
          y = 20;
        }
        doc.text(
          `- ${g.title} [${g.weight || 0}%] | Target: ${g.target_value || '-'} | Actual: ${g.actual_value || '-'} | ${g.status}`,
          14,
          y
        );
        y += 6;
      }
    }

    doc.save(`Appraisal_${(r.employee_name || 'Employee').replace(/\s+/g, '_')}.pdf`);
  };

  // KPI metrics
  const activeCyclesCount = cycles.filter((c) => c.status === 'active').length;
  const completedGoalsCount = goals.filter((g) => g.status === 'completed' || g.status === 'achieved').length;
  const completedReviews = reviews.filter((r) => r.status === 'completed');
  const avgFinalScore =
    completedReviews.length > 0
      ? (completedReviews.reduce((s, r) => s + Number(r.final_rating || 0), 0) / completedReviews.length).toFixed(2)
      : '-';

  const q = search.trim().toLowerCase();
  const filteredReviews = reviews.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (q && !`${r.employee_name} ${r.nik || ''} ${r.cycle_title}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const filteredGoals = goals.filter((g) => {
    if (q && !`${g.title} ${g.employee_name} ${g.nik || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <EssSubpageShell
      title={tr('Kinerja & KPI', 'Performance & KPI')}
      subtitle={tr('Target, evaluasi & penilaian', 'Goals, reviews & appraisals')}
      backTo={new URLSearchParams(window.location.search).get('from') === 'profile' ? '/app/profile' : '/app'}
      fab={
        isEss && cycles.length > 0
          ? {
              onClick: openNewGoal,
              label: tr('Tambah KPI', 'Add Goal'),
            }
          : undefined
      }
    >
      <div className="mx-auto max-w-6xl space-y-4">
        {!isEss && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="flex items-center gap-2 text-lg font-black text-foreground">
                <Award size={20} className="text-blue-600 dark:text-blue-400" />
                {tr('Kinerja & Penilaian (KPI)', 'Performance & Appraisals')}
              </h1>
              <p className="text-xs text-muted-foreground">
                {tr('Siklus evaluasi masa percobaan/tahunan, target KPI berbobot, dan laporan penilaian PDF.', 'Probation/annual review cycles, weighted KPI goals, and appraisal PDF reports.')}
              </p>
            </div>
            <div className="flex gap-2">
              {cycles.length > 0 && (
                <Button type="button" variant="outline" size="sm" onClick={openNewGoal}>
                  <Target size={14} /> {tr('Tambah KPI', 'Add Goal')}
                </Button>
              )}
              {canManage && (
                <Button type="button" size="sm" onClick={openNewCycle}>
                  <Plus size={14} /> {tr('Siklus Baru', 'New Cycle')}
                </Button>
              )}
            </div>
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card className="p-3.5">
            <div className="text-[11px] font-semibold text-muted-foreground">{tr('Siklus Aktif', 'Active Cycles')}</div>
            <div className="mt-1 text-xl font-black text-foreground">{activeCyclesCount}</div>
          </Card>
          <Card className="p-3.5">
            <div className="text-[11px] font-semibold text-muted-foreground">{tr('Target KPI', 'KPI Goals')}</div>
            <div className="mt-1 text-xl font-black text-foreground">
              {goals.length}{' '}
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                ({completedGoalsCount} {tr('selesai', 'done')})
              </span>
            </div>
          </Card>
          <Card className="p-3.5">
            <div className="text-[11px] font-semibold text-muted-foreground">{tr('Penilaian Selesai', 'Completed Reviews')}</div>
            <div className="mt-1 text-xl font-black text-blue-600 dark:text-blue-400">
              {completedReviews.length}{' '}
              <span className="text-xs font-semibold text-muted-foreground">/ {reviews.length}</span>
            </div>
          </Card>
          <Card className="p-3.5">
            <div className="text-[11px] font-semibold text-muted-foreground">{tr('Rata-rata Skor Akhir', 'Avg Final Score')}</div>
            <div className="mt-1 text-xl font-black text-amber-600 dark:text-amber-400">
              {avgFinalScore} <span className="text-xs font-semibold text-muted-foreground">/ 5</span>
            </div>
          </Card>
        </div>

        <div className={isEss ? 'space-y-2.5' : 'flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'}>
          <Tabs value={tab} onValueChange={(v) => setTab(v as 'reviews' | 'goals' | 'cycles')} className={isEss ? 'w-full' : undefined}>
            <TabsList className={isEss ? 'grid w-full grid-cols-2' : undefined}>
              <TabsTrigger value="reviews">{tr('Penilaian', 'Reviews')} ({reviews.length})</TabsTrigger>
              <TabsTrigger value="goals">{tr('Target KPI', 'KPI Goals')} ({goals.length})</TabsTrigger>
              {!isEss && canManage && <TabsTrigger value="cycles">{tr('Siklus', 'Cycles')} ({cycles.length})</TabsTrigger>}
            </TabsList>
          </Tabs>

          {tab !== 'cycles' && (
            <div className={isEss ? 'grid grid-cols-1 gap-2' : 'flex flex-wrap items-center gap-2'}>
              <div className="relative">
                <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={tr('Cari karyawan / KPI...', 'Search employee / KPI...')}
                  className={isEss ? 'pl-8' : 'h-8 w-56 pl-8 text-xs'}
                />
              </div>
              {tab === 'reviews' && (
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className={isEss ? 'w-full' : 'h-8 w-44 text-xs'}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{tr('Semua Status', 'All Status')}</SelectItem>
                    <SelectItem value="pending_self">Pending Self</SelectItem>
                    <SelectItem value="pending_manager">Pending Manager</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <Card className="p-8 text-center text-xs text-muted-foreground">Loading...</Card>
        ) : tab === 'reviews' ? (
          <div className="space-y-2.5">
            {filteredReviews.length === 0 ? (
              <Card className="border-dashed p-10 text-center text-xs text-muted-foreground">
                {tr('Belum ada data penilaian.', 'No performance reviews found.')}
              </Card>
            ) : (
              filteredReviews.map((r) => (
                <Card key={r.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-foreground">{r.employee_name}</span>
                      <Badge variant="secondary" className="text-[10px] uppercase">{r.cycle_title}</Badge>
                      <Badge
                        variant={r.status === 'completed' ? 'success' : r.status === 'pending_manager' ? 'warning' : 'info'}
                        className="text-[10px] uppercase"
                      >
                        {r.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Self: <strong className="text-foreground">{r.self_rating ?? '-'}</strong> · Manager:{' '}
                      <strong className="text-foreground">{r.manager_rating ?? '-'}</strong> · Final:{' '}
                      <strong className="text-foreground">{r.final_rating ?? '-'}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button type="button" variant="outline" size="sm" onClick={() => openReviewDetail(r)}>
                      <Eye size={12} /> {tr('Detail & PDF', 'Detail & PDF')}
                    </Button>
                    {r.status !== 'completed' && (
                      <Button type="button" size="sm" onClick={() => openReviewSubmit(r)}>
                        <Star size={12} /> {r.status === 'pending_self' ? tr('Isi Evaluasi Diri', 'Self Review') : tr('Nilai Karyawan', 'Manager Review')}
                      </Button>
                    )}
                    {canManage && (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => handleDeleteReview(r)}
                        title={tr('Hapus', 'Delete')}
                      >
                        <Trash2 size={12} />
                      </Button>
                    )}
                  </div>
                </Card>
              ))
            )}
          </div>
        ) : tab === 'goals' ? (
          <div className="space-y-2.5">
            {filteredGoals.length === 0 ? (
              <Card className="border-dashed p-10 text-center text-xs text-muted-foreground">
                {tr('Belum ada target KPI.', 'No goals yet.')}
              </Card>
            ) : (
              filteredGoals.map((g) => (
                <Card key={g.id} className="flex items-center justify-between gap-3 p-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-foreground">{g.title}</span>
                      {g.metric && <Badge variant="info" className="text-[10px]">{g.metric}</Badge>}
                      <Badge
                        variant={
                          g.status === 'completed' || g.status === 'achieved'
                            ? 'success'
                            : g.status === 'at_risk'
                            ? 'destructive'
                            : 'secondary'
                        }
                        className="text-[10px] uppercase"
                      >
                        {g.status}
                      </Badge>
                    </div>
                    <div className="mt-1 text-[11px] text-muted-foreground">
                      {g.employee_name} · Target: <strong className="text-foreground">{g.target_value || '-'}</strong> · Actual:{' '}
                      <strong className="text-foreground">{g.actual_value || '-'}</strong> · Weight:{' '}
                      <strong className="text-foreground">{g.weight || 0}%</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground"
                      onClick={() => openEditGoal(g)}
                      title={tr('Ubah', 'Edit')}
                    >
                      <Pencil size={12} />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => handleDeleteGoal(g)}
                      title={tr('Hapus', 'Delete')}
                    >
                      <Trash2 size={12} />
                    </Button>
                  </div>
                </Card>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {cycles.length === 0 ? (
              <Card className="border-dashed p-10 text-center text-xs text-muted-foreground">
                {tr('Belum ada siklus.', 'No cycles yet.')}
              </Card>
            ) : (
              cycles.map((c) => (
                <Card key={c.id} className="flex items-center justify-between gap-3 p-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-foreground">{c.title}</span>
                      <Badge variant="info" className="text-[10px] uppercase">{c.cycle_type}</Badge>
                      <Badge variant="secondary" className="text-[10px] uppercase">{c.status}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">{c.start_date} → {c.end_date}</div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground"
                      onClick={() => openEditCycle(c)}
                      title={tr('Ubah', 'Edit')}
                    >
                      <Pencil size={12} />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => handleDeleteCycle(c)}
                      title={tr('Hapus', 'Delete')}
                    >
                      <Trash2 size={12} />
                    </Button>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}

        {/* Cycle Dialog */}
        <Dialog open={showCycle} onOpenChange={setShowCycle}>
          <DialogContent className="max-w-md p-0">
            <DialogHeader>
              <DialogTitle>
                {editingCycleId ? tr('Ubah Siklus Penilaian', 'Edit Review Cycle') : tr('Siklus Penilaian Baru', 'New Review Cycle')}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSaveCycle}>
              <div className="space-y-3 p-6 text-xs">
                <div className="space-y-1">
                  <Label>{tr('Nama Siklus', 'Cycle Title')}</Label>
                  <Input
                    required
                    value={cycleTitle}
                    onChange={(e) => setCycleTitle(e.target.value)}
                    placeholder="e.g. Q4 2026 Performance Review"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label>{tr('Tipe', 'Type')}</Label>
                    <Select value={cycleType} onValueChange={setCycleType}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="probation">Probation</SelectItem>
                        <SelectItem value="quarterly">Quarterly</SelectItem>
                        <SelectItem value="annual">Annual</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Status', 'Status')}</Label>
                    <Select value={cycleStatus} onValueChange={setCycleStatus}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="draft">Draft</SelectItem>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label>{tr('Tanggal Mulai', 'Start Date')}</Label>
                    <DatePicker value={startDate} onChange={setStartDate} />
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Tanggal Selesai', 'End Date')}</Label>
                    <DatePicker value={endDate} onChange={setEndDate} />
                  </div>
                </div>
              </div>
              <DialogFooter className="bg-muted/30">
                <Button type="button" variant="outline" onClick={() => setShowCycle(false)}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button type="submit">{tr('Simpan', 'Save')}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Goal Dialog */}
        <Dialog open={showGoal} onOpenChange={setShowGoal}>
          <DialogContent className="max-w-md p-0">
            <DialogHeader>
              <DialogTitle>
                {editingGoalId ? tr('Ubah Target KPI', 'Edit KPI Goal') : tr('Tambah Target KPI', 'Add KPI Goal')}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSaveGoal}>
              <div className="space-y-3 p-6 text-xs">
                {!editingGoalId && (
                  <>
                    <div className="space-y-1">
                      <Label>{tr('Siklus', 'Cycle')}</Label>
                      <Select
                        value={goalCycleId || '__none__'}
                        onValueChange={(v) => setGoalCycleId(v === '__none__' ? '' : v)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={tr('Pilih siklus', 'Select cycle')} />
                        </SelectTrigger>
                        <SelectContent>
                          {cycles.map((c) => (
                            <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {canManage && (
                      <div className="space-y-1">
                        <Label>{tr('Karyawan', 'Employee')}</Label>
                        <Select
                          value={goalEmpId || '__none__'}
                          onValueChange={(v) => setGoalEmpId(v === '__none__' ? '' : v)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={tr('Pilih karyawan', 'Select employee')} />
                          </SelectTrigger>
                          <SelectContent>
                            {employees.map((e) => (
                              <SelectItem key={e.id} value={e.id}>
                                {e.nik} · {e.full_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </>
                )}
                <div className="space-y-1">
                  <Label>{tr('Judul KPI / OKR', 'Goal title')}</Label>
                  <Input
                    required
                    value={goalTitle}
                    onChange={(e) => setGoalTitle(e.target.value)}
                    placeholder={tr('Judul KPI / OKR', 'Goal title')}
                  />
                </div>
                <div className="space-y-1">
                  <Label>{tr('Metrik (opsional)', 'Metric (optional)')}</Label>
                  <Input
                    value={goalMetric}
                    onChange={(e) => setGoalMetric(e.target.value)}
                    placeholder={tr('Metrik (opsional, e.g. % Uptime)', 'Metric (optional)')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label>{tr('Target', 'Target')}</Label>
                    <Input
                      value={goalTarget}
                      onChange={(e) => setGoalTarget(e.target.value)}
                      placeholder={tr('Target (e.g. 99)', 'Target value')}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Realisasi', 'Actual')}</Label>
                    <Input
                      value={goalActual}
                      onChange={(e) => setGoalActual(e.target.value)}
                      placeholder={tr('Realisasi (e.g. 95)', 'Actual value')}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label>{tr('Bobot (%)', 'Weight (%)')}</Label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={goalWeight}
                      onChange={(e) => setGoalWeight(e.target.value)}
                      placeholder="Weight (%)"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>{tr('Status', 'Status')}</Label>
                    <Select value={goalStatus} onValueChange={setGoalStatus}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="on_track">On Track</SelectItem>
                        <SelectItem value="at_risk">At Risk</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <DialogFooter className="bg-muted/30">
                <Button type="button" variant="outline" onClick={() => setShowGoal(false)}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button type="submit">{tr('Simpan', 'Save')}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Review Submit Dialog */}
        <Dialog open={Boolean(activeReview)} onOpenChange={(open) => !open && setActiveReview(null)}>
          <DialogContent className="max-w-lg p-0">
            {activeReview && (
              <>
                <DialogHeader>
                  <DialogTitle>{activeReview.employee_name} — {activeReview.cycle_title}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleReviewSubmit}>
                  <div className="space-y-3 p-6 text-xs">
                    {activeReviewDetail?.goals?.length > 0 && (
                      <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
                        <div className="mb-1.5 flex items-center justify-between font-bold text-foreground">
                          <span>{tr('Target KPI Terkait', 'Linked KPI Goals')}</span>
                          {activeReviewDetail.weighted_achievement_pct !== null && (
                            <Badge variant="info" className="text-[10px]">
                              {tr('Capaian Berbobot', 'Weighted')}: {activeReviewDetail.weighted_achievement_pct}% (Saran: {activeReviewDetail.suggested_rating}/5)
                            </Badge>
                          )}
                        </div>
                        <ul className="space-y-1 text-[11px] text-muted-foreground">
                          {activeReviewDetail.goals.map((g: any) => (
                            <li key={g.id} className="flex justify-between gap-2">
                              <span className="truncate font-medium text-foreground">{g.title} ({g.weight || 0}%)</span>
                              <span className="shrink-0">{g.actual_value || '-'} / {g.target_value || '-'}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="space-y-1">
                      <Label>{tr('Skor (1-5)', 'Rating (1-5)')}</Label>
                      <Select
                        value={rating}
                        onValueChange={(v) => {
                          setRating(v);
                          setFinalRating(v);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="5">5 - Outstanding</SelectItem>
                          <SelectItem value="4">4 - Exceeds Expectations</SelectItem>
                          <SelectItem value="3">3 - Meets Expectations</SelectItem>
                          <SelectItem value="2">2 - Needs Improvement</SelectItem>
                          <SelectItem value="1">1 - Unsatisfactory</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {!(activeReview.status === 'pending_self' && activeReview.employee_id === user?.employeeId) && (
                      <div className="space-y-1">
                        <Label>{tr('Skor Akhir (bisa disesuaikan, 1-5)', 'Final Calibrated Score (1-5)')}</Label>
                        <Input
                          type="number"
                          step="0.1"
                          min={1}
                          max={5}
                          value={finalRating}
                          onChange={(e) => setFinalRating(e.target.value)}
                        />
                      </div>
                    )}
                    <div className="space-y-1">
                      <Label>{tr('Catatan Evaluasi', 'Evaluation Comments')}</Label>
                      <Textarea
                        required
                        rows={3}
                        value={comments}
                        onChange={(e) => setComments(e.target.value)}
                        placeholder={tr('Catatan evaluasi...', 'Evaluation comments...')}
                      />
                    </div>
                  </div>
                  <DialogFooter className="bg-muted/30">
                    <Button type="button" variant="outline" onClick={() => setActiveReview(null)}>
                      {tr('Batal', 'Cancel')}
                    </Button>
                    <Button type="submit">{tr('Kirim', 'Submit')}</Button>
                  </DialogFooter>
                </form>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* Review Detail Dialog */}
        <Dialog open={Boolean(detailModal)} onOpenChange={(open) => !open && setDetailModal(null)}>
          <DialogContent className="max-w-2xl p-0">
            {detailModal && (
              <>
                <DialogHeader className="pr-12">
                  <DialogTitle>{detailModal.review.employee_name}</DialogTitle>
                  <DialogDescription>
                    {detailModal.review.cycle_title} · {detailModal.review.start_date} → {detailModal.review.end_date}
                  </DialogDescription>
                </DialogHeader>

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6">
                  <div className="mb-4 grid grid-cols-3 gap-2.5 text-center text-xs">
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="text-[11px] text-muted-foreground">Self Rating</div>
                      <div className="mt-1 text-lg font-black text-foreground">{detailModal.review.self_rating ?? '-'}</div>
                    </div>
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="text-[11px] text-muted-foreground">Manager Rating</div>
                      <div className="mt-1 text-lg font-black text-foreground">{detailModal.review.manager_rating ?? '-'}</div>
                    </div>
                    <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-3">
                      <div className="text-[11px] text-blue-600 dark:text-blue-400">Final Rating</div>
                      <div className="mt-1 text-lg font-black text-blue-700 dark:text-blue-300">{detailModal.review.final_rating ?? '-'}</div>
                    </div>
                  </div>

                  {(detailModal.review.self_comments || detailModal.review.manager_comments) && (
                    <div className="mb-4 space-y-2 text-xs">
                      {detailModal.review.self_comments && (
                        <div className="rounded-xl border border-border bg-muted/30 p-3">
                          <div className="font-bold text-foreground">{tr('Catatan Karyawan', 'Self Comments')}</div>
                          <p className="mt-0.5 text-muted-foreground">{detailModal.review.self_comments}</p>
                        </div>
                      )}
                      {detailModal.review.manager_comments && (
                        <div className="rounded-xl border border-border bg-muted/30 p-3">
                          <div className="font-bold text-foreground">{tr('Catatan Manajer', 'Manager Comments')}</div>
                          <p className="mt-0.5 text-muted-foreground">{detailModal.review.manager_comments}</p>
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-xs font-black uppercase tracking-wide text-foreground">
                        {tr('Target KPI Siklus Ini', 'KPI Goals in This Cycle')}
                      </h3>
                      {detailModal.weighted_achievement_pct !== null && (
                        <Badge variant="success" className="text-[11px]">
                          {tr('Capaian Berbobot', 'Weighted Achievement')}: {detailModal.weighted_achievement_pct}% (Saran: {detailModal.suggested_rating}/5)
                        </Badge>
                      )}
                    </div>
                    {detailModal.goals.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {tr('Belum ada target KPI untuk karyawan ini pada siklus ini.', 'No KPI goals recorded for this cycle.')}
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {detailModal.goals.map((g: any) => (
                          <div key={g.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2 text-xs">
                            <div>
                              <div className="font-bold text-foreground">{g.title}</div>
                              <div className="text-[11px] text-muted-foreground">
                                Target: {g.target_value || '-'} · Actual: {g.actual_value || '-'}
                              </div>
                            </div>
                            <div className="text-right">
                              <Badge variant="secondary" className="text-[10px]">{g.weight || 0}%</Badge>
                              <div className="mt-0.5 text-[10px] uppercase text-muted-foreground">{g.status}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <DialogFooter className="bg-muted/30">
                  <Button type="button" variant="outline" onClick={() => setDetailModal(null)}>
                    {tr('Tutup', 'Close')}
                  </Button>
                  <Button type="button" onClick={() => exportAppraisalPdf(detailModal)}>
                    <FileDown size={13} /> {tr('Ekspor PDF', 'Appraisal PDF')}
                  </Button>
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </EssSubpageShell>
  );
};
