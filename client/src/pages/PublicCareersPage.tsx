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

  // Desktop split-pane active role + Apply modal state
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [applyJob, setApplyJob] = useState<any | null>(null);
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
  const [copiedRoleId, setCopiedRoleId] = useState<string | null>(null);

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
            setActiveJobId(String(matched.id));
            if (window.innerWidth < 1024) {
              setApplyJob(matched);
              loadCaptcha();
            }
          }
        } else if (loadedJobs.length > 0) {
          setActiveJobId(String(loadedJobs[0].id));
        }
      } catch {
        setClosedMessage(tr('Gagal memuat daftar lowongan.', 'Failed to load job openings.'));
      } finally {
        setLoading(false);
      }
    };
    load();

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

  const activeJob =
    filteredJobs.find((j) => String(j.id) === activeJobId) || filteredJobs[0] || null;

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

  const openApplyModal = (job: any) => {
    setApplyJob(job);
    setFullName('');
    setEmail('');
    setPhone('');
    setCoverNote('');
    setResumeFile(null);
    setHoneypot('');
    setSubmitErr('');
    loadCaptcha();
  };

  const handleSelectRole = (job: any) => {
    setActiveJobId(String(job.id));
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      openApplyModal(job);
    }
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

  const handleCopyRoleLink = async (job: any) => {
    if (!job) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('job', String(job.id));
      await navigator.clipboard.writeText(url.toString());
      setCopiedRoleId(String(job.id));
      setTimeout(() => setCopiedRoleId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyJob) return;
    setSubmitting(true);
    setSubmitErr('');
    try {
      const fd = new FormData();
      fd.append('job_id', applyJob.id);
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
      setSubmittedJobTitle(applyJob.title);
      setSubmittedTrackingCode(data.tracking_code || '');
      setApplyJob(null);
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

  const pipelineStages = [
    {
      num: '01',
      title: tr('Lamaran Diterima', 'Applied'),
      desc: tr('Berkas dan CV masuk langsung ke tim rekrutmen dengan kode pelacakan unik.', 'Your CV reaches our hiring desk directly with a unique tracking code.'),
    },
    {
      num: '02',
      title: tr('Penyaringan', 'Screening'),
      desc: tr('Tim HR meninjau kesesuaian pengalaman dan kualifikasi posisi.', 'Our HR team reviews your background against role requirements.'),
    },
    {
      num: '03',
      title: tr('Wawancara', 'Interview'),
      desc: tr('Diskusi teknis dan operasional bersama pimpinan departemen terkait.', 'Role-focused conversation with the hiring manager and team.'),
    },
    {
      num: '04',
      title: tr('Penawaran', 'Offer'),
      desc: tr('Konfirmasi kompensasi, tanggal mulai, dan dokumen bergabung.', 'Compensation details, start date, and onboarding confirmation.'),
    },
  ];

  return (
    <div
      className="careers-theme min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--careers-bg)', color: 'var(--careers-ink)' }}
    >
      {/* 1. Masthead */}
      <header
        className="sticky top-0 z-30 border-b"
        style={{
          backgroundColor: 'var(--careers-bg)',
          borderColor: 'var(--careers-border)',
        }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          {loading ? (
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 animate-pulse rounded-md" style={{ backgroundColor: 'var(--careers-surface-subtle)' }} />
              <div className="h-4 w-32 animate-pulse rounded" style={{ backgroundColor: 'var(--careers-surface-subtle)' }} />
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
                <div
                  className="careers-display flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs font-bold tracking-tight"
                  style={{
                    backgroundColor: 'var(--careers-ink)',
                    color: 'var(--careers-bg)',
                  }}
                >
                  {getInitials(companyName || 'HR')}
                </div>
              )}
              <div className="min-w-0">
                <div className="careers-display truncate text-sm font-bold tracking-tight">
                  {companyName || tr('Karir', 'Careers')}
                </div>
                <div className="truncate text-[11px]" style={{ color: 'var(--careers-ink-muted)' }}>
                  {legalName && legalName !== companyName ? legalName : tr('Portal Rekrutmen', 'Hiring Desk')}
                </div>
              </div>
            </div>
          )}

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {!loading && !closedMessage && (
              <div
                className="careers-mono hidden items-center gap-2 border-r pr-3 text-[11px] font-medium md:flex"
                style={{
                  borderColor: 'var(--careers-border)',
                  color: 'var(--careers-ink-muted)',
                }}
              >
                <span
                  className="inline-block h-2 w-2 rounded-[2px]"
                  style={{ backgroundColor: 'var(--careers-accent)' }}
                />
                <span>
                  {String(jobs.length).padStart(2, '0')} {tr('Lowongan Aktif', 'Open Roles')}
                </span>
              </div>
            )}

            {!closedMessage && (
              <button
                type="button"
                onClick={openTrackModal}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--careers-surface)',
                  borderColor: 'var(--careers-border)',
                  color: 'var(--careers-ink)',
                }}
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{tr('Pantau Lamaran', 'Track application')}</span>
                <span className="sm:hidden">{tr('Pantau', 'Track')}</span>
              </button>
            )}

            <div
              className="inline-flex items-center rounded-md border p-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--careers-surface-subtle)',
                borderColor: 'var(--careers-border)',
              }}
            >
              <button
                type="button"
                onClick={() => setLang('id')}
                className="rounded px-2 py-1 transition-colors cursor-pointer"
                style={
                  lang === 'id'
                    ? { backgroundColor: 'var(--careers-surface)', color: 'var(--careers-ink)' }
                    : { color: 'var(--careers-ink-muted)' }
                }
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className="rounded px-2 py-1 transition-colors cursor-pointer"
                style={
                  lang === 'en'
                    ? { backgroundColor: 'var(--careers-surface)', color: 'var(--careers-ink)' }
                    : { color: 'var(--careers-ink-muted)' }
                }
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? tr('Mode terang', 'Light mode') : tr('Mode gelap', 'Dark mode')}
              title={theme === 'dark' ? tr('Mode terang', 'Light mode') : tr('Mode gelap', 'Dark mode')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--careers-surface)',
                borderColor: 'var(--careers-border)',
                color: 'var(--careers-ink)',
              }}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* 2. Statement Editorial Hero + Live Spec Sheet */}
      <section className="border-b" style={{ borderColor: 'var(--careers-border)' }}>
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
          {loading ? (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                <div className="h-12 w-3/4 animate-pulse rounded-md" style={{ backgroundColor: 'var(--careers-surface-subtle)' }} />
                <div className="h-5 w-2/3 animate-pulse rounded" style={{ backgroundColor: 'var(--careers-surface-subtle)' }} />
              </div>
              <div className="h-36 animate-pulse rounded-lg lg:col-span-4" style={{ backgroundColor: 'var(--careers-surface-subtle)' }} />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-8">
                <div
                  className="mb-5 h-1 w-12"
                  style={{ backgroundColor: 'var(--careers-accent)' }}
                />
                <h1
                  className="careers-display font-bold tracking-[-0.035em]"
                  style={{ fontSize: 'clamp(2.25rem, 5vw, 4.1rem)', lineHeight: 1.02 }}
                >
                  {companyName
                    ? tr(`Bergabung dengan tim ${companyName}.`, `Join the team at ${companyName}.`)
                    : tr('Lowongan kerja terbuka.', 'Open roles across our team.')}
                </h1>
                <p
                  className="mt-5 max-w-xl text-sm leading-relaxed sm:text-base"
                  style={{ color: 'var(--careers-ink-muted)' }}
                >
                  {tr(
                    'Pilih posisi di bawah untuk membaca tanggung jawab dan kualifikasi lengkap. Lamaran Anda masuk langsung ke tim rekrutmen kami dengan kode pelacakan status.',
                    'Select any position below to read the full responsibilities and requirements. Your application goes straight to our hiring team with a live status code.'
                  )}
                </p>
              </div>

              {/* Live Spec Sheet (Real API Data Only) */}
              {!closedMessage && (
                <div className="lg:col-span-4">
                  <div
                    className="rounded-lg border p-5"
                    style={{
                      backgroundColor: 'var(--careers-surface)',
                      borderColor: 'var(--careers-border)',
                    }}
                  >
                    <div className="flex items-baseline justify-between border-b pb-4" style={{ borderColor: 'var(--careers-border)' }}>
                      <span
                        className="careers-mono text-[11px] font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--careers-ink-muted)' }}
                      >
                        {tr('Posisi Terbuka', 'Open Positions')}
                      </span>
                      <span
                        className="careers-display text-4xl font-bold tabular-nums leading-none"
                        style={{ color: 'var(--careers-accent)' }}
                      >
                        {String(jobs.length).padStart(2, '0')}
                      </span>
                    </div>

                    <dl className="divide-y pt-1 text-xs" style={{ borderColor: 'var(--careers-border)' }}>
                      <div className="flex items-center justify-between py-2.5" style={{ borderColor: 'var(--careers-border)' }}>
                        <dt style={{ color: 'var(--careers-ink-muted)' }}>{tr('Departemen', 'Departments')}</dt>
                        <dd className="careers-mono font-semibold">
                          {departments.length > 0 ? departments.length : 0}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4 py-2.5" style={{ borderColor: 'var(--careers-border)' }}>
                        <dt className="shrink-0" style={{ color: 'var(--careers-ink-muted)' }}>{tr('Lokasi', 'Locations')}</dt>
                        <dd className="truncate font-medium text-right">
                          {branches.length > 0 ? branches.join(', ') : tr('Kantor Pusat', 'Head Office')}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 3. Main Interactive Split-Pane Role Workbench */}
      <main id="openings" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:py-12">
        {/* Submission Confirmation Banner */}
        {submittedJobTitle && (
          <div
            role="status"
            className="mb-8 flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
            style={{
              backgroundColor: 'var(--careers-surface)',
              borderColor: 'var(--careers-accent)',
            }}
          >
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0"
                style={{ color: 'var(--careers-accent)' }}
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold">
                  {tr('Lamaran Anda berhasil dikirim.', 'Your application has been submitted.')}
                </p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--careers-ink-muted)' }}>
                  {tr(
                    `Terima kasih telah melamar untuk posisi "${submittedJobTitle}". Tim HR kami akan meninjau berkas Anda dan menghubungi melalui email atau WhatsApp.`,
                    `Thank you for applying for "${submittedJobTitle}". Our HR team will review your details and follow up by email or phone.`
                  )}
                </p>
              </div>
            </div>

            {submittedTrackingCode && (
              <div
                className="flex shrink-0 items-center gap-2 rounded-md border px-3 py-2"
                style={{
                  backgroundColor: 'var(--careers-surface-subtle)',
                  borderColor: 'var(--careers-border)',
                }}
              >
                <span className="text-[11px]" style={{ color: 'var(--careers-ink-muted)' }}>
                  {tr('Kode:', 'Code:')}
                </span>
                <code className="careers-mono text-xs font-bold">{submittedTrackingCode}</code>
                <button
                  type="button"
                  onClick={handleCopyTrackingCode}
                  className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded transition-colors cursor-pointer"
                  title={tr('Salin kode', 'Copy code')}
                >
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5" style={{ color: 'var(--careers-accent)' }} />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {closedMessage ? (
          <div
            className="rounded-lg border px-6 py-16 text-center"
            style={{
              backgroundColor: 'var(--careers-surface)',
              borderColor: 'var(--careers-border)',
            }}
          >
            <Briefcase className="mx-auto h-7 w-7 opacity-40" />
            <p className="mt-3 text-sm font-semibold">{closedMessage}</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Search & Filter Controls */}
            {!loading && jobs.length > 0 && (
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="relative flex-1 md:max-w-sm">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: 'var(--careers-ink-muted)' }}
                  />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={tr('Cari posisi, departemen, atau lokasi...', 'Search role, department, or location...')}
                    className="h-10 w-full rounded-md border pl-9 pr-3 text-sm outline-none transition-colors focus:ring-2"
                    style={{
                      backgroundColor: 'var(--careers-surface)',
                      borderColor: 'var(--careers-border)',
                      color: 'var(--careers-ink)',
                    }}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {departments.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDeptFilter('all')}
                        className="rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                        style={
                          deptFilter === 'all'
                            ? {
                                backgroundColor: 'var(--careers-ink)',
                                borderColor: 'var(--careers-ink)',
                                color: 'var(--careers-bg)',
                              }
                            : {
                                backgroundColor: 'var(--careers-surface)',
                                borderColor: 'var(--careers-border)',
                                color: 'var(--careers-ink-muted)',
                              }
                        }
                      >
                        {tr('Semua', 'All')} ({jobs.length})
                      </button>
                      {departments.map((d) => {
                        const count = jobs.filter((j) => j.department_name === d).length;
                        const active = deptFilter === d;
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setDeptFilter(d)}
                            className="rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                            style={
                              active
                                ? {
                                    backgroundColor: 'var(--careers-ink)',
                                    borderColor: 'var(--careers-ink)',
                                    color: 'var(--careers-bg)',
                                  }
                                : {
                                    backgroundColor: 'var(--careers-surface)',
                                    borderColor: 'var(--careers-border)',
                                    color: 'var(--careers-ink-muted)',
                                  }
                            }
                          >
                            {d} ({count})
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {workModes.length > 1 && (
                    <select
                      aria-label={tr('Filter sistem kerja', 'Filter by work mode')}
                      value={workModeFilter}
                      onChange={(e) => setWorkModeFilter(e.target.value)}
                      className="h-9 rounded-md border px-3 text-xs font-semibold outline-none"
                      style={{
                        backgroundColor: 'var(--careers-surface)',
                        borderColor: 'var(--careers-border)',
                        color: 'var(--careers-ink)',
                      }}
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
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setDeptFilter('all');
                        setWorkModeFilter('all');
                      }}
                      className="px-2 py-1.5 text-xs font-semibold underline underline-offset-4 cursor-pointer"
                      style={{ color: 'var(--careers-accent)' }}
                    >
                      {tr('Reset', 'Reset')}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Split Workbench */}
            {loading ? (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-5">
                  {[1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-28 animate-pulse rounded-lg border"
                      style={{
                        backgroundColor: 'var(--careers-surface)',
                        borderColor: 'var(--careers-border)',
                      }}
                    />
                  ))}
                </div>
                <div
                  className="hidden h-96 animate-pulse rounded-lg border lg:col-span-7 lg:block"
                  style={{
                    backgroundColor: 'var(--careers-surface)',
                    borderColor: 'var(--careers-border)',
                  }}
                />
              </div>
            ) : filteredJobs.length === 0 ? (
              <div
                className="rounded-lg border border-dashed px-6 py-16 text-center"
                style={{
                  backgroundColor: 'var(--careers-surface)',
                  borderColor: 'var(--careers-border)',
                }}
              >
                <Briefcase className="mx-auto h-6 w-6 opacity-40" />
                <p className="mt-2.5 text-sm font-semibold">
                  {jobs.length === 0
                    ? tr('Belum ada posisi terbuka saat ini', 'No open positions right now')
                    : tr('Tidak ada posisi yang sesuai filter', 'No positions match your filters')}
                </p>
                <p className="mt-1 text-xs" style={{ color: 'var(--careers-ink-muted)' }}>
                  {jobs.length === 0
                    ? tr('Silakan periksa kembali halaman ini di lain waktu.', 'Please check back later for new openings.')
                    : tr('Ubah kata kunci pencarian atau pilih departemen lain.', 'Try a different keyword or clear the active filter.')}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                {/* Left Column: Indexed Role List */}
                <div className="space-y-3 lg:col-span-5">
                  {filteredJobs.map((j, index) => {
                    const roleNum = String(index + 1).padStart(2, '0');
                    const isSelected = activeJob && String(activeJob.id) === String(j.id);
                    const descPreview = parseBullets(j.description)[0] || '';
                    return (
                      <article
                        key={j.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectRole(j)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectRole(j);
                          }
                        }}
                        className="group relative cursor-pointer rounded-lg border p-5 transition-colors focus-visible:outline-none focus-visible:ring-2"
                        style={{
                          backgroundColor: 'var(--careers-surface)',
                          borderColor: isSelected ? 'var(--careers-ink)' : 'var(--careers-border)',
                          borderLeftWidth: isSelected ? '4px' : '1px',
                          borderLeftColor: isSelected ? 'var(--careers-accent)' : 'var(--careers-border)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="careers-mono text-[11px] font-semibold"
                            style={{ color: isSelected ? 'var(--careers-accent)' : 'var(--careers-ink-muted)' }}
                          >
                            {roleNum} / {j.department_name || 'General'}
                          </span>
                          <span
                            className="rounded px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--careers-surface-subtle)',
                              color: 'var(--careers-ink-muted)',
                            }}
                          >
                            {formatEmploymentType(j.employment_type)}
                          </span>
                        </div>

                        <h2 className="careers-display mt-2 text-lg font-bold tracking-tight">
                          {j.title}
                        </h2>

                        <div
                          className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
                          style={{ color: 'var(--careers-ink-muted)' }}
                        >
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {j.branch_name || tr('Kantor Pusat', 'Head Office')}
                          </span>
                          {j.work_mode && <span>· {formatWorkMode(j.work_mode)}</span>}
                          {j.experience_level && <span>· {formatExpLevel(j.experience_level)}</span>}
                        </div>

                        {descPreview && (
                          <p
                            className="mt-3 line-clamp-2 text-xs leading-relaxed"
                            style={{ color: 'var(--careers-ink-muted)' }}
                          >
                            {descPreview}
                          </p>
                        )}

                        <div
                          className="mt-4 flex items-center justify-between border-t pt-3 text-[11px]"
                          style={{ borderColor: 'var(--careers-border)' }}
                        >
                          {j.closing_date ? (
                            <span className="careers-mono inline-flex items-center gap-1 font-medium" style={{ color: 'var(--careers-ink-muted)' }}>
                              <Clock className="h-3 w-3" />
                              {tr('Tutup', 'Closes')} {j.closing_date}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--careers-ink-muted)' }}>
                              {Number(j.headcount) > 1
                                ? `${j.headcount} ${tr('posisi', 'openings')}`
                                : tr('Terbuka', 'Open now')}
                            </span>
                          )}
                          <span
                            className="font-semibold lg:hidden"
                            style={{ color: 'var(--careers-accent)' }}
                          >
                            {tr('Lihat & Lamar', 'View & apply')}
                          </span>
                          <span
                            className="hidden font-semibold lg:inline"
                            style={{ color: isSelected ? 'var(--careers-accent)' : 'var(--careers-ink-muted)' }}
                          >
                            {isSelected ? tr('Sedang dibuka', 'Selected') : tr('Baca detail', 'Read details')}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Right Column: Live Role Dossier (Desktop) */}
                {activeJob && (
                  <div
                    className="hidden rounded-lg border lg:sticky lg:top-24 lg:col-span-7 lg:block"
                    style={{
                      backgroundColor: 'var(--careers-surface)',
                      borderColor: 'var(--careers-border)',
                    }}
                  >
                    {/* Dossier Header */}
                    <div className="border-b p-6 sm:p-8" style={{ borderColor: 'var(--careers-border)' }}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className="careers-mono text-xs font-semibold uppercase tracking-wider"
                          style={{ color: 'var(--careers-accent)' }}
                        >
                          {activeJob.department_name || 'General'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyRoleLink(activeJob)}
                          className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
                          style={{
                            backgroundColor: 'var(--careers-bg)',
                            borderColor: 'var(--careers-border)',
                            color: 'var(--careers-ink-muted)',
                          }}
                        >
                          {copiedRoleId === String(activeJob.id) ? (
                            <>
                              <Check className="h-3.5 w-3.5" style={{ color: 'var(--careers-accent)' }} />
                              <span>{tr('Tautan tersalin', 'Link copied')}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>{tr('Salin tautan', 'Copy link')}</span>
                            </>
                          )}
                        </button>
                      </div>

                      <h2 className="careers-display mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                        {activeJob.title}
                      </h2>

                      <div
                        className="mt-4 grid grid-cols-2 gap-3 rounded-md border p-3.5 text-xs sm:grid-cols-4"
                        style={{
                          backgroundColor: 'var(--careers-bg)',
                          borderColor: 'var(--careers-border)',
                        }}
                      >
                        <div>
                          <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--careers-ink-muted)' }}>
                            {tr('Lokasi', 'Location')}
                          </div>
                          <div className="mt-0.5 font-semibold">
                            {activeJob.branch_name || tr('Kantor Pusat', 'Head Office')}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--careers-ink-muted)' }}>
                            {tr('Tipe', 'Type')}
                          </div>
                          <div className="mt-0.5 font-semibold">
                            {formatEmploymentType(activeJob.employment_type)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--careers-ink-muted)' }}>
                            {tr('Sistem Kerja', 'Work Mode')}
                          </div>
                          <div className="mt-0.5 font-semibold">
                            {activeJob.work_mode ? formatWorkMode(activeJob.work_mode) : 'On-site'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--careers-ink-muted)' }}>
                            {tr('Level', 'Experience')}
                          </div>
                          <div className="mt-0.5 font-semibold">
                            {activeJob.experience_level ? formatExpLevel(activeJob.experience_level) : '-'}
                          </div>
                        </div>
                      </div>

                      {Boolean(activeJob.show_salary) &&
                        (activeJob.salary_min > 0 || activeJob.salary_max > 0) && (
                          <div
                            className="mt-4 inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs"
                            style={{
                              backgroundColor: 'var(--careers-surface-subtle)',
                              borderColor: 'var(--careers-border)',
                            }}
                          >
                            <span style={{ color: 'var(--careers-ink-muted)' }}>{tr('Kompensasi:', 'Compensation:')}</span>
                            <span className="careers-mono font-semibold">
                              Rp {Number(activeJob.salary_min || 0).toLocaleString('id-ID')} - Rp{' '}
                              {Number(activeJob.salary_max || 0).toLocaleString('id-ID')} / {tr('bulan', 'month')}
                            </span>
                          </div>
                        )}
                    </div>

                    {/* Dossier Body */}
                    <div className="space-y-6 p-6 sm:p-8">
                      {activeJob.description && (
                        <div className="space-y-3">
                          <h3
                            className="careers-mono text-[11px] font-semibold uppercase tracking-wider"
                            style={{ color: 'var(--careers-ink-muted)' }}
                          >
                            {tr('Tanggung Jawab', 'Responsibilities')}
                          </h3>
                          <ul className="space-y-2 text-sm leading-relaxed">
                            {parseBullets(activeJob.description).map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2.5">
                                <span
                                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-[1px]"
                                  style={{ backgroundColor: 'var(--careers-accent)' }}
                                />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {activeJob.requirements && (
                        <div className="space-y-3">
                          <h3
                            className="careers-mono text-[11px] font-semibold uppercase tracking-wider"
                            style={{ color: 'var(--careers-ink-muted)' }}
                          >
                            {tr('Kualifikasi & Persyaratan', 'Qualifications & Requirements')}
                          </h3>
                          <ul className="space-y-2 text-sm leading-relaxed">
                            {parseBullets(activeJob.requirements).map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2.5">
                                <span
                                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-[1px]"
                                  style={{ backgroundColor: 'var(--careers-ink-muted)' }}
                                />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Dossier Action Footer */}
                      <div
                        className="flex flex-wrap items-center justify-between gap-4 border-t pt-6"
                        style={{ borderColor: 'var(--careers-border)' }}
                      >
                        <div className="space-y-0.5 text-xs" style={{ color: 'var(--careers-ink-muted)' }}>
                          {activeJob.closing_date ? (
                            <div className="careers-mono inline-flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5" />
                              <span>
                                {tr('Batas akhir lamaran:', 'Deadline:')}{' '}
                                <strong style={{ color: 'var(--careers-ink)' }}>{activeJob.closing_date}</strong>
                              </span>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <Users className="h-3.5 w-3.5" />
                              <span>
                                {activeJob.headcount || 1} {tr('posisi dibutuhkan', 'position open')}
                              </span>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => openApplyModal(activeJob)}
                          className="inline-flex h-10 items-center justify-center rounded-md px-6 text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                          style={{ backgroundColor: 'var(--careers-accent)' }}
                        >
                          {tr('Lamar posisi ini', 'Apply for this role')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* 4. High-Contrast Obsidian Pipeline & Tracking Band */}
      {!closedMessage && (
        <section
          className="border-t"
          style={{
            backgroundColor: 'var(--careers-band-bg)',
            color: 'var(--careers-band-ink)',
            borderColor: 'var(--careers-band-border)',
          }}
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-16">
            <div className="flex flex-col justify-between gap-6 border-b pb-8 md:flex-row md:items-end" style={{ borderColor: 'var(--careers-band-border)' }}>
              <div>
                <div
                  className="careers-mono text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--careers-accent)' }}
                >
                  {tr('Alur Rekrutmen', 'Hiring Process')}
                </div>
                <h2 className="careers-display mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  {tr('Empat tahap jelas, dapat dipantau kapan saja.', 'Four clear stages, trackable anytime.')}
                </h2>
              </div>

              <button
                type="button"
                onClick={openTrackModal}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md border px-5 text-xs font-semibold transition-colors cursor-pointer"
                style={{
                  borderColor: 'var(--careers-band-border)',
                  backgroundColor: 'transparent',
                  color: 'var(--careers-band-ink)',
                }}
              >
                <Search className="h-3.5 w-3.5" />
                <span>{tr('Pantau status lamaran', 'Track your application')}</span>
              </button>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {pipelineStages.map((stage) => (
                <div key={stage.num} className="space-y-2">
                  <div
                    className="careers-mono text-xs font-semibold"
                    style={{ color: 'var(--careers-accent)' }}
                  >
                    {stage.num}
                  </div>
                  <h3 className="careers-display text-base font-bold">{stage.title}</h3>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--careers-band-muted)' }}>
                    {stage.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. Footer */}
      <footer
        className="border-t py-6"
        style={{
          backgroundColor: 'var(--careers-bg)',
          borderColor: 'var(--careers-border)',
          color: 'var(--careers-ink-muted)',
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs sm:flex-row sm:px-6">
          {loading ? (
            <div className="h-3 w-44 animate-pulse rounded" style={{ backgroundColor: 'var(--careers-surface-subtle)' }} />
          ) : (
            <>
              <span>
                © {new Date().getFullYear()} {legalName || companyName || 'openHR'}
              </span>
              <span>
                {tr('Didukung oleh', 'Powered by')}{' '}
                <strong style={{ color: 'var(--careers-ink)' }}>openHR</strong>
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

      {/* Application Modal (Shows full details on mobile, focused form on desktop) */}
      <Dialog open={Boolean(applyJob)} onOpenChange={(open) => !open && setApplyJob(null)}>
        <DialogContent className="max-w-3xl p-0">
          {applyJob && (
            <>
              <DialogHeader className="pr-12">
                <div className="flex flex-wrap items-center gap-2">
                  <DialogTitle className="text-lg">{applyJob.title}</DialogTitle>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleCopyRoleLink(applyJob)}
                    className="h-7 px-2 text-[11px] text-muted-foreground"
                  >
                    {copiedRoleId === String(applyJob.id) ? (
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
                    {applyJob.department_name || 'General'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{applyJob.branch_name || tr('Kantor Pusat', 'Head Office')}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatEmploymentType(applyJob.employment_type)}</span>
                  {applyJob.work_mode && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatWorkMode(applyJob.work_mode)}</span>
                    </>
                  )}
                </DialogDescription>
              </DialogHeader>

              <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto overscroll-contain lg:grid-cols-12">
                {/* Mobile-only Role Details Summary */}
                <div className="space-y-5 border-b border-border bg-muted/25 p-6 lg:hidden">
                  {applyJob.description && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {tr('Tanggung jawab', 'Responsibilities')}
                      </h3>
                      <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-foreground/90">
                        {parseBullets(applyJob.description).map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {applyJob.requirements && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {tr('Kualifikasi', 'Requirements')}
                      </h3>
                      <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-foreground/90">
                        {parseBullets(applyJob.requirements).map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Application Form */}
                <div className="p-6 lg:col-span-12">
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
                      <Button type="button" variant="outline" onClick={() => setApplyJob(null)}>
                        {tr('Batal', 'Cancel')}
                      </Button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-md px-5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                        style={{ backgroundColor: '#d94e1f' }}
                      >
                        {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>
                          {submitting ? tr('Mengirim...', 'Submitting...') : tr('Kirim Lamaran', 'Submit application')}
                        </span>
                      </button>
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
