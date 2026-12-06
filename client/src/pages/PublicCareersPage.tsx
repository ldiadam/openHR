import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  MapPin,
  Building2,
  Upload,
  CheckCircle2,
  Search,
  RefreshCw,
  ShieldCheck,
  Clock,
  Users,
  Mail,
  KeyRound,
  Copy,
  Check,
  Sun,
  Moon,
  Loader2,
  FileText,
} from 'lucide-react';
import { API_BASE } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs';

function readInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('openhr_admin_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function getInitials(name: string): string {
  const words = name
    .replace(/^(PT|CV|UD|TBK|NV|FIRMA)\.?\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (name.trim().slice(0, 2) || 'HR').toUpperCase();
}

export const PublicCareersPage: React.FC = () => {
  const { tr, lang, setLang } = useLanguage();
  const [theme, setTheme] = useState<'light' | 'dark'>(readInitialTheme);
  const [company, setCompany] = useState<any | null>(null);
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [closedMessage, setClosedMessage] = useState('');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [workModeFilter, setWorkModeFilter] = useState('all');

  // Role Detail & Application modal
  const [selectedJob, setSelectedJob] = useState<any | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [coverNote, setCoverNote] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [captchaQuestion, setCaptchaQuestion] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState('');
  const [submittedJobTitle, setSubmittedJobTitle] = useState('');
  const [submittedTrackingCode, setSubmittedTrackingCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedRoleLink, setCopiedRoleLink] = useState(false);

  // Track Application modal
  const [showTrack, setShowTrack] = useState(false);
  const [trackTab, setTrackTab] = useState<'code' | 'magic'>('code');
  const [trackEmail, setTrackEmail] = useState('');
  const [trackCode, setTrackCode] = useState('');
  const [trackApps, setTrackApps] = useState<any[] | null>(null);
  const [trackMsg, setTrackMsg] = useState('');
  const [trackErr, setTrackErr] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('admin-dark', theme === 'dark');
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => {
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
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/public/careers`);
        if (res.status === 403) {
          setClosedMessage(tr('Portal karir saat ini sedang ditutup.', 'Careers portal is currently closed.'));
          return;
        }
        const data = (await res.json()) as any;
        const loadedJobs = data.jobs || [];
        setCompany(data.company || null);
        setJobs(loadedJobs);
        const requestedJobId = new URLSearchParams(window.location.search).get('job');
        if (requestedJobId) {
          const matched = loadedJobs.find((j: any) => String(j.id) === requestedJobId);
          if (matched) {
            setSelectedJob(matched);
            loadCaptcha();
          }
        }
      } catch {
        setClosedMessage(tr('Gagal memuat daftar lowongan.', 'Failed to load job openings.'));
      } finally {
        setLoading(false);
      }
    };
    load();

    // Check for ?track=<magic_token> in URL
    const params = new URLSearchParams(window.location.search);
    const trackToken = params.get('track');
    if (trackToken) {
      setShowTrack(true);
      setTrackLoading(true);
      fetch(`${API_BASE}/public/careers/track/verify?token=${encodeURIComponent(trackToken)}`)
        .then(async (r) => {
          const d = (await r.json().catch(() => ({}))) as any;
          if (!r.ok) throw new Error(d.error || tr('Tautan tidak valid.', 'Invalid link.'));
          setTrackApps(d.applications || []);
          setTrackEmail(d.email || '');
        })
        .catch((err) => setTrackErr(err.message))
        .finally(() => setTrackLoading(false));
    }
  }, []);

  const formatEmploymentType = (type: string) => {
    switch (type) {
      case 'PKWTT':
        return tr('Penuh Waktu', 'Full-Time');
      case 'PKWT':
        return tr('Kontrak', 'Contract');
      case 'probation':
        return tr('Masa Percobaan', 'Probation');
      case 'intern':
        return tr('Magang', 'Internship');
      default:
        return type;
    }
  };

  const formatWorkMode = (mode: string) => {
    switch (mode) {
      case 'onsite':
        return 'On-site';
      case 'hybrid':
        return 'Hybrid';
      case 'remote':
        return 'Remote';
      default:
        return mode;
    }
  };

  const formatExpLevel = (lvl: string) => {
    switch (lvl) {
      case 'entry':
        return tr('Fresh Grad / Entry', 'Entry Level');
      case 'junior':
        return 'Junior (1-2 yrs)';
      case 'mid':
        return 'Mid-Level (3-5 yrs)';
      case 'senior':
        return 'Senior (5+ yrs)';
      case 'lead':
        return 'Lead / Manager';
      default:
        return lvl;
    }
  };

  const parseBullets = (text?: string | null): string[] =>
    String(text || '')
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '').trim())
      .filter(Boolean);

  const departments = Array.from(new Set(jobs.map((j) => j.department_name).filter(Boolean))) as string[];
  const branches = Array.from(new Set(jobs.map((j) => j.branch_name).filter(Boolean))) as string[];
  const workModes = Array.from(new Set(jobs.map((j) => j.work_mode).filter(Boolean))) as string[];

  const q = search.trim().toLowerCase();
  const filteredJobs = jobs.filter((j) => {
    if (deptFilter !== 'all' && j.department_name !== deptFilter) return false;
    if (workModeFilter !== 'all' && j.work_mode !== workModeFilter) return false;
    if (
      q &&
      !`${j.title} ${j.department_name || ''} ${j.branch_name || ''} ${j.description || ''} ${j.requirements || ''}`
        .toLowerCase()
        .includes(q)
    ) {
      return false;
    }
    return true;
  });

  const loadCaptcha = async () => {
    try {
      const res = await fetch(`${API_BASE}/public/careers/captcha`);
      if (res.ok) {
        const data = (await res.json()) as any;
        setCaptchaQuestion(data.question || '');
        setCaptchaToken(data.token || '');
        setCaptchaAnswer('');
      }
    } catch {
      // ignore
    }
  };

  const openApply = (job: any) => {
    setSelectedJob(job);
    setFullName('');
    setEmail('');
    setPhone('');
    setCoverNote('');
    setResumeFile(null);
    setHoneypot('');
    setSubmitErr('');
    setCopiedRoleLink(false);
    loadCaptcha();
  };

  const handleCopyTrackingCode = async () => {
    if (!submittedTrackingCode) return;
    try {
      await navigator.clipboard.writeText(submittedTrackingCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyRoleLink = async () => {
    if (!selectedJob) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('job', String(selectedJob.id));
      await navigator.clipboard.writeText(url.toString());
      setCopiedRoleLink(true);
      setTimeout(() => setCopiedRoleLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;
    setSubmitting(true);
    setSubmitErr('');
    try {
      const fd = new FormData();
      fd.append('job_id', selectedJob.id);
      fd.append('full_name', fullName.trim());
      fd.append('email', email.trim());
      fd.append('phone', phone.trim());
      fd.append('cover_note', coverNote.trim());
      fd.append('captcha_token', captchaToken);
      fd.append('captcha_answer', captchaAnswer.trim());
      if (honeypot) fd.append('website', honeypot);
      if (resumeFile) {
        fd.append('file', resumeFile);
      }
      const res = await fetch(`${API_BASE}/public/careers/apply`, {
        method: 'POST',
        body: fd,
      });
      const data = (await res.json().catch(() => ({}))) as any;
      if (!res.ok) {
        loadCaptcha();
        throw new Error(data.error || tr('Gagal mengirim lamaran.', 'Failed to submit application.'));
      }
      setSubmittedJobTitle(selectedJob.title);
      setSubmittedTrackingCode(data.tracking_code || '');
      setSelectedJob(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setSubmitErr(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openTrackModal = () => {
    setShowTrack(true);
    setTrackApps(null);
    setTrackMsg('');
    setTrackErr('');
    loadCaptcha();
  };

  const handleTrackByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackLoading(true);
    setTrackErr('');
    setTrackMsg('');
    try {
      const res = await fetch(`${API_BASE}/public/careers/track/code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trackEmail.trim(),
          tracking_code: trackCode.trim(),
          captcha_token: captchaToken,
          captcha_answer: captchaAnswer.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as any;
      if (!res.ok) {
        loadCaptcha();
        throw new Error(data.error || tr('Gagal melacak lamaran.', 'Failed to track application.'));
      }
      setTrackApps(data.applications || []);
    } catch (err: any) {
      setTrackErr(err.message);
    } finally {
      setTrackLoading(false);
    }
  };

  const handleTrackMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackLoading(true);
    setTrackErr('');
    setTrackMsg('');
    try {
      const res = await fetch(`${API_BASE}/public/careers/track/magic-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trackEmail.trim(),
          captcha_token: captchaToken,
          captcha_answer: captchaAnswer.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as any;
      if (!res.ok) {
        loadCaptcha();
        throw new Error(data.error || tr('Gagal mengirim tautan.', 'Failed to send link.'));
      }
      setTrackMsg(data.message || tr('Tautan pelacakan telah dikirim ke email Anda.', 'Tracking link sent to your email.'));
      loadCaptcha();
    } catch (err: any) {
      setTrackErr(err.message);
    } finally {
      setTrackLoading(false);
    }
  };

  const companyName = company?.name || '';
  const legalName = company?.legal_name || '';
  const hasActiveFilters = Boolean(search.trim() || deptFilter !== 'all' || workModeFilter !== 'all');

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          {loading ? (
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 animate-pulse rounded-md bg-muted" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-28 animate-pulse rounded bg-muted" />
                <div className="h-2.5 w-20 animate-pulse rounded bg-muted" />
              </div>
            </div>
          ) : (
            <div className="flex min-w-0 items-center gap-3">
              {company?.logo_url ? (
                <img
                  src={company.logo_url}
                  alt={companyName || 'Company'}
                  className="h-8 w-auto max-w-[160px] object-contain"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold tracking-tight text-primary-foreground">
                  {getInitials(companyName || 'HR')}
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold tracking-tight text-foreground">
                  {companyName || tr('Karir', 'Careers')}
                </div>
                <div className="truncate text-[11px] text-muted-foreground">
                  {tr('Portal Rekrutmen', 'Careers')}
                </div>
              </div>
            </div>
          )}

          <div className="flex shrink-0 items-center gap-2">
            {!closedMessage && (
              <Button type="button" variant="outline" size="sm" onClick={openTrackModal}>
                <Search className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{tr('Pantau Lamaran', 'Track application')}</span>
                <span className="sm:hidden">{tr('Pantau', 'Track')}</span>
              </Button>
            )}

            <div className="inline-flex items-center rounded-lg border border-border bg-muted/60 p-0.5 text-[11px] font-medium">
              <button
                type="button"
                onClick={() => setLang('id')}
                className={`rounded-md px-2 py-1 transition-colors cursor-pointer ${
                  lang === 'id' ? 'bg-background text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-md px-2 py-1 transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-background text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                EN
              </button>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? tr('Mode terang', 'Light mode') : tr('Mode gelap', 'Dark mode')}
              title={theme === 'dark' ? tr('Mode terang', 'Light mode') : tr('Mode gelap', 'Dark mode')}
              className="h-8 w-8"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </header>

      {/* Editorial Hero */}
      <section className="border-b border-border bg-muted/25">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
          {loading ? (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-8">
                <div className="h-9 w-72 max-w-full animate-pulse rounded-md bg-muted" />
                <div className="h-4 w-full max-w-lg animate-pulse rounded bg-muted" />
                <div className="h-4 w-4/5 max-w-md animate-pulse rounded bg-muted" />
              </div>
              <div className="space-y-3 lg:col-span-4">
                <div className="h-24 animate-pulse rounded-lg bg-muted" />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-8">
                <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  {companyName
                    ? tr(`Lowongan kerja di ${companyName}`, `Open positions at ${companyName}`)
                    : tr('Lowongan kerja tersedia', 'Open positions')}
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {tr(
                    'Lihat posisi yang tersedia di bawah dan kirim CV Anda langsung ke tim rekrutmen kami. Setiap lamaran mendapat kode pelacakan untuk memantau status kapan saja.',
                    'Review the roles below and send your CV directly to our hiring team. Every application receives a tracking code so you can check your status anytime.'
                  )}
                </p>
              </div>

              {!closedMessage && (
                <div className="lg:col-span-4">
                  <dl className="divide-y divide-border rounded-lg border border-border bg-card px-4 py-1 text-xs">
                    <div className="flex items-center justify-between py-2.5">
                      <dt className="text-muted-foreground">{tr('Posisi terbuka', 'Open roles')}</dt>
                      <dd className="font-mono font-semibold tabular-nums text-foreground">{jobs.length}</dd>
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <dt className="text-muted-foreground">{tr('Departemen', 'Departments')}</dt>
                      <dd className="font-mono font-semibold tabular-nums text-foreground">{departments.length}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-2.5">
                      <dt className="shrink-0 text-muted-foreground">{tr('Lokasi', 'Locations')}</dt>
                      <dd className="truncate font-medium text-foreground">
                        {branches.length > 0 ? branches.join(', ') : tr('Kantor Pusat', 'Head Office')}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        {/* Submission Confirmation Banner */}
        {submittedJobTitle && (
          <div
            role="status"
            className="mb-8 flex flex-col gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div className="space-y-1">
                <p className="font-semibold text-foreground">
                  {tr('Lamaran Anda berhasil dikirim.', 'Your application has been submitted.')}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {tr(
                    `Terima kasih telah melamar untuk posisi "${submittedJobTitle}". Tim HR kami akan meninjau berkas Anda dan menghubungi melalui email atau WhatsApp.`,
                    `Thank you for applying for "${submittedJobTitle}". Our HR team will review your details and follow up by email or phone.`
                  )}
                </p>
              </div>
            </div>
            {submittedTrackingCode && (
              <div className="flex shrink-0 items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5">
                <span className="text-[11px] text-muted-foreground">{tr('Kode:', 'Code:')}</span>
                <code className="font-mono text-xs font-bold text-foreground">{submittedTrackingCode}</code>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleCopyTrackingCode}
                  className="h-6 w-6"
                  title={tr('Salin kode', 'Copy code')}
                >
                  {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
            )}
          </div>
        )}

        {closedMessage ? (
          <div className="rounded-lg border border-border bg-card px-6 py-16 text-center">
            <Briefcase className="mx-auto h-7 w-7 text-muted-foreground/60" />
            <p className="mt-3 text-sm font-medium text-foreground">{closedMessage}</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Filter Controls */}
            {!loading && jobs.length > 0 && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={tr('Cari posisi, departemen, atau lokasi...', 'Search role, department, or location...')}
                    className="pl-9"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {departments.length > 1 && (
                    <select
                      aria-label={tr('Filter departemen', 'Filter by department')}
                      value={deptFilter}
                      onChange={(e) => setDeptFilter(e.target.value)}
                      className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="all">
                        {tr('Semua departemen', 'All departments')} ({jobs.length})
                      </option>
                      {departments.map((d) => (
                        <option key={d} value={d}>
                          {d} ({jobs.filter((j) => j.department_name === d).length})
                        </option>
                      ))}
                    </select>
                  )}

                  {workModes.length > 1 && (
                    <select
                      aria-label={tr('Filter sistem kerja', 'Filter by work mode')}
                      value={workModeFilter}
                      onChange={(e) => setWorkModeFilter(e.target.value)}
                      className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="all">{tr('Semua sistem kerja', 'All work modes')}</option>
                      {workModes.map((m) => (
                        <option key={m} value={m}>
                          {formatWorkMode(m)}
                        </option>
                      ))}
                    </select>
                  )}

                  {hasActiveFilters && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSearch('');
                        setDeptFilter('all');
                        setWorkModeFilter('all');
                      }}
                    >
                      {tr('Reset', 'Reset')}
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Department Filter Strip (when multiple departments exist) */}
            {!loading && departments.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-4">
                <button
                  type="button"
                  onClick={() => setDeptFilter('all')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    deptFilter === 'all'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {tr('Semua', 'All')} <span className="font-mono opacity-75">({jobs.length})</span>
                </button>
                {departments.map((d) => {
                  const count = jobs.filter((j) => j.department_name === d).length;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDeptFilter(d)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        deptFilter === d
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                      }`}
                    >
                      {d} <span className="font-mono opacity-75">({count})</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Open Roles Ledger */}
            {loading ? (
              <div className="divide-y divide-border border-y border-border">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-2">
                      <div className="h-5 w-48 animate-pulse rounded bg-muted" />
                      <div className="h-3.5 w-72 animate-pulse rounded bg-muted" />
                    </div>
                    <div className="h-9 w-28 animate-pulse rounded-lg bg-muted" />
                  </div>
                ))}
              </div>
            ) : filteredJobs.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-card px-6 py-14 text-center">
                <Briefcase className="mx-auto h-6 w-6 text-muted-foreground/60" />
                <p className="mt-2.5 text-sm font-semibold text-foreground">
                  {jobs.length === 0
                    ? tr('Belum ada posisi terbuka saat ini', 'No open positions right now')
                    : tr('Tidak ada posisi yang sesuai filter', 'No positions match your filters')}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {jobs.length === 0
                    ? tr('Silakan periksa kembali halaman ini di lain waktu.', 'Please check back later for new openings.')
                    : tr('Ubah kata kunci pencarian atau pilih departemen lain.', 'Try a different keyword or clear the active filter.')}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border border-y border-border">
                {filteredJobs.map((j, index) => {
                  const descBullets = parseBullets(j.description);
                  const roleNum = String(index + 1).padStart(2, '0');
                  return (
                    <article
                      key={j.id}
                      onClick={() => openApply(j)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openApply(j);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      className="group grid cursor-pointer grid-cols-1 gap-4 py-6 transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none sm:px-3 md:grid-cols-12 md:items-start"
                    >
                      {/* Index */}
                      <div className="hidden pt-1 font-mono text-xs tabular-nums text-muted-foreground md:col-span-1 md:block">
                        {roleNum}
                      </div>

                      {/* Main Role Info */}
                      <div className="space-y-2.5 md:col-span-8">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <span className="font-mono text-xs tabular-nums text-muted-foreground md:hidden">
                            {roleNum}
                          </span>
                          <h2 className="text-lg font-semibold tracking-tight text-foreground group-hover:underline underline-offset-4">
                            {j.title}
                          </h2>
                          {j.experience_level && (
                            <Badge variant="outline" className="font-normal text-muted-foreground">
                              {formatExpLevel(j.experience_level)}
                            </Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5 text-foreground/85 font-medium">
                            <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                            {j.department_name || 'General'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                            {j.branch_name || tr('Kantor Pusat', 'Head Office')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatEmploymentType(j.employment_type)}</span>
                          {j.work_mode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{formatWorkMode(j.work_mode)}</span>
                            </>
                          )}
                          {Number(j.headcount) > 1 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <Users className="h-3.5 w-3.5" />
                                {j.headcount} {tr('posisi', 'openings')}
                              </span>
                            </>
                          )}
                        </div>

                        {Boolean(j.show_salary) && (j.salary_min > 0 || j.salary_max > 0) && (
                          <p className="font-mono text-xs font-medium text-foreground">
                            Rp {Number(j.salary_min || 0).toLocaleString('id-ID')} - Rp{' '}
                            {Number(j.salary_max || 0).toLocaleString('id-ID')} / {tr('bulan', 'month')}
                          </p>
                        )}

                        {descBullets.length > 0 && (
                          <p className="line-clamp-2 max-w-2xl text-xs leading-relaxed text-muted-foreground">
                            {descBullets.slice(0, 2).join(' ')}
                          </p>
                        )}
                      </div>

                      {/* Right Action Column */}
                      <div className="flex flex-row items-center justify-between gap-3 md:col-span-3 md:flex-col md:items-end md:justify-start">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          tabIndex={-1}
                          className="group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground"
                        >
                          {tr('Lihat & Lamar', 'View role & apply')}
                        </Button>
                        {j.closing_date && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {tr('Tutup', 'Closes')} {j.closing_date}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-6">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          {loading ? (
            <div className="h-3 w-44 animate-pulse rounded bg-muted" />
          ) : (
            <>
              <span>
                © {new Date().getFullYear()} {legalName || companyName || 'openHR'}
              </span>
              <span>
                {tr('Didukung oleh', 'Powered by')} <span className="font-medium text-foreground">openHR</span>
              </span>
            </>
          )}
        </div>
      </footer>

      {/* Track Application Dialog */}
      <Dialog open={showTrack} onOpenChange={setShowTrack}>
        <DialogContent className="max-w-lg p-0">
          <DialogHeader>
            <DialogTitle>{tr('Pantau Status Lamaran', 'Track your application')}</DialogTitle>
            <DialogDescription>
              {tr(
                'Masukkan kode pelacakan atau minta tautan email tanpa perlu membuat akun.',
                'Check progress with your tracking code or an email link. No account needed.'
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6">
            {trackApps !== null ? (
              <div className="space-y-4">
                {trackApps.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    {tr('Tidak ada lamaran ditemukan untuk data tersebut.', 'No applications found for those details.')}
                  </div>
                ) : (
                  trackApps.map((app) => {
                    const steps = ['applied', 'screening', 'interview', 'offer', 'hired'];
                    const idx = steps.indexOf(app.stage);
                    return (
                      <div key={app.id} className="space-y-3 rounded-lg border border-border bg-muted/20 p-4 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-foreground">{app.job_title}</div>
                            <div className="mt-0.5 text-[11px] text-muted-foreground">
                              {app.department_name || 'General'} · {app.branch_name || tr('Kantor Pusat', 'Head Office')}
                            </div>
                          </div>
                          <Badge
                            variant={
                              app.stage === 'hired'
                                ? 'success'
                                : app.stage === 'rejected'
                                ? 'destructive'
                                : 'secondary'
                            }
                            className="uppercase"
                          >
                            {app.stage}
                          </Badge>
                        </div>

                        {app.stage !== 'rejected' && (
                          <div className="grid grid-cols-5 gap-1.5 pt-1">
                            {steps.map((s, sIdx) => (
                              <div key={s} className="space-y-1 text-center">
                                <div
                                  className={`h-1.5 rounded-full ${
                                    sIdx <= idx ? 'bg-primary' : 'bg-muted'
                                  }`}
                                />
                                <div
                                  className={`text-[10px] font-medium capitalize ${
                                    sIdx <= idx ? 'text-foreground' : 'text-muted-foreground'
                                  }`}
                                >
                                  {s}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between border-t border-border pt-2.5 text-[11px] text-muted-foreground">
                          <span>
                            {tr('Kode:', 'Code:')}{' '}
                            <strong className="font-mono text-foreground">{app.tracking_code || '-'}</strong>
                          </span>
                          <span className="font-mono">{String(app.updated_at || app.created_at || '').slice(0, 10)}</span>
                        </div>
                      </div>
                    );
                  })
                )}

                <div className="flex justify-end pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setTrackApps(null);
                      loadCaptcha();
                    }}
                  >
                    {tr('Cek lamaran lain', 'Check another')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <Tabs
                  value={trackTab}
                  onValueChange={(v) => {
                    setTrackTab(v as 'code' | 'magic');
                    setTrackErr('');
                    setTrackMsg('');
                  }}
                >
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="code" className="gap-1.5">
                      <KeyRound className="h-3.5 w-3.5" />
                      {tr('Kode Pelacakan', 'Tracking code')}
                    </TabsTrigger>
                    <TabsTrigger value="magic" className="gap-1.5">
                      <Mail className="h-3.5 w-3.5" />
                      {tr('Tautan Email', 'Email link')}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>

                {trackErr && (
                  <div
                    role="alert"
                    className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  >
                    {trackErr}
                  </div>
                )}
                {trackMsg && (
                  <div
                    role="status"
                    className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-foreground"
                  >
                    {trackMsg}
                  </div>
                )}

                <form
                  onSubmit={trackTab === 'code' ? handleTrackByCode : handleTrackMagicLink}
                  className="grid gap-3.5"
                >
                  <div className="grid gap-1.5">
                    <Label htmlFor="track-email">Email *</Label>
                    <Input
                      id="track-email"
                      required
                      type="email"
                      value={trackEmail}
                      onChange={(e) => setTrackEmail(e.target.value)}
                      placeholder="name@email.com"
                    />
                  </div>

                  {trackTab === 'code' && (
                    <div className="grid gap-1.5">
                      <Label htmlFor="track-code">{tr('Kode Pelacakan *', 'Tracking code *')}</Label>
                      <Input
                        id="track-code"
                        required
                        value={trackCode}
                        onChange={(e) => setTrackCode(e.target.value.toUpperCase())}
                        placeholder="APP-XXXXXX"
                        className="font-mono uppercase"
                      />
                    </div>
                  )}

                  <div className="rounded-lg border border-border bg-muted/40 p-3">
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <ShieldCheck className="h-3.5 w-3.5 text-muted-foreground" />
                        {tr('Verifikasi keamanan *', 'Security check *')}
                      </span>
                      <button
                        type="button"
                        onClick={loadCaptcha}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" /> {tr('Ganti soal', 'Refresh')}
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="shrink-0 rounded-md border border-border bg-background px-3 py-2 font-mono text-xs font-semibold text-foreground">
                        {captchaQuestion || '...'}
                      </span>
                      <Input
                        required
                        inputMode="numeric"
                        value={captchaAnswer}
                        onChange={(e) => setCaptchaAnswer(e.target.value)}
                        placeholder={tr('Jawaban', 'Answer')}
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <Button type="button" variant="outline" onClick={() => setShowTrack(false)}>
                      {tr('Tutup', 'Close')}
                    </Button>
                    <Button type="submit" disabled={trackLoading}>
                      {trackLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>
                        {trackTab === 'code'
                          ? tr('Cek Status', 'Check status')
                          : tr('Kirim Tautan', 'Send link')}
                      </span>
                    </Button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Role Detail & Application Dialog */}
      <Dialog open={Boolean(selectedJob)} onOpenChange={(open) => !open && setSelectedJob(null)}>
        <DialogContent className="max-w-4xl p-0">
          {selectedJob && (
            <>
              <DialogHeader className="pr-12">
                <div className="flex flex-wrap items-center gap-2">
                  <DialogTitle className="text-lg">{selectedJob.title}</DialogTitle>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCopyRoleLink}
                    className="h-7 px-2 text-[11px] text-muted-foreground"
                  >
                    {copiedRoleLink ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>{tr('Tersalin', 'Copied')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>{tr('Salin tautan', 'Copy link')}</span>
                      </>
                    )}
                  </Button>
                </div>
                <DialogDescription className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1">
                  <span className="font-medium text-foreground/85">
                    {selectedJob.department_name || 'General'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedJob.branch_name || tr('Kantor Pusat', 'Head Office')}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatEmploymentType(selectedJob.employment_type)}</span>
                  {selectedJob.work_mode && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatWorkMode(selectedJob.work_mode)}</span>
                    </>
                  )}
                  {selectedJob.experience_level && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatExpLevel(selectedJob.experience_level)}</span>
                    </>
                  )}
                </DialogDescription>
              </DialogHeader>

              <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto overscroll-contain lg:grid-cols-12">
                {/* Left: Role Details */}
                <div className="space-y-6 border-b border-border bg-muted/25 p-6 lg:col-span-6 lg:border-b-0 lg:border-r">
                  {Boolean(selectedJob.show_salary) &&
                    (selectedJob.salary_min > 0 || selectedJob.salary_max > 0) && (
                      <div className="rounded-lg border border-border bg-card px-3.5 py-2.5">
                        <div className="text-[11px] text-muted-foreground">
                          {tr('Kisaran kompensasi', 'Compensation range')}
                        </div>
                        <div className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                          Rp {Number(selectedJob.salary_min || 0).toLocaleString('id-ID')} - Rp{' '}
                          {Number(selectedJob.salary_max || 0).toLocaleString('id-ID')} / {tr('bulan', 'month')}
                        </div>
                      </div>
                    )}

                  {selectedJob.description ? (
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {tr('Tanggung jawab', 'Responsibilities')}
                      </h3>
                      <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-foreground/90">
                        {parseBullets(selectedJob.description).map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      {tr('Tidak ada deskripsi tambahan.', 'No additional description provided.')}
                    </p>
                  )}

                  {selectedJob.requirements && (
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {tr('Kualifikasi', 'Requirements')}
                      </h3>
                      <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-foreground/90">
                        {parseBullets(selectedJob.requirements).map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedJob.closing_date && (
                    <div className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      <span>
                        {tr('Batas akhir lamaran:', 'Application deadline:')}{' '}
                        <strong className="font-mono text-foreground">{selectedJob.closing_date}</strong>
                      </span>
                    </div>
                  )}
                </div>

                {/* Right: Application Form */}
                <div className="p-6 lg:col-span-6">
                  <h3 className="mb-4 text-sm font-semibold text-foreground">
                    {tr('Kirim lamaran Anda', 'Submit your application')}
                  </h3>

                  {submitErr && (
                    <div
                      role="alert"
                      className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
                    >
                      {submitErr}
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className="grid gap-3.5">
                    <div className="grid gap-1.5">
                      <Label htmlFor="apply-name">{tr('Nama lengkap *', 'Full name *')}</Label>
                      <Input
                        id="apply-name"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Budi Santoso"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="grid gap-1.5">
                        <Label htmlFor="apply-email">Email *</Label>
                        <Input
                          id="apply-email"
                          required
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="budi@email.com"
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="apply-phone">{tr('No. HP / WhatsApp', 'Phone / WhatsApp')}</Label>
                        <Input
                          id="apply-phone"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="0812..."
                        />
                      </div>
                    </div>

                    <div className="grid gap-1.5">
                      <Label htmlFor="apply-note">
                        {tr('Catatan singkat / tautan portofolio', 'Short note or portfolio link')}
                      </Label>
                      <Textarea
                        id="apply-note"
                        rows={3}
                        value={coverNote}
                        onChange={(e) => setCoverNote(e.target.value)}
                        placeholder={tr(
                          'Ceritakan pengalaman relevan Anda secara singkat...',
                          'Share your relevant experience briefly...'
                        )}
                      />
                    </div>

                    <div className="grid gap-1.5">
                      <Label htmlFor="apply-cv">
                        {tr('Unggah CV / Resume (PDF/DOC/DOCX, maks 5 MB)', 'Upload CV / Resume (PDF/DOC/DOCX, max 5 MB)')}
                      </Label>
                      <label
                        htmlFor="apply-cv"
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-dashed border-input bg-background px-3 py-2.5 text-xs text-muted-foreground transition-colors hover:bg-muted/40"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {resumeFile ? (
                            <FileText className="h-4 w-4 shrink-0 text-foreground" />
                          ) : (
                            <Upload className="h-4 w-4 shrink-0 text-muted-foreground" />
                          )}
                          <span className={`truncate ${resumeFile ? 'font-medium text-foreground' : ''}`}>
                            {resumeFile ? resumeFile.name : tr('Pilih file CV...', 'Choose CV file...')}
                          </span>
                        </span>
                        <input
                          id="apply-cv"
                          type="file"
                          accept=".pdf,.doc,.docx"
                          className="sr-only"
                          onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                        />
                      </label>
                    </div>

                    {/* Honeypot anti-bot trap */}
                    <input
                      type="text"
                      name="website"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                      tabIndex={-1}
                      autoComplete="off"
                      className="hidden"
                      aria-hidden="true"
                    />

                    {/* CAPTCHA Challenge */}
                    <div className="rounded-lg border border-border bg-muted/40 p-3">
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                          <ShieldCheck className="h-3.5 w-3.5 text-muted-foreground" />
                          {tr('Verifikasi keamanan *', 'Security check *')}
                        </span>
                        <button
                          type="button"
                          onClick={loadCaptcha}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          <RefreshCw className="h-3 w-3" /> {tr('Ganti soal', 'Refresh')}
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="shrink-0 rounded-md border border-border bg-background px-3 py-2 font-mono text-xs font-semibold text-foreground">
                          {captchaQuestion || '...'}
                        </span>
                        <Input
                          required
                          inputMode="numeric"
                          value={captchaAnswer}
                          onChange={(e) => setCaptchaAnswer(e.target.value)}
                          placeholder={tr('Jawaban', 'Answer')}
                          className="h-8 text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <Button type="button" variant="outline" onClick={() => setSelectedJob(null)}>
                        {tr('Batal', 'Cancel')}
                      </Button>
                      <Button type="submit" disabled={submitting}>
                        {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>
                          {submitting ? tr('Mengirim...', 'Submitting...') : tr('Kirim Lamaran', 'Submit application')}
                        </span>
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
