import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  Plus,
  ExternalLink,
  Copy,
  Calendar as CalendarIcon,
  ClipboardCheck,
  Briefcase,
  Users,
  Globe,
  ChevronDown,
  Rss,
} from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE, apiFetch, getToken } from '../api';
import { confirmAction } from '@/components/ui/confirm-dialog';
import { AtsCvReviewDialog } from '../components/AtsCvReviewDialog';
import { useLanguage } from '../context/LanguageContext';
import { PageSkeleton } from '../components/Skeleton';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Candidate, JobOpening, OnboardingHire, RefOption } from '@/components/recruitment/types';
import { CandidateDetailSheet } from '@/components/recruitment/CandidateDetailSheet';
import { PipelineView } from '@/components/recruitment/PipelineView';
import { JobOpeningsTab } from '@/components/recruitment/JobOpeningsTab';
import { InterviewCalendarTab } from '@/components/recruitment/InterviewCalendarTab';
import { OnboardingTab } from '@/components/recruitment/OnboardingTab';
import {
  CandidateFormDialog,
  InterviewScheduleDialog,
  JobFormDialog,
  OfferLetterDialog,
} from '@/components/recruitment/RecruitmentDialogs';

type RecruitmentTab = 'pipeline' | 'jobs' | 'calendar' | 'onboarding';

export const RecruitmentPage: React.FC = () => {
  const { tr } = useLanguage();
  const [tab, setTab] = useState<RecruitmentTab>('pipeline');
  const [viewMode, setViewMode] = useState<'board' | 'table'>('board');

  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [departments, setDepartments] = useState<RefOption[]>([]);
  const [branches, setBranches] = useState<RefOption[]>([]);
  const [hires, setHires] = useState<OnboardingHire[]>([]);
  const [loading, setLoading] = useState(true);

  // Pipeline filters
  const [search, setSearch] = useState('');
  const [jobFilter, setJobFilter] = useState('all');
  const [atsMinScore, setAtsMinScore] = useState<'all' | '60' | '80'>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'ats_desc'>('updated');
  const [rescoringJobId, setRescoringJobId] = useState<string | null>(null);

  // Active Drawer & Modals
  const [selectedCandId, setSelectedCandId] = useState<string | null>(null);
  const [atsReviewCand, setAtsReviewCand] = useState<Candidate | null>(null);
  const [showJobDialog, setShowJobDialog] = useState(false);
  const [editingJob, setEditingJob] = useState<JobOpening | null>(null);
  const [showCandDialog, setShowCandDialog] = useState(false);
  const [editingCand, setEditingCand] = useState<Candidate | null>(null);
  const [interviewCand, setInterviewCand] = useState<Candidate | null>(null);
  const [offerCand, setOfferCand] = useState<Candidate | null>(null);

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [res, onbRes] = await Promise.all([
        apiFetch('/recruitment'),
        apiFetch('/recruitment/onboarding').catch(() => ({ hires: [] })),
      ]);
      setJobs(res.jobs || []);
      setCandidates(res.candidates || []);
      setDepartments(res.departments || []);
      setBranches(res.branches || []);
      setHires(onbRes.hires || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const selectedCandidate = selectedCandId ? candidates.find((c) => c.id === selectedCandId) || null : null;

  /* ---- Job actions ---- */
  const handleChangeJobStatus = async (job: JobOpening, status: string) => {
    setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status } : j)));
    try {
      await apiFetch(`/recruitment/jobs/${job.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      toast.success(tr('Status lowongan diperbarui.', 'Job status updated.'));
    } catch (err: any) {
      toast.error(err.message);
      await load(true);
    }
  };

  const handleRescoreJob = async (jobId: string) => {
    setRescoringJobId(jobId);
    try {
      const res = await apiFetch(`/recruitment/jobs/${jobId}/rescore`, { method: 'POST' });
      toast.success(
        tr(
          `${res.rescored || 0} CV kandidat berhasil dinilai ulang.`,
          `${res.rescored || 0} candidate CVs rescored.`
        )
      );
      await load(true);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setRescoringJobId(null);
    }
  };

  const handleDeleteJob = async (j: JobOpening) => {
    const ok = await confirmAction({
      title: tr('Hapus Lowongan?', 'Delete Job Opening?'),
      description: tr(
        `Hapus lowongan "${j.title}" beserta kandidatnya?`,
        `Delete job "${j.title}" and its candidates?`
      ),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/recruitment/jobs/${j.id}`, { method: 'DELETE' });
      toast.success(tr('Lowongan dihapus.', 'Job opening deleted.'));
      if (jobFilter === j.id) setJobFilter('all');
      await load(true);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  /* ---- Candidate actions ---- */
  const moveStage = async (id: string, stage: string) => {
    const cand = candidates.find((c) => c.id === id);
    if (stage === 'interview' && cand) {
      setInterviewCand(cand);
      return;
    }
    if (stage === 'offer' && cand) {
      setOfferCand(cand);
      return;
    }
    setCandidates((prev) => prev.map((c) => (c.id === id ? { ...c, stage } : c)));
    try {
      await apiFetch(`/recruitment/candidates/${id}`, { method: 'PUT', body: JSON.stringify({ stage }) });
      await load(true);
    } catch (err: any) {
      toast.error(err.message);
      await load(true);
    }
  };

  const rateCandidate = async (id: string, rating: number) => {
    setCandidates((prev) => prev.map((c) => (c.id === id ? { ...c, rating } : c)));
    try {
      await apiFetch(`/recruitment/candidates/${id}`, { method: 'PUT', body: JSON.stringify({ rating }) });
    } catch (err: any) {
      toast.error(err.message);
      await load(true);
    }
  };

  const hireCandidate = async (c: Candidate) => {
    const ok = await confirmAction({
      title: tr('Rekrut Kandidat?', 'Hire Candidate?'),
      description: tr(
        `Rekrut ${c.full_name} menjadi karyawan dan buat checklist onboarding?`,
        `Hire ${c.full_name} into Employees and generate onboarding checklist?`
      ),
      confirmLabel: tr('Ya, Rekrut', 'Yes, Hire'),
      cancelLabel: tr('Batal', 'Cancel'),
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/recruitment/candidates/${c.id}/hire`, { method: 'POST', body: JSON.stringify({}) });
      toast.success(tr(`${c.full_name} resmi direkrut (NIK: ${res.nik}).`, `${c.full_name} hired (NIK: ${res.nik}).`));
      await load(true);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const cancelHire = async (c: Candidate) => {
    const ok = await confirmAction({
      title: tr('Batalkan Rekrutmen?', 'Cancel Hire?'),
      description: tr(
        `Batalkan status rekrut untuk ${c.full_name}? Data karyawan & checklist onboarding baru akan dihapus dan kandidat dikembalikan ke tahap Offer.`,
        `Cancel hire for ${c.full_name}? This will remove the new employee & onboarding record and move them back to Offer.`
      ),
      confirmLabel: tr('Batalkan Rekrut', 'Cancel Hire'),
      cancelLabel: tr('Tutup', 'Close'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/recruitment/candidates/${c.id}/cancel-hire`, { method: 'POST', body: JSON.stringify({}) });
      toast.success(tr(`Rekrutmen ${c.full_name} dibatalkan.`, `Hire cancelled for ${c.full_name}.`));
      await load(true);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deleteCandidate = async (c: Candidate) => {
    const ok = await confirmAction({
      title: tr('Hapus Kandidat?', 'Delete Candidate?'),
      description: tr(`Hapus kandidat "${c.full_name}"?`, `Delete candidate "${c.full_name}"?`),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/recruitment/candidates/${c.id}`, { method: 'DELETE' });
      if (selectedCandId === c.id) setSelectedCandId(null);
      toast.success(tr('Kandidat dihapus.', 'Candidate deleted.'));
      await load(true);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const viewOfferLetter = async (c: Candidate) => {
    try {
      const token = getToken();
      const res = await fetch(`${API_BASE}/recruitment/candidates/${c.id}/offer-letter`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(tr('Offer Letter belum tersedia.', 'Offer Letter not found.'));
      const blob = await res.blob();
      window.open(URL.createObjectURL(blob), '_blank');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const toggleOnboardingTask = async (taskId: string) => {
    setHires((prev) =>
      prev.map((h) => ({
        ...h,
        tasks: h.tasks.map((t) => (t.id === taskId ? { ...t, is_completed: t.is_completed ? 0 : 1 } : t)),
      }))
    );
    try {
      await apiFetch(`/recruitment/onboarding/${taskId}/toggle`, { method: 'POST' });
    } catch (err: any) {
      toast.error(err.message);
      await load(true);
    }
  };

  /* ---- Filtering & Metrics ---- */
  const q = search.trim().toLowerCase();
  const filteredCandidates = candidates
    .filter((c) => {
      if (jobFilter !== 'all' && c.job_id !== jobFilter) return false;
      if (atsMinScore !== 'all') {
        const min = Number(atsMinScore);
        if (typeof c.ats_score !== 'number' || c.ats_score < min) return false;
      }
      if (
        q &&
        !`${c.full_name} ${c.email || ''} ${c.job_title || ''} ${c.ats_breakdown_json || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'ats_desc') {
        const sa = typeof a.ats_score === 'number' ? a.ats_score : -1;
        const sb = typeof b.ats_score === 'number' ? b.ats_score : -1;
        if (sb !== sa) return sb - sa;
      }
      return String(b.updated_at || '').localeCompare(String(a.updated_at || ''));
    });

  const openJobsCount = jobs.filter((j) => j.status === 'open').length;
  const activeCandidatesCount = candidates.filter((c) => c.stage !== 'rejected' && c.stage !== 'hired').length;
  const scheduledInterviewsCount = candidates.filter((c) => Boolean(c.interview_at)).length;
  const activeOnboardingCount = hires.filter((h) => h.tasks.some((t) => !t.is_completed)).length;

  if (loading) return <PageSkeleton cards={4} rows={6} />;

  return (
    <div className="space-y-5">
      {/* Clean Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {tr('Rekrutmen & Onboarding', 'Recruitment & Onboarding')}
          </h1>
          <p className="text-xs text-muted-foreground">
            {tr(
              'Kelola pipeline kandidat, lowongan aktif, jadwal interview, dan onboarding karyawan baru.',
              'Manage your candidate pipeline, open roles, interviews, and new-hire onboarding.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5">
                <Globe size={14} />
                <span>{tr('Portal Karir', 'Careers Portal')}</span>
                <ChevronDown size={13} className="opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem asChild>
                <a href="/careers" target="_blank" rel="noreferrer">
                  <ExternalLink size={13} />
                  <span>{tr('Buka Halaman Karir', 'Open Careers Page')}</span>
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  navigator.clipboard?.writeText(`${window.location.origin}/careers`);
                  toast.success(tr('Tautan halaman karir disalin.', 'Careers page link copied.'));
                }}
              >
                <Copy size={13} />
                <span>{tr('Salin Tautan Portal', 'Copy Portal Link')}</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {tr('Feed Lowongan', 'Job Feeds')}
              </DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <a href={`${API_BASE}/public/careers/feed.xml`} target="_blank" rel="noreferrer">
                  <Rss size={13} />
                  <span>XML Job Feed</span>
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href={`${API_BASE}/public/careers/feed.json`} target="_blank" rel="noreferrer">
                  <Rss size={13} />
                  <span>JSON Job Feed</span>
                </a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {jobs.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingCand(null);
                setShowCandDialog(true);
              }}
            >
              <UserPlus size={14} />
              <span>{tr('Tambah Kandidat', 'Add Candidate')}</span>
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            onClick={() => {
              setEditingJob(null);
              setShowJobDialog(true);
            }}
          >
            <Plus size={14} />
            <span>{tr('Lowongan Baru', 'New Job')}</span>
          </Button>
        </div>
      </div>

      {/* Compact Unified Metric Bar */}
      <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <button
          type="button"
          onClick={() => setTab('jobs')}
          className="px-4 py-3 text-left transition-colors hover:bg-muted/40 cursor-pointer"
        >
          <div className="text-[11px] font-medium text-muted-foreground">{tr('Lowongan Aktif', 'Open Roles')}</div>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span className="text-lg font-bold tabular-nums text-foreground">{openJobsCount}</span>
            <span className="text-[11px] text-muted-foreground">/ {jobs.length}</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab('pipeline')}
          className="px-4 py-3 text-left transition-colors hover:bg-muted/40 cursor-pointer"
        >
          <div className="text-[11px] font-medium text-muted-foreground">{tr('Kandidat Aktif', 'Active Pipeline')}</div>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span className="text-lg font-bold tabular-nums text-foreground">{activeCandidatesCount}</span>
            <span className="text-[11px] text-muted-foreground">/ {candidates.length} {tr('total', 'total')}</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab('calendar')}
          className="px-4 py-3 text-left transition-colors hover:bg-muted/40 cursor-pointer"
        >
          <div className="text-[11px] font-medium text-muted-foreground">{tr('Jadwal Interview', 'Interviews')}</div>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span className="text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {scheduledInterviewsCount}
            </span>
            <span className="text-[11px] text-muted-foreground">{tr('terjadwal', 'scheduled')}</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab('onboarding')}
          className="px-4 py-3 text-left transition-colors hover:bg-muted/40 cursor-pointer"
        >
          <div className="text-[11px] font-medium text-muted-foreground">{tr('Onboarding', 'Onboarding')}</div>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {activeOnboardingCount}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {tr('berjalan', 'in progress')} · {hires.length} {tr('total', 'total')}
            </span>
          </div>
        </button>
      </div>

      {/* Primary Section Tabs */}
      <Tabs value={tab} onValueChange={(v) => setTab(v as RecruitmentTab)}>
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="pipeline" className="gap-1.5">
            <Users size={13} />
            <span>{tr('Pipeline', 'Pipeline')}</span>
            <span className="font-mono text-[10px] opacity-70">{candidates.length}</span>
          </TabsTrigger>
          <TabsTrigger value="jobs" className="gap-1.5">
            <Briefcase size={13} />
            <span>{tr('Lowongan', 'Job Openings')}</span>
            <span className="font-mono text-[10px] opacity-70">{jobs.length}</span>
          </TabsTrigger>
          <TabsTrigger value="calendar" className="gap-1.5">
            <CalendarIcon size={13} />
            <span>{tr('Interview', 'Interviews')}</span>
            <span className="font-mono text-[10px] opacity-70">{scheduledInterviewsCount}</span>
          </TabsTrigger>
          <TabsTrigger value="onboarding" className="gap-1.5">
            <ClipboardCheck size={13} />
            <span>{tr('Onboarding', 'Onboarding')}</span>
            <span className="font-mono text-[10px] opacity-70">{hires.length}</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Active Tab Content */}
      {tab === 'pipeline' && (
        <PipelineView
          jobs={jobs}
          candidates={filteredCandidates}
          search={search}
          onSearchChange={setSearch}
          jobFilter={jobFilter}
          onJobFilterChange={setJobFilter}
          atsMinScore={atsMinScore}
          onAtsMinScoreChange={setAtsMinScore}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onSelectCandidate={(c) => setSelectedCandId(c.id)}
          onMoveStage={moveStage}
          onOpenAts={(c) => setAtsReviewCand(c)}
          onOpenInterview={(c) => setInterviewCand(c)}
          onOpenOffer={(c) => setOfferCand(c)}
          onViewOfferLetter={viewOfferLetter}
          onEditCandidate={(c) => {
            setEditingCand(c);
            setShowCandDialog(true);
          }}
          onHireCandidate={hireCandidate}
          onCancelHire={cancelHire}
          onDeleteCandidate={deleteCandidate}
          onAddCandidate={() => {
            setEditingCand(null);
            setShowCandDialog(true);
          }}
        />
      )}

      {tab === 'jobs' && (
        <JobOpeningsTab
          jobs={jobs}
          candidates={candidates}
          rescoringJobId={rescoringJobId}
          onNewJob={() => {
            setEditingJob(null);
            setShowJobDialog(true);
          }}
          onEditJob={(j) => {
            setEditingJob(j);
            setShowJobDialog(true);
          }}
          onDeleteJob={handleDeleteJob}
          onChangeJobStatus={handleChangeJobStatus}
          onRescoreJob={handleRescoreJob}
          onViewCandidates={(jobId) => {
            setJobFilter(jobId);
            setTab('pipeline');
          }}
        />
      )}

      {tab === 'calendar' && (
        <InterviewCalendarTab
          candidates={candidates}
          onSelectCandidate={(c) => setSelectedCandId(c.id)}
          onReschedule={(c) => setInterviewCand(c)}
        />
      )}

      {tab === 'onboarding' && (
        <OnboardingTab
          hires={hires}
          onToggleTask={toggleOnboardingTask}
          departments={departments}
          branches={branches}
          onConverted={() => load(true)}
        />
      )}

      {/* Candidate Detail Slide-Over Sheet */}
      <CandidateDetailSheet
        candidate={selectedCandidate}
        open={Boolean(selectedCandidate)}
        onOpenChange={(open) => {
          if (!open) setSelectedCandId(null);
        }}
        onMoveStage={moveStage}
        onRate={rateCandidate}
        onOpenAts={(c) => setAtsReviewCand(c)}
        onOpenInterview={(c) => setInterviewCand(c)}
        onOpenOffer={(c) => setOfferCand(c)}
        onViewOfferLetter={viewOfferLetter}
        onEdit={(c) => {
          setEditingCand(c);
          setShowCandDialog(true);
        }}
        onHire={hireCandidate}
        onCancelHire={cancelHire}
        onDelete={deleteCandidate}
      />

      {/* Dialogs */}
      <JobFormDialog
        open={showJobDialog}
        onOpenChange={setShowJobDialog}
        editingJob={editingJob}
        departments={departments}
        branches={branches}
        onSaved={() => load(true)}
      />

      <CandidateFormDialog
        open={showCandDialog}
        onOpenChange={setShowCandDialog}
        editingCandidate={editingCand}
        jobs={jobs}
        defaultJobId={jobFilter}
        onSaved={() => load(true)}
      />

      <InterviewScheduleDialog
        candidate={interviewCand}
        onClose={() => setInterviewCand(null)}
        onSaved={() => load(true)}
      />

      <OfferLetterDialog
        candidate={offerCand}
        jobs={jobs}
        onClose={() => setOfferCand(null)}
        onSaved={() => load(true)}
      />

      {/* ATS CV Review Split-Pane Dialog */}
      <AtsCvReviewDialog
        candidate={atsReviewCand}
        open={Boolean(atsReviewCand)}
        onOpenChange={(open) => {
          if (!open) setAtsReviewCand(null);
        }}
        onStageChange={moveStage}
        onRescored={() => load(true)}
      />
    </div>
  );
};
