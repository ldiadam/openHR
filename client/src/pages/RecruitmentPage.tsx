import React, { useEffect, useRef, useState } from 'react';
import {
  UserPlus,
  Plus,
  CheckCircle2,
  Pencil,
  Trash2,
  LayoutGrid,
  Table2,
  Upload,
  FileText,
  ClipboardCheck,
  Search,
  Star,
  ExternalLink,
  Copy,
  RotateCcw,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { API_BASE, apiFetch, getToken } from '../api';
import { toast } from 'sonner';
import { confirmAction } from '@/components/ui/confirm-dialog';
import { AtsCvReviewDialog, atsScoreBadgeClass } from '../components/AtsCvReviewDialog';
import { useLanguage } from '../context/LanguageContext';
import { useCompany } from '../context/CompanyContext';
import { buildOfferLetterPdf } from '../utils/offerLetterPdf';
import { PageSkeleton } from '../components/Skeleton';
import { Button } from '@/components/ui/button';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const STAGES = ['applied', 'screening', 'interview', 'offer', 'hired', 'rejected'] as const;

const stageBadgeVariant = (stage: string): BadgeProps['variant'] => {
  switch (stage) {
    case 'screening':
      return 'info';
    case 'interview':
      return 'warning';
    case 'offer':
      return 'default';
    case 'hired':
      return 'success';
    case 'rejected':
      return 'destructive';
    default:
      return 'secondary';
  }
};

export const RecruitmentPage: React.FC = () => {
  const { tr } = useLanguage();
  const { company } = useCompany();
  const [tab, setTab] = useState<'pipeline' | 'calendar' | 'onboarding'>('pipeline');
  const [calendarMonth, setCalendarMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [viewMode, setViewMode] = useState<'board' | 'table'>('board');
  const [jobs, setJobs] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [hires, setHires] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [jobFilter, setJobFilter] = useState('all');
  const [atsMinScore, setAtsMinScore] = useState<'all' | '60' | '80'>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'ats_desc'>('updated');
  const [atsReviewCand, setAtsReviewCand] = useState<any | null>(null);
  const [rescoringJobId, setRescoringJobId] = useState<string | null>(null);
  const [draggedCandId, setDraggedCandId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const draggedCandRef = useRef<string | null>(null);

  // Job Create/Edit modal
  const [showJob, setShowJob] = useState(false);
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [jobTitle, setJobTitle] = useState('');
  const [jobDept, setJobDept] = useState('');
  const [jobBranch, setJobBranch] = useState('');
  const [jobType, setJobType] = useState('PKWTT');
  const [jobHeadcount, setJobHeadcount] = useState('1');
  const [jobWorkMode, setJobWorkMode] = useState('onsite');
  const [jobExpLevel, setJobExpLevel] = useState('mid');
  const [jobSalaryMin, setJobSalaryMin] = useState('');
  const [jobSalaryMax, setJobSalaryMax] = useState('');
  const [jobShowSalary, setJobShowSalary] = useState(false);
  const [jobClosingDate, setJobClosingDate] = useState('');
  const [jobStatus, setJobStatus] = useState('open');
  const [jobDesc, setJobDesc] = useState('');
  const [jobRequirements, setJobRequirements] = useState('');
  const [jobRequiredSkills, setJobRequiredSkills] = useState('');
  const [jobPreferredSkills, setJobPreferredSkills] = useState('');
  const [jobMinExpYears, setJobMinExpYears] = useState('0');
  const [suggestingSkills, setSuggestingSkills] = useState(false);

  // Candidate Create/Edit modal
  const [showCand, setShowCand] = useState(false);
  const [editingCandId, setEditingCandId] = useState<string | null>(null);
  const [candJob, setCandJob] = useState('');
  const [candName, setCandName] = useState('');
  const [candEmail, setCandEmail] = useState('');
  const [candPhone, setCandPhone] = useState('');
  const [candSalary, setCandSalary] = useState('');
  const [candNotes, setCandNotes] = useState('');
  const [candRating, setCandRating] = useState('0');
  const [candResumeFile, setCandResumeFile] = useState<File | null>(null);

  // Interview Schedule modal
  const [interviewCand, setInterviewCand] = useState<any | null>(null);
  const [intDateTime, setIntDateTime] = useState('');
  const [intType, setIntType] = useState('online');
  const [intLocation, setIntLocation] = useState('');
  const [intInterviewer, setIntInterviewer] = useState('');
  const [intNotes, setIntNotes] = useState('');
  const [intSendEmail, setIntSendEmail] = useState(true);

  // Job Offer modal
  const [offerCand, setOfferCand] = useState<any | null>(null);
  const [offerAgreementNo, setOfferAgreementNo] = useState('');
  const [offerIcNumber, setOfferIcNumber] = useState('');
  const [offerAddress, setOfferAddress] = useState('');
  const [offerWorkingHours, setOfferWorkingHours] = useState('Monday to Friday: 08:30 to 17:30 hour');
  const [offerSalary, setOfferSalary] = useState('');
  const [offerStartDate, setOfferStartDate] = useState('');
  const [offerExpiresAt, setOfferExpiresAt] = useState('');
  const [offerNotes, setOfferNotes] = useState('');
  const [offerCustomFile, setOfferCustomFile] = useState<File | null>(null);
  const [offerSendEmail, setOfferSendEmail] = useState(true);

  const flash = (type: 'ok' | 'err', text: string) => {
    if (type === 'ok') {
      toast.success(text);
    } else {
      toast.error(text);
    }
  };

  const load = async () => {
    setLoading(true);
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
      if (!jobDept && res.departments?.[0]?.id) setJobDept(res.departments[0].id);
      if (!jobBranch && res.branches?.[0]?.id) setJobBranch(res.branches[0].id);
      if (!candJob && res.jobs?.[0]?.id) setCandJob(res.jobs[0].id);
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const uploadResume = async (candId: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    const token = getToken();
    const res = await fetch(`${API_BASE}/recruitment/candidates/${candId}/resume`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: fd,
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as any;
      throw new Error(err.error || 'Gagal mengunggah CV.');
    }
  };

  const viewResume = async (c: any) => {
    try {
      const token = getToken();
      const res = await fetch(`${API_BASE}/recruitment/candidates/${c.id}/resume`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(tr('CV tidak ditemukan.', 'Resume not found.'));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const parseSkillsInput = (raw: string): string[] =>
    Array.from(
      new Set(
        String(raw || '')
          .split(/[,;\n]/)
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );

  const formatSkillsJson = (raw: string | null | undefined): string => {
    if (!raw) return '';
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.join(', ') : '';
    } catch {
      return '';
    }
  };

  const parseBreakdown = (raw: string | null | undefined): any => {
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  };

  const openNewJob = () => {
    setEditingJobId(null);
    setJobTitle('');
    setJobDept(departments[0]?.id || '');
    setJobBranch(branches[0]?.id || '');
    setJobType('PKWTT');
    setJobHeadcount('1');
    setJobWorkMode('onsite');
    setJobExpLevel('mid');
    setJobSalaryMin('');
    setJobSalaryMax('');
    setJobShowSalary(false);
    setJobClosingDate('');
    setJobStatus('open');
    setJobDesc('');
    setJobRequirements('');
    setJobRequiredSkills('');
    setJobPreferredSkills('');
    setJobMinExpYears('0');
    setShowJob(true);
  };

  const openEditJob = (j: any) => {
    setEditingJobId(j.id);
    setJobTitle(j.title || '');
    setJobDept(j.department_id || '');
    setJobBranch(j.branch_id || '');
    setJobType(j.employment_type || 'PKWTT');
    setJobHeadcount(String(j.headcount || 1));
    setJobWorkMode(j.work_mode || 'onsite');
    setJobExpLevel(j.experience_level || 'mid');
    setJobSalaryMin(j.salary_min ? String(j.salary_min) : '');
    setJobSalaryMax(j.salary_max ? String(j.salary_max) : '');
    setJobShowSalary(Boolean(j.show_salary));
    setJobClosingDate(j.closing_date || '');
    setJobStatus(j.status || 'open');
    setJobDesc(j.description || '');
    setJobRequirements(j.requirements || '');
    setJobRequiredSkills(formatSkillsJson(j.required_skills_json));
    setJobPreferredSkills(formatSkillsJson(j.preferred_skills_json));
    setJobMinExpYears(String(j.min_experience_years || 0));
    setShowJob(true);
  };

  const handleSuggestSkills = async () => {
    const combined = [jobTitle, jobRequirements, jobDesc].filter(Boolean).join('\n');
    if (!combined.trim()) {
      flash('err', tr('Isi deskripsi atau kualifikasi terlebih dahulu.', 'Enter description or requirements first.'));
      return;
    }
    setSuggestingSkills(true);
    try {
      const res = await apiFetch('/recruitment/jobs/suggest-skills', {
        method: 'POST',
        body: JSON.stringify({ text: combined }),
      });
      const detected: string[] = res.skills || [];
      const detectedYears: number | null =
        typeof res.min_experience_years === 'number' && res.min_experience_years > 0
          ? res.min_experience_years
          : null;
      if (detectedYears && (!jobMinExpYears || jobMinExpYears === '0')) {
        setJobMinExpYears(String(detectedYears));
      }
      if (detected.length === 0) {
        flash('err', tr('Tidak ada skill standar yang terdeteksi otomatis. Ketik manual dipisahkan koma.', 'No standard skills auto-detected. Type them manually separated by commas.'));
      } else {
        const merged = Array.from(new Set([...parseSkillsInput(jobRequiredSkills), ...detected]));
        setJobRequiredSkills(merged.join(', '));
        flash('ok', tr(`${detected.length} keahlian terdeteksi.`, `${detected.length} skills detected.`));
      }
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setSuggestingSkills(false);
    }
  };

  const handleRescoreJob = async (jobId: string) => {
    setRescoringJobId(jobId);
    try {
      const res = await apiFetch(`/recruitment/jobs/${jobId}/rescore`, { method: 'POST' });
      flash(
        'ok',
        tr(
          `${res.rescored || 0} CV kandidat berhasil dinilai ulang.`,
          `${res.rescored || 0} candidate CVs rescored.`
        )
      );
      await load();
    } catch (err: any) {
      flash('err', err.message);
    } finally {
      setRescoringJobId(null);
    }
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        title: jobTitle.trim(),
        department_id: jobDept || null,
        branch_id: jobBranch || null,
        employment_type: jobType,
        headcount: Number(jobHeadcount || 1) || 1,
        work_mode: jobWorkMode,
        experience_level: jobExpLevel,
        salary_min: Number(jobSalaryMin || 0) || 0,
        salary_max: Number(jobSalaryMax || 0) || 0,
        show_salary: jobShowSalary,
        closing_date: jobClosingDate || null,
        status: jobStatus,
        description: jobDesc.trim(),
        requirements: jobRequirements.trim(),
        required_skills: parseSkillsInput(jobRequiredSkills),
        preferred_skills: parseSkillsInput(jobPreferredSkills),
        min_experience_years: Math.max(0, Number(jobMinExpYears || 0) || 0),
      };
      if (editingJobId) {
        await apiFetch(`/recruitment/jobs/${editingJobId}`, { method: 'PUT', body: JSON.stringify(payload) });
        flash('ok', tr('Lowongan diperbarui.', 'Job opening updated.'));
      } else {
        await apiFetch('/recruitment/jobs', { method: 'POST', body: JSON.stringify(payload) });
        flash('ok', tr('Lowongan dibuat.', 'Job opening created.'));
      }
      setShowJob(false);
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const handleDeleteJob = async (j: any) => {
    const ok = await confirmAction({
      title: tr('Hapus Lowongan?', 'Delete Job Opening?'),
      description: tr(`Hapus lowongan "${j.title}" beserta kandidatnya?`, `Delete job "${j.title}" and its candidates?`),
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/recruitment/jobs/${j.id}`, { method: 'DELETE' });
      flash('ok', tr('Lowongan dihapus.', 'Job opening deleted.'));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const openNewCand = () => {
    setEditingCandId(null);
    setCandJob(jobs[0]?.id || '');
    setCandName('');
    setCandEmail('');
    setCandPhone('');
    setCandSalary('');
    setCandNotes('');
    setCandRating('0');
    setCandResumeFile(null);
    setShowCand(true);
  };

  const openEditCand = (c: any) => {
    setEditingCandId(c.id);
    setCandJob(c.job_id || '');
    setCandName(c.full_name || '');
    setCandEmail(c.email || '');
    setCandPhone(c.phone || '');
    setCandSalary(String(c.offered_salary || ''));
    setCandNotes(c.interview_notes || '');
    setCandRating(String(c.rating || 0));
    setCandResumeFile(null);
    setShowCand(true);
  };

  const handleSaveCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        job_id: candJob,
        full_name: candName.trim(),
        email: candEmail.trim(),
        phone: candPhone.trim(),
        offered_salary: Number(candSalary || 0) || 0,
        interview_notes: candNotes.trim(),
        rating: Number(candRating || 0) || 0,
      };
      let targetId = editingCandId;
      if (editingCandId) {
        await apiFetch(`/recruitment/candidates/${editingCandId}`, { method: 'PUT', body: JSON.stringify(payload) });
        flash('ok', tr('Kandidat diperbarui.', 'Candidate updated.'));
      } else {
        const created = await apiFetch('/recruitment/candidates', { method: 'POST', body: JSON.stringify(payload) });
        targetId = created.id;
        flash('ok', tr('Kandidat ditambahkan.', 'Candidate added.'));
      }
      if (candResumeFile && targetId) {
        await uploadResume(targetId, candResumeFile);
      }
      setShowCand(false);
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const handleDeleteCandidate = async (c: any) => {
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
      flash('ok', tr('Kandidat dihapus.', 'Candidate deleted.'));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const openInterviewModal = (c: any) => {
    setInterviewCand(c);
    const defaultDt = c.interview_at || `${new Date(Date.now() + 86400000).toISOString().slice(0, 10)}T10:00`;
    setIntDateTime(defaultDt);
    setIntType(c.interview_type || 'online');
    setIntLocation(c.interview_location || '');
    setIntInterviewer(c.interviewer_name || '');
    setIntNotes(c.interview_notes || '');
    setIntSendEmail(Boolean(c.email));
  };

  const handleSaveInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interviewCand) return;
    try {
      const res = await apiFetch(`/recruitment/candidates/${interviewCand.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          stage: 'interview',
          interview_at: intDateTime,
          interview_type: intType,
          interview_location: intLocation.trim(),
          interviewer_name: intInterviewer.trim(),
          interview_notes: intNotes.trim(),
          send_interview_email: intSendEmail,
        }),
      });
      setInterviewCand(null);
      flash(
        'ok',
        res.email_queued
          ? tr('Jadwal interview disimpan & email undangan dikirim.', 'Interview scheduled & invitation email sent.')
          : tr('Jadwal interview disimpan.', 'Interview schedule saved.')
      );
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const openOfferModal = (c: any) => {
    setOfferCand(c);
    const ym = new Date().toISOString().slice(2, 7).replace('-', '');
    setOfferAgreementNo(c.offer_agreement_no || `OFF-${ym}-${String(Math.floor(Math.random() * 90) + 10)}`);
    setOfferIcNumber('');
    setOfferAddress('');
    setOfferWorkingHours('Monday to Friday: 08:30 to 17:30 hour');
    setOfferSalary(c.offered_salary ? String(c.offered_salary) : '');
    setOfferStartDate(c.offer_start_date || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
    setOfferExpiresAt(c.offer_expires_at || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
    setOfferNotes(c.offer_notes || '');
    setOfferCustomFile(null);
    setOfferSendEmail(Boolean(c.email));
  };

  const generateOfferPdfBlob = (c: any) => {
    const jobObj = jobs.find((j) => j.id === c.job_id);
    const scope = String(jobObj?.description || '')
      .split(/\r?\n/)
      .map((s) => s.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '').trim())
      .filter(Boolean);
    return buildOfferLetterPdf({
      companyName: company?.name || 'Company',
      agreementNo: offerAgreementNo.trim() || 'OFF-001',
      offerDate: new Date().toISOString().slice(0, 10),
      candidateName: c.full_name,
      icNumber: offerIcNumber.trim(),
      address: offerAddress.trim(),
      jobTitle: c.job_title,
      startDate: offerStartDate || new Date().toISOString().slice(0, 10),
      monthlySalary: Number(offerSalary || 0) || 0,
      workingHours: offerWorkingHours.trim(),
      jobScope: scope,
      extraNotes: offerNotes.trim() || undefined,
    });
  };

  const viewOfferLetter = async (c: any) => {
    try {
      const token = getToken();
      const res = await fetch(`${API_BASE}/recruitment/candidates/${c.id}/offer-letter`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(tr('Offer Letter belum tersedia.', 'Offer Letter not found.'));
      const blob = await res.blob();
      window.open(URL.createObjectURL(blob), '_blank');
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerCand) return;
    try {
      const fd = new FormData();
      if (offerCustomFile) {
        fd.append('file', offerCustomFile);
      } else {
        const doc = generateOfferPdfBlob(offerCand);
        const pdfBlob = doc.output('blob');
        const safeName = `Offer_Letter_${String(offerCand.full_name || 'Candidate').replace(/\s+/g, '_')}.pdf`;
        fd.append('file', new File([pdfBlob], safeName, { type: 'application/pdf' }));
      }
      fd.append('agreement_no', offerAgreementNo.trim());

      const token = getToken();
      const upRes = await fetch(`${API_BASE}/recruitment/candidates/${offerCand.id}/offer-letter`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      if (!upRes.ok) {
        const errData = (await upRes.json().catch(() => ({}))) as any;
        throw new Error(errData.error || 'Gagal mengunggah Offer Letter.');
      }

      const res = await apiFetch(`/recruitment/candidates/${offerCand.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          stage: 'offer',
          offered_salary: Number(offerSalary || 0) || 0,
          offer_start_date: offerStartDate || null,
          offer_expires_at: offerExpiresAt || null,
          offer_notes: offerNotes.trim(),
          send_offer_email: offerSendEmail,
        }),
      });
      setOfferCand(null);
      flash(
        'ok',
        res.email_queued
          ? tr('Offer Letter PDF dibuat & email penawaran dikirim.', 'Offer Letter PDF generated & offer email sent.')
          : tr('Offer Letter disimpan.', 'Offer Letter saved.')
      );
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const moveStage = async (id: string, stage: string) => {
    if (stage === 'interview') {
      const cand = candidates.find((c) => c.id === id);
      if (cand) {
        openInterviewModal(cand);
        return;
      }
    }
    if (stage === 'offer') {
      const cand = candidates.find((c) => c.id === id);
      if (cand) {
        openOfferModal(cand);
        return;
      }
    }
    setCandidates((prev) => prev.map((c) => (c.id === id ? { ...c, stage } : c)));
    try {
      await apiFetch(`/recruitment/candidates/${id}`, { method: 'PUT', body: JSON.stringify({ stage }) });
      await load();
    } catch (err: any) {
      flash('err', err.message);
      await load();
    }
  };

  const startPointerDrag = (e: React.PointerEvent, cand: any) => {
    if (cand.stage === 'hired' || e.button !== 0) return;
    const targetEl = e.target as HTMLElement;
    if (targetEl.closest('button, select, input, a, textarea, [role="combobox"]')) return;

    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    let active = false;

    const onMove = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (!active && dist > 6) {
        active = true;
        window.getSelection()?.removeAllRanges();
        draggedCandRef.current = cand.id;
        setDraggedCandId(cand.id);
      }
      if (active) {
        setDragPos({ x: ev.clientX, y: ev.clientY });
        const el = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
        const col = el?.closest('[data-stage-col]')?.getAttribute('data-stage-col') || null;
        setDragOverStage(col);
      }
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (active) {
        const el = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
        const targetStage = el?.closest('[data-stage-col]')?.getAttribute('data-stage-col') || null;
        setDragPos(null);
        if (targetStage) {
          handleDropOnStage(targetStage, cand.id);
        } else {
          draggedCandRef.current = null;
          setDraggedCandId(null);
          setDragOverStage(null);
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleDropOnStage = async (targetStage: string, droppedId?: string | null) => {
    setDragOverStage(null);
    const id = droppedId || draggedCandRef.current || draggedCandId;
    draggedCandRef.current = null;
    setDraggedCandId(null);
    if (!id) return;
    const cand = candidates.find((c) => c.id === id);
    if (!cand || cand.stage === targetStage || cand.stage === 'hired') return;
    if (targetStage === 'hired') {
      await hireCandidate(cand);
      return;
    }
    await moveStage(cand.id, targetStage);
  };

  const hireCandidate = async (c: any) => {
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
      flash('ok', tr(`${c.full_name} resmi direkrut (NIK: ${res.nik}).`, `${c.full_name} hired (NIK: ${res.nik}).`));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const cancelHire = async (c: any) => {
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
      flash('ok', tr(`Rekrutmen ${c.full_name} dibatalkan.`, `Hire cancelled for ${c.full_name}.`));
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const toggleOnboardingTask = async (taskId: string) => {
    try {
      await apiFetch(`/recruitment/onboarding/${taskId}/toggle`, { method: 'POST' });
      await load();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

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
  const interviewOfferCount = candidates.filter((c) => c.stage === 'interview' || c.stage === 'offer').length;
  const hiredCount = candidates.filter((c) => c.stage === 'hired').length;

  if (loading) return <PageSkeleton cards={4} rows={6} />;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {tr('Rekrutmen & Onboarding', 'Recruitment & Onboarding')}
          </h1>
          <p className="text-xs text-muted-foreground">
            {tr(
              'Lowongan kerja, papan Kanban kandidat, unggah CV, dan tracker onboarding karyawan baru.',
              'Job openings, Kanban candidate pipeline, CV storage, and new-hire onboarding tracker.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <a href="/careers" target="_blank" rel="noreferrer">
              <ExternalLink size={14} />
              <span>{tr('Halaman Karir', 'Careers Page')}</span>
            </a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a
              href={`${API_BASE}/public/careers/feed.xml`}
              target="_blank"
              rel="noreferrer"
              title={tr('Feed XML standar Job Portal', 'Standard Job Portal XML Feed')}
            >
              <ExternalLink size={14} />
              <span>XML Feed</span>
            </a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a
              href={`${API_BASE}/public/careers/feed.json`}
              target="_blank"
              rel="noreferrer"
              title={tr('Feed JSON Lowongan Kerja Publik', 'Public JSON Job Feed')}
            >
              <ExternalLink size={14} />
              <span>JSON Feed</span>
            </a>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => {
              navigator.clipboard?.writeText(`${window.location.origin}/careers`);
              flash('ok', tr('Tautan halaman karir disalin.', 'Careers page link copied.'));
            }}
            title={tr('Salin Tautan Karir', 'Copy Careers Link')}
          >
            <Copy size={14} />
          </Button>
          {jobs.length > 0 && (
            <Button type="button" variant="outline" size="sm" onClick={openNewCand}>
              <UserPlus size={14} />
              <span>{tr('Tambah Kandidat', 'Add Candidate')}</span>
            </Button>
          )}
          <Button type="button" size="sm" onClick={openNewJob}>
            <Plus size={14} />
            <span>{tr('Lowongan Baru', 'New Job')}</span>
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-[11px] font-medium text-muted-foreground">{tr('Lowongan Aktif', 'Open Positions')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-foreground">
              {openJobsCount}{' '}
              <span className="text-xs font-medium text-muted-foreground">/ {jobs.length}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[11px] font-medium text-muted-foreground">{tr('Total Kandidat', 'Total Candidates')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-foreground">{candidates.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[11px] font-medium text-muted-foreground">{tr('Interview / Offer', 'Interview / Offer')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">{interviewOfferCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-[11px] font-medium text-muted-foreground">{tr('Direkrut / Onboarding', 'Hired / Onboarding')}</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {hiredCount}{' '}
              <span className="text-xs font-medium text-muted-foreground">({hires.length} tracked)</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs & Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="pipeline">
              {tr('Lowongan & Pipeline', 'Jobs & Pipeline')} ({candidates.length})
            </TabsTrigger>
            <TabsTrigger value="calendar" className="gap-1.5">
              <CalendarIcon size={13} /> {tr('Kalender Interview', 'Interview Calendar')} ({candidates.filter((c) => c.interview_at).length})
            </TabsTrigger>
            <TabsTrigger value="onboarding" className="gap-1.5">
              <ClipboardCheck size={13} /> {tr('Tracker Onboarding', 'Onboarding Tracker')} ({hires.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {tab === 'pipeline' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-52">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr('Cari kandidat...', 'Search candidate...')}
                className="pl-9 h-9 text-xs"
              />
            </div>

            <Select value={jobFilter} onValueChange={setJobFilter}>
              <SelectTrigger className="w-[170px] h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tr('Semua Lowongan', 'All Jobs')}</SelectItem>
                {jobs.map((j) => (
                  <SelectItem key={j.id} value={j.id}>
                    {j.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={atsMinScore} onValueChange={(v) => setAtsMinScore(v as any)}>
              <SelectTrigger className="w-[130px] h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tr('Semua ATS', 'All ATS')}</SelectItem>
                <SelectItem value="60">ATS ≥ 60%</SelectItem>
                <SelectItem value="80">ATS ≥ 80%</SelectItem>
              </SelectContent>
            </Select>

            <Select value={sortBy} onValueChange={(v) => setSortBy(v as any)}>
              <SelectTrigger className="w-[140px] h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="updated">{tr('Urut: Terbaru', 'Sort: Latest')}</SelectItem>
                <SelectItem value="ats_desc">{tr('Urut: Skor ATS', 'Sort: ATS Score')}</SelectItem>
              </SelectContent>
            </Select>

            <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as 'board' | 'table')}>
              <TabsList className="h-9">
                <TabsTrigger value="board" className="gap-1 px-2.5 text-xs">
                  <LayoutGrid size={12} /> Board
                </TabsTrigger>
                <TabsTrigger value="table" className="gap-1 px-2.5 text-xs">
                  <Table2 size={12} /> Table
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        )}
      </div>

      {tab === 'pipeline' ? (
        <>
          {/* Active Jobs */}
          {jobs.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {jobs.map((j) => (
                <Card key={j.id}>
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="secondary" className="text-[10px]">
                          {j.employment_type}
                        </Badge>
                        <Badge variant={j.status === 'open' ? 'success' : 'outline'} className="text-[10px] uppercase">
                          {j.status}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          disabled={rescoringJobId === j.id}
                          onClick={() => handleRescoreJob(j.id)}
                          title={tr('Nilai Ulang ATS Semua CV', 'Re-score All CVs')}
                        >
                          <RefreshCw size={13} className={rescoringJobId === j.id ? 'animate-spin' : ''} />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => openEditJob(j)}
                          title={tr('Ubah', 'Edit')}
                        >
                          <Pencil size={13} />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => handleDeleteJob(j)}
                          title={tr('Hapus', 'Delete')}
                        >
                          <Trash2 size={13} />
                        </Button>
                      </div>
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">{j.title}</h3>
                      <p className="text-xs text-muted-foreground">
                        {j.department_name || 'General'} · {j.headcount || 1} {tr('posisi', 'open')} · {j.candidate_count} {tr('kandidat', 'candidates')}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {viewMode === 'board' ? (
            <div className={`grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-6 ${draggedCandId ? 'select-none' : ''}`}>
              {STAGES.map((stage) => {
                const items = filteredCandidates.filter((c) => c.stage === stage);
                const isDropTarget = dragOverStage === stage && draggedCandId;
                return (
                  <div
                    key={stage}
                    data-stage-col={stage}
                    className={`rounded-xl border p-2.5 space-y-2.5 transition-colors ${
                      isDropTarget
                        ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                        : 'border-border bg-muted/30'
                    }`}
                  >
                    <div className="flex items-center justify-between px-1">
                      <Badge variant={stageBadgeVariant(stage)} className="text-[10px] uppercase">
                        {stage}
                      </Badge>
                      <span className="font-mono text-[11px] font-semibold text-muted-foreground">{items.length}</span>
                    </div>

                    <div className="space-y-2 min-h-[72px]">
                      {items.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-border p-3 text-center text-[11px] text-muted-foreground">
                          {isDropTarget ? tr('Lepas di sini', 'Drop here') : '-'}
                        </div>
                      ) : (
                        items.map((c) => (
                          <Card
                            key={c.id}
                            onPointerDown={(e) => startPointerDrag(e, c)}
                            className={`select-none transition-colors ${
                              c.stage !== 'hired' ? 'cursor-grab active:cursor-grabbing hover:border-foreground/30' : ''
                            } ${draggedCandId === c.id ? 'opacity-40 ring-2 ring-primary/30' : ''}`}
                          >
                            <CardContent className="p-3 space-y-2 text-xs">
                              <div className="flex items-start justify-between gap-1">
                                <div className="font-semibold text-foreground leading-tight">{c.full_name}</div>
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6"
                                    onClick={() => openEditCand(c)}
                                  >
                                    <Pencil size={11} />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-destructive hover:text-destructive"
                                    onClick={() => handleDeleteCandidate(c)}
                                  >
                                    <Trash2 size={11} />
                                  </Button>
                                </div>
                              </div>

                              <div className="text-[11px] text-muted-foreground truncate">{c.job_title}</div>

                              {(c.resume_name || c.ats_score !== null) && (
                                <div className="flex flex-wrap items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setAtsReviewCand(c)}
                                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold font-mono transition-opacity hover:opacity-80 ${atsScoreBadgeClass(
                                      c.ats_score,
                                      c.ats_status
                                    )}`}
                                    title={tr('Buka analisis ATS CV', 'Open ATS CV analysis')}
                                  >
                                    <Sparkles size={9} />
                                    {c.ats_status === 'unreadable'
                                      ? tr('Scan/Unreadable', 'Unreadable')
                                      : typeof c.ats_score === 'number'
                                        ? `ATS ${c.ats_score}%`
                                        : tr('Analisis CV', 'Analyze CV')}
                                  </button>
                                  {(parseBreakdown(c.ats_breakdown_json)?.matched_required || [])
                                    .slice(0, 2)
                                    .map((sk: string) => (
                                      <span
                                        key={sk}
                                        className="rounded bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground truncate max-w-[88px]"
                                      >
                                        {sk}
                                      </span>
                                    ))}
                                </div>
                              )}

                              {c.interview_at && (
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => openInterviewModal(c)}
                                  className="h-6 px-2 text-[10px] w-full justify-start"
                                >
                                  <Clock size={10} />
                                  <span className="truncate font-mono">{String(c.interview_at).replace('T', ' ')}</span>
                                </Button>
                              )}

                              {Number(c.offered_salary || 0) > 0 && (c.stage === 'offer' || c.stage === 'hired') && (
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => openOfferModal(c)}
                                  className="h-6 px-2 text-[10px] w-full justify-start font-mono"
                                >
                                  Offer: Rp {Number(c.offered_salary).toLocaleString('id-ID')}
                                </Button>
                              )}

                              <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                                <span className="inline-flex items-center gap-0.5">
                                  <Star size={10} className="text-amber-500" /> {c.rating || '-'}/5
                                </span>
                                <div className="flex items-center gap-1.5">
                                  {c.resume_name && (
                                    <Button
                                      type="button"
                                      variant="link"
                                      size="sm"
                                      onClick={() => setAtsReviewCand(c)}
                                      className="h-auto p-0 text-[10px]"
                                    >
                                      <FileText size={10} /> CV
                                    </Button>
                                  )}
                                  {c.offer_letter_name && (
                                    <Button
                                      type="button"
                                      variant="link"
                                      size="sm"
                                      onClick={() => viewOfferLetter(c)}
                                      className="h-auto p-0 text-[10px]"
                                    >
                                      <FileText size={10} /> Offer
                                    </Button>
                                  )}
                                </div>
                              </div>

                              <div className="pt-1 flex items-center gap-1.5">
                                <Select
                                  disabled={c.stage === 'hired'}
                                  value={c.stage}
                                  onValueChange={(v) => moveStage(c.id, v)}
                                >
                                  <SelectTrigger className="h-7 px-2 text-[10px] uppercase font-semibold">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {STAGES.map((s) => (
                                      <SelectItem key={s} value={s} className="text-xs uppercase">
                                        {s}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>

                                {c.stage !== 'hired' && c.stage !== 'rejected' ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => hireCandidate(c)}
                                    className="h-7 px-2.5 text-[10px] shrink-0"
                                  >
                                    Hire
                                  </Button>
                                ) : c.stage === 'hired' ? (
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => cancelHire(c)}
                                    className="h-7 px-2 text-[10px] shrink-0"
                                    title={tr('Batalkan Rekrut', 'Cancel Hire')}
                                  >
                                    <RotateCcw size={10} />
                                  </Button>
                                ) : null}
                              </div>
                            </CardContent>
                          </Card>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Candidate Pipeline Table */
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-4">{tr('Kandidat', 'Candidate')}</TableHead>
                      <TableHead className="px-4">{tr('Posisi', 'Position')}</TableHead>
                      <TableHead className="px-4">{tr('Kontak', 'Contact')}</TableHead>
                      <TableHead className="px-4">ATS Score</TableHead>
                      <TableHead className="px-4">CV</TableHead>
                      <TableHead className="px-4">{tr('Tahap', 'Stage')}</TableHead>
                      <TableHead className="px-4 text-right">{tr('Aksi', 'Action')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCandidates.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="p-8 text-center text-muted-foreground">
                          {tr('Belum ada kandidat.', 'No candidates yet.')}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredCandidates.map((c) => {
                        const bd = parseBreakdown(c.ats_breakdown_json);
                        return (
                        <TableRow key={c.id}>
                          <TableCell className="px-4">
                            <div className="font-semibold text-foreground">{c.full_name}</div>
                            {c.interview_notes && (
                              <div className="line-clamp-1 text-[11px] text-muted-foreground">{c.interview_notes}</div>
                            )}
                          </TableCell>
                          <TableCell className="px-4 text-foreground/85">{c.job_title}</TableCell>
                          <TableCell className="px-4 text-muted-foreground">
                            {[c.email, c.phone].filter(Boolean).join(' · ') || '-'}
                          </TableCell>
                          <TableCell className="px-4">
                            {c.resume_name || typeof c.ats_score === 'number' ? (
                              <button
                                type="button"
                                onClick={() => setAtsReviewCand(c)}
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold font-mono hover:opacity-80 ${atsScoreBadgeClass(
                                  c.ats_score,
                                  c.ats_status
                                )}`}
                              >
                                <Sparkles size={11} />
                                {c.ats_status === 'unreadable'
                                  ? tr('Unreadable', 'Unreadable')
                                  : typeof c.ats_score === 'number'
                                    ? `${c.ats_score}%`
                                    : tr('Analisis', 'Analyze')}
                              </button>
                            ) : (
                              <span className="text-muted-foreground text-xs">-</span>
                            )}
                            {bd?.matched_required?.length > 0 && (
                              <div className="mt-0.5 text-[10px] text-muted-foreground">
                                {bd.matched_required.length}/{bd.matched_required.length + (bd.missing_required?.length || 0)} skills
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="px-4">
                            {c.resume_name ? (
                              <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => setAtsReviewCand(c)}>
                                <FileText size={11} />
                                <span className="max-w-[140px] truncate">{c.resume_name}</span>
                              </Button>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell className="px-4">
                            <Select
                              disabled={c.stage === 'hired'}
                              value={c.stage}
                              onValueChange={(v) => moveStage(c.id, v)}
                            >
                              <SelectTrigger className="w-[130px] h-8 text-xs uppercase font-semibold">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {STAGES.map((s) => (
                                  <SelectItem key={s} value={s} className="text-xs uppercase">
                                    {s}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell className="px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                className="h-7 w-7"
                                onClick={() => openEditCand(c)}
                                title={tr('Ubah', 'Edit')}
                              >
                                <Pencil size={12} />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                className="h-7 w-7 text-destructive hover:text-destructive"
                                onClick={() => handleDeleteCandidate(c)}
                                title={tr('Hapus', 'Delete')}
                              >
                                <Trash2 size={12} />
                              </Button>
                              {c.stage !== 'hired' && c.stage !== 'rejected' ? (
                                <Button type="button" size="sm" className="h-7 px-2.5 text-[11px]" onClick={() => hireCandidate(c)}>
                                  <CheckCircle2 size={12} />
                                  <span>{tr('Rekrut', 'Hire')}</span>
                                </Button>
                              ) : c.stage === 'hired' ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  className="h-7 px-2.5 text-[11px]"
                                  onClick={() => cancelHire(c)}
                                >
                                  <RotateCcw size={11} />
                                  <span>{tr('Batalkan Rekrut', 'Cancel Hire')}</span>
                                </Button>
                              ) : null}
                            </div>
                          </TableCell>
                        </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      ) : tab === 'calendar' ? (
        /* Interview Calendar Tab */
        (() => {
          const [yStr, mStr] = calendarMonth.split('-');
          const year = Number(yStr);
          const monthIdx = Number(mStr) - 1;
          const firstDay = new Date(year, monthIdx, 1).getDay();
          const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
          const scheduled = candidates
            .filter((c) => c.interview_at)
            .sort((a, b) => String(a.interview_at).localeCompare(String(b.interview_at)));

          const shiftMonth = (delta: number) => {
            const d = new Date(year, monthIdx + delta, 1);
            setCalendarMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
          };

          const monthLabel = new Date(year, monthIdx, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
          const cells: (number | null)[] = [
            ...Array.from({ length: firstDay }, () => null),
            ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
          ];

          return (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <Card className="lg:col-span-8">
                <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                  <CardTitle className="text-sm font-semibold">{monthLabel}</CardTitle>
                  <div className="flex items-center gap-1">
                    <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => shiftMonth(-1)}>
                      <ChevronLeft size={14} />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8"
                      onClick={() => setCalendarMonth(new Date().toISOString().slice(0, 7))}
                    >
                      {tr('Hari Ini', 'Today')}
                    </Button>
                    <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={() => shiftMonth(1)}>
                      <ChevronRight size={14} />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase text-muted-foreground">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                      <div key={d} className="py-1">
                        {d}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {cells.map((day, idx) => {
                      if (!day) return <div key={`empty-${idx}`} className="min-h-[76px] rounded-lg bg-muted/30" />;
                      const dateStr = `${calendarMonth}-${String(day).padStart(2, '0')}`;
                      const dayItems = scheduled.filter((c) => String(c.interview_at).startsWith(dateStr));
                      const isToday = dateStr === new Date().toISOString().slice(0, 10);
                      return (
                        <div
                          key={dateStr}
                          className={`min-h-[76px] rounded-lg border p-1.5 text-left ${
                            isToday ? 'border-primary bg-primary/5' : 'border-border bg-card'
                          }`}
                        >
                          <div className={`text-[11px] font-semibold ${isToday ? 'text-primary' : 'text-muted-foreground'}`}>
                            {day}
                          </div>
                          <div className="mt-1 space-y-1">
                            {dayItems.map((c) => (
                              <Button
                                key={c.id}
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => openInterviewModal(c)}
                                className="h-auto w-full justify-start truncate px-1.5 py-0.5 text-[10px]"
                                title={`${String(c.interview_at).slice(11, 16)} · ${c.full_name} (${c.job_title})`}
                              >
                                <span className="truncate">
                                  {String(c.interview_at).slice(11, 16)} {c.full_name}
                                </span>
                              </Button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              <Card className="lg:col-span-4">
                <CardHeader className="pb-3">
                  <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                    {tr('Agenda Interview', 'Scheduled Interviews')} ({scheduled.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {scheduled.length === 0 ? (
                    <p className="py-8 text-center text-xs text-muted-foreground">
                      {tr('Pindahkan kandidat ke tahap "interview" untuk menjadwalkan.', 'Move any candidate to "interview" to schedule.')}
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
                      {scheduled.map((c) => (
                        <div key={c.id} className="rounded-xl border border-border bg-muted/20 p-3 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-foreground">{c.full_name}</span>
                            <Badge variant="warning" className="text-[10px] uppercase">
                              {c.interview_type || 'online'}
                            </Badge>
                          </div>
                          <div className="text-[11px] text-muted-foreground">{c.job_title}</div>
                          <div className="font-mono font-semibold text-foreground">
                            {String(c.interview_at).replace('T', ' ')}
                          </div>
                          {c.interview_location && (
                            <div className="text-[11px] text-muted-foreground truncate">{c.interview_location}</div>
                          )}
                          {c.interviewer_name && (
                            <div className="text-[11px] text-muted-foreground">Interviewer: {c.interviewer_name}</div>
                          )}
                          <div className="pt-1 flex justify-end">
                            <Button
                              type="button"
                              variant="link"
                              size="sm"
                              className="h-auto p-0 text-[11px]"
                              onClick={() => openInterviewModal(c)}
                            >
                              {tr('Ubah Jadwal', 'Reschedule')}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          );
        })()
      ) : (
        /* Onboarding Tracker Tab */
        <div className="space-y-3">
          {hires.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="p-10 text-center text-xs text-muted-foreground">
                {tr(
                  'Belum ada karyawan baru dalam tracker onboarding. Klik "Hire" pada kandidat untuk memulai onboarding.',
                  'No new hires in onboarding tracker yet. Click "Hire" on a candidate to start.'
                )}
              </CardContent>
            </Card>
          ) : (
            hires.map((h) => {
              const doneCount = h.tasks.filter((t: any) => t.is_completed).length;
              const pct = h.tasks.length > 0 ? Math.round((doneCount / h.tasks.length) * 100) : 0;
              return (
                <Card key={h.employee_id}>
                  <CardContent className="p-5 space-y-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">{h.employee_name}</span>
                          <Badge variant="secondary" className="font-mono text-[10px]">
                            {h.nik}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {h.job_title} · Join Date: {h.join_date}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <div className="h-2 w-28 overflow-hidden rounded-full bg-muted">
                          <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="font-mono font-semibold text-foreground">
                          {doneCount}/{h.tasks.length} ({pct}%)
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {h.tasks.map((t: any) => (
                        <div
                          key={t.id}
                          className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-xs transition-colors ${
                            t.is_completed
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-muted-foreground'
                              : 'border-border bg-card text-foreground'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Switch
                              id={`onb-${t.id}`}
                              checked={Boolean(t.is_completed)}
                              onCheckedChange={() => toggleOnboardingTask(t.id)}
                            />
                            <Label
                              htmlFor={`onb-${t.id}`}
                              className={`cursor-pointer truncate ${t.is_completed ? 'line-through text-muted-foreground' : ''}`}
                            >
                              {t.title}
                            </Label>
                          </div>
                          <Badge variant="outline" className="shrink-0 text-[10px]">
                            {t.owner_role}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* 1. Job Create / Edit Dialog */}
      <Dialog open={showJob} onOpenChange={setShowJob}>
        <DialogContent className="max-w-4xl max-h-[90vh] p-0">
          <DialogHeader>
            <DialogTitle>
              {editingJobId ? tr('Ubah Lowongan Kerja', 'Edit Job Opening') : tr('Buat Lowongan Kerja Baru', 'Create Job Opening')}
            </DialogTitle>
            <DialogDescription>
              {tr(
                'Lowongan berstatus Open akan tampil otomatis di halaman karir publik (/careers).',
                'Open positions are automatically published on the public careers portal (/careers).'
              )}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveJob} className="flex flex-col flex-1 overflow-hidden">
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 space-y-5">
              {/* Section 1: Role & Placement */}
              <div className="space-y-3.5 rounded-xl border border-border bg-muted/30 p-4">
                <div className="text-xs font-semibold text-foreground border-b border-border pb-2">
                  {tr('1. Posisi & Penempatan', '1. Role & Location')}
                </div>
                <div className="grid gap-1.5">
                  <Label>{tr('Judul Posisi *', 'Job Title *')}</Label>
                  <Input
                    required
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="e.g. Senior Field Engineer, HR Generalist"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="grid gap-1.5">
                    <Label>{tr('Departemen', 'Department')}</Label>
                    <Select
                      value={jobDept || '__any__'}
                      onValueChange={(v) => setJobDept(v === '__any__' ? '' : v)}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__any__">{tr('Semua Departemen', 'Any Department')}</SelectItem>
                        {departments.map((d) => (
                          <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{tr('Lokasi / Cabang', 'Office / Branch')}</Label>
                    <Select
                      value={jobBranch || '__any__'}
                      onValueChange={(v) => setJobBranch(v === '__any__' ? '' : v)}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__any__">{tr('Semua Cabang', 'Any Branch')}</SelectItem>
                        {branches.map((b) => (
                          <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{tr('Sistem Kerja', 'Work Arrangement')}</Label>
                    <Select value={jobWorkMode} onValueChange={setJobWorkMode}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="onsite">{tr('On-site (Kantor)', 'On-site')}</SelectItem>
                        <SelectItem value="hybrid">Hybrid</SelectItem>
                        <SelectItem value="remote">Remote</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Section 2: Employment & Hiring Terms */}
              <div className="space-y-3.5 rounded-xl border border-border bg-muted/30 p-4">
                <div className="text-xs font-semibold text-foreground border-b border-border pb-2">
                  {tr('2. Kontrak, Level & Kuota', '2. Employment & Hiring Terms')}
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="grid gap-1.5">
                    <Label>{tr('Tipe Kontrak', 'Employment Type')}</Label>
                    <Select value={jobType} onValueChange={setJobType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PKWTT">PKWTT (Permanent)</SelectItem>
                        <SelectItem value="PKWT">PKWT (Contract)</SelectItem>
                        <SelectItem value="probation">Probation</SelectItem>
                        <SelectItem value="intern">Internship</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{tr('Level Pengalaman', 'Experience Level')}</Label>
                    <Select value={jobExpLevel} onValueChange={setJobExpLevel}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="entry">Entry / Fresh Grad</SelectItem>
                        <SelectItem value="junior">Junior (1-2 yrs)</SelectItem>
                        <SelectItem value="mid">Mid-Level (3-5 yrs)</SelectItem>
                        <SelectItem value="senior">Senior (5+ yrs)</SelectItem>
                        <SelectItem value="lead">Lead / Manager</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{tr('Kebutuhan (Orang)', 'Headcount')}</Label>
                    <Input type="number" min={1} value={jobHeadcount} onChange={(e) => setJobHeadcount(e.target.value)} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{tr('Status Lowongan', 'Status')}</Label>
                    <Select value={jobStatus} onValueChange={setJobStatus}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Open (Published)</SelectItem>
                        <SelectItem value="paused">Paused (Hidden)</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="grid gap-1.5">
                    <Label>{tr('Gaji Minimum (IDR/bln)', 'Min Salary (IDR/mo)')}</Label>
                    <Input
                      type="number"
                      min={0}
                      step={100000}
                      value={jobSalaryMin}
                      onChange={(e) => setJobSalaryMin(e.target.value)}
                      placeholder="e.g. 7000000"
                      className="font-mono"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{tr('Gaji Maksimum (IDR/bln)', 'Max Salary (IDR/mo)')}</Label>
                    <Input
                      type="number"
                      min={0}
                      step={100000}
                      value={jobSalaryMax}
                      onChange={(e) => setJobSalaryMax(e.target.value)}
                      placeholder="e.g. 12000000"
                      className="font-mono"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{tr('Batas Lamaran', 'Closing Date')}</Label>
                    <DatePicker
                      value={jobClosingDate}
                      onChange={setJobClosingDate}
                      placeholder={tr('Pilih tanggal', 'Pick date')}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <Label htmlFor="job-show-salary" className="cursor-pointer">
                    {tr('Tampilkan kisaran gaji di halaman karir publik', 'Display salary range on Public Careers page')}
                  </Label>
                  <Switch
                    id="job-show-salary"
                    checked={jobShowSalary}
                    onCheckedChange={setJobShowSalary}
                  />
                </div>
              </div>

              {/* Section 3: Description & Requirements */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label>
                    {tr(
                      'Deskripsi Pekerjaan & Tanggung Jawab (1 poin per baris)',
                      'Job Description & Responsibilities (one bullet per line)'
                    )}
                  </Label>
                  <Textarea
                    rows={5}
                    value={jobDesc}
                    onChange={(e) => setJobDesc(e.target.value)}
                    placeholder={tr(
                      '- Mengelola operasional harian tim\n- Menyusun laporan mingguan ke manajer',
                      '- Manage daily team operations\n- Prepare weekly reports for management'
                    )}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>
                    {tr('Kualifikasi & Persyaratan (1 poin per baris)', 'Qualifications & Requirements (one bullet per line)')}
                  </Label>
                  <Textarea
                    rows={5}
                    value={jobRequirements}
                    onChange={(e) => setJobRequirements(e.target.value)}
                    placeholder={tr(
                      '- Pendidikan min. S1 jurusan terkait\n- Pengalaman minimal 2 tahun',
                      '- Bachelor degree in relevant field\n- Minimum 2 years of experience'
                    )}
                  />
                </div>
              </div>

              {/* Section 4: ATS CV Screening Criteria */}
              <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Sparkles size={13} className="text-primary" />
                      <span>{tr('Kriteria Penilaian ATS CV', 'ATS CV Screening Criteria')}</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {tr(
                        'Opsional — digunakan untuk menghitung skor kecocokan CV otomatis (pisahkan dengan koma).',
                        'Optional — used to auto-score candidate CVs (comma-separated).'
                      )}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    disabled={suggestingSkills}
                    onClick={handleSuggestSkills}
                  >
                    <Sparkles size={12} />
                    <span>
                      {suggestingSkills
                        ? tr('Mendeteksi...', 'Detecting...')
                        : tr('Deteksi dari Kualifikasi', 'Auto-detect Skills')}
                    </span>
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                  <div className="grid gap-1.5 md:col-span-5">
                    <Label>{tr('Keahlian Wajib (Required Skills)', 'Required Skills')}</Label>
                    <Input
                      value={jobRequiredSkills}
                      onChange={(e) => setJobRequiredSkills(e.target.value)}
                      placeholder="React, TypeScript, SQL, ..."
                    />
                  </div>
                  <div className="grid gap-1.5 md:col-span-5">
                    <Label>{tr('Keahlian Tambahan (Preferred Skills)', 'Preferred Skills')}</Label>
                    <Input
                      value={jobPreferredSkills}
                      onChange={(e) => setJobPreferredSkills(e.target.value)}
                      placeholder="Docker, Cloudflare, Figma, ..."
                    />
                  </div>
                  <div className="grid gap-1.5 md:col-span-2">
                    <Label>{tr('Min. Tahun', 'Min. Years')}</Label>
                    <Input
                      type="number"
                      min={0}
                      max={30}
                      value={jobMinExpYears}
                      onChange={(e) => setJobMinExpYears(e.target.value)}
                      className="font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="bg-muted/30 shrink-0">
              <Button type="button" variant="outline" onClick={() => setShowJob(false)}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit">{tr('Simpan Lowongan', 'Save Job Opening')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 2. Candidate Create / Edit Dialog */}
      <Dialog open={showCand} onOpenChange={setShowCand}>
        <DialogContent className="max-w-md p-0">
          <DialogHeader>
            <DialogTitle>
              {editingCandId ? tr('Ubah Kandidat', 'Edit Candidate') : tr('Tambah Kandidat', 'Add Candidate')}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveCandidate} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-6 space-y-3.5 overflow-y-auto">
              {!editingCandId && (
                <div className="grid gap-1.5">
                  <Label>{tr('Posisi Lowongan', 'Job Opening')}</Label>
                  <Select value={candJob} onValueChange={setCandJob}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {jobs.map((j) => (
                        <SelectItem key={j.id} value={j.id}>{j.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="grid gap-1.5">
                <Label>{tr('Nama Lengkap *', 'Full Name *')}</Label>
                <Input
                  required
                  value={candName}
                  onChange={(e) => setCandName(e.target.value)}
                  placeholder={tr('Nama Lengkap', 'Full Name')}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label>Email</Label>
                  <Input type="email" value={candEmail} onChange={(e) => setCandEmail(e.target.value)} placeholder="Email" />
                </div>
                <div className="grid gap-1.5">
                  <Label>{tr('No. HP', 'Phone')}</Label>
                  <Input value={candPhone} onChange={(e) => setCandPhone(e.target.value)} placeholder="Phone" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label>{tr('Gaji Ditawarkan', 'Offered Salary')}</Label>
                  <Input
                    type="number"
                    value={candSalary}
                    onChange={(e) => setCandSalary(e.target.value)}
                    placeholder="0"
                    className="font-mono"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>Rating</Label>
                  <Select value={candRating} onValueChange={setCandRating}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">Rating: -</SelectItem>
                      <SelectItem value="1">Rating: 1/5</SelectItem>
                      <SelectItem value="2">Rating: 2/5</SelectItem>
                      <SelectItem value="3">Rating: 3/5</SelectItem>
                      <SelectItem value="4">Rating: 4/5</SelectItem>
                      <SelectItem value="5">Rating: 5/5</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label>{tr('Catatan Wawancara', 'Interview Notes')}</Label>
                <Textarea
                  rows={3}
                  value={candNotes}
                  onChange={(e) => setCandNotes(e.target.value)}
                  placeholder={tr('Catatan wawancara...', 'Interview notes...')}
                />
              </div>

              <div className="grid gap-1.5">
                <Label>{tr('CV / Resume', 'CV / Resume')}</Label>
                <Button variant="outline" asChild className="w-full justify-start border-dashed font-normal text-muted-foreground">
                  <label className="cursor-pointer">
                    <Upload size={14} />
                    <span className="truncate">
                      {candResumeFile ? candResumeFile.name : tr('Unggah CV / Resume (PDF/DOC)', 'Upload CV / Resume (PDF/DOC)')}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,image/*"
                      className="hidden"
                      onChange={(e) => setCandResumeFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </Button>
              </div>
            </div>

            <DialogFooter className="bg-muted/30">
              <Button type="button" variant="outline" onClick={() => setShowCand(false)}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit">{tr('Simpan', 'Save')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 3. Interview Schedule Dialog */}
      <Dialog open={Boolean(interviewCand)} onOpenChange={(open) => !open && setInterviewCand(null)}>
        <DialogContent className="max-w-md p-0">
          {interviewCand && (
            <>
              <DialogHeader>
                <DialogTitle>{tr('Jadwalkan Interview', 'Schedule Interview')}</DialogTitle>
                <DialogDescription>
                  {interviewCand.full_name} · {interviewCand.job_title}
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleSaveInterview} className="flex flex-col flex-1 overflow-hidden">
                <div className="p-6 space-y-3.5 overflow-y-auto">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label>{tr('Tanggal & Jam *', 'Date & Time *')}</Label>
                      <Input
                        required
                        type="datetime-local"
                        value={intDateTime}
                        onChange={(e) => setIntDateTime(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>{tr('Format', 'Format')}</Label>
                      <Select value={intType} onValueChange={setIntType}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="online">Online / Video Call</SelectItem>
                          <SelectItem value="onsite">On-site (Office)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid gap-1.5">
                    <Label>{tr('Link Meeting / Lokasi Kantor', 'Meeting Link / Office Location')}</Label>
                    <Input
                      value={intLocation}
                      onChange={(e) => setIntLocation(e.target.value)}
                      placeholder={intType === 'online' ? 'https://meet.google.com/...' : 'Batam Office - Meeting Room 1'}
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label>{tr('Pewawancara (Interviewer)', 'Interviewer')}</Label>
                    <Input
                      value={intInterviewer}
                      onChange={(e) => setIntInterviewer(e.target.value)}
                      placeholder="e.g. Siti Rahmawati (HR) & Tech Lead"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label>{tr('Catatan', 'Notes')}</Label>
                    <Textarea
                      rows={2}
                      value={intNotes}
                      onChange={(e) => setIntNotes(e.target.value)}
                      placeholder={tr('Topik wawancara atau catatan...', 'Interview topics or notes...')}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <Label htmlFor="int-send-email" className="cursor-pointer text-xs leading-snug">
                      {interviewCand.email
                        ? tr(`Kirim undangan email ke ${interviewCand.email}`, `Send email invitation to ${interviewCand.email}`)
                        : tr('Kandidat tidak memiliki alamat email', 'Candidate has no email address')}
                    </Label>
                    <Switch
                      id="int-send-email"
                      checked={intSendEmail}
                      disabled={!interviewCand.email}
                      onCheckedChange={setIntSendEmail}
                    />
                  </div>
                </div>

                <DialogFooter className="bg-muted/30">
                  <Button type="button" variant="outline" onClick={() => setInterviewCand(null)}>
                    {tr('Batal', 'Cancel')}
                  </Button>
                  <Button type="submit">{tr('Simpan & Kirim', 'Save & Notify')}</Button>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* 4. Job Offer Dialog */}
      <Dialog open={Boolean(offerCand)} onOpenChange={(open) => !open && setOfferCand(null)}>
        <DialogContent className="max-w-lg max-h-[92vh] p-0">
          {offerCand && (
            <>
              <DialogHeader>
                <DialogTitle>{tr('Buat & Kirim Offer Letter', 'Create & Send Offer Letter')}</DialogTitle>
                <DialogDescription>
                  {offerCand.full_name} · {offerCand.job_title}
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleSaveOffer} className="flex flex-col flex-1 overflow-hidden">
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 space-y-3.5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label>{tr('No. Perjanjian *', 'Agreement No. *')}</Label>
                      <Input
                        required
                        value={offerAgreementNo}
                        onChange={(e) => setOfferAgreementNo(e.target.value)}
                        className="font-mono"
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>{tr('No. KTP / Paspor / IC', 'IC / Passport / KTP No.')}</Label>
                      <Input
                        value={offerIcNumber}
                        onChange={(e) => setOfferIcNumber(e.target.value)}
                        placeholder="e.g. E0747602"
                      />
                    </div>
                  </div>

                  <div className="grid gap-1.5">
                    <Label>{tr('Alamat Kandidat', 'Candidate Address')}</Label>
                    <Input
                      value={offerAddress}
                      onChange={(e) => setOfferAddress(e.target.value)}
                      placeholder="e.g. Batam Center, Batam"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label>{tr('Gaji Bulanan (IDR) *', 'Monthly Salary (IDR) *')}</Label>
                      <Input
                        required
                        type="number"
                        min={0}
                        step={100000}
                        value={offerSalary}
                        onChange={(e) => setOfferSalary(e.target.value)}
                        placeholder="e.g. 6000000"
                        className="font-mono"
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>{tr('Tanggal Mulai Kerja *', 'Start Date *')}</Label>
                      <DatePicker
                        required
                        value={offerStartDate}
                        onChange={setOfferStartDate}
                        placeholder={tr('Pilih tanggal mulai', 'Pick start date')}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label>{tr('Jam Kerja Resmi', 'Official Working Hours')}</Label>
                      <Input value={offerWorkingHours} onChange={(e) => setOfferWorkingHours(e.target.value)} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>{tr('Berlaku Hingga', 'Offer Valid Until')}</Label>
                      <DatePicker
                        value={offerExpiresAt}
                        onChange={setOfferExpiresAt}
                        placeholder={tr('Pilih tanggal', 'Pick date')}
                      />
                    </div>
                  </div>

                  <div className="grid gap-1.5">
                    <Label>{tr('Tunjangan / Catatan Tambahan', 'Additional Benefits / Notes')}</Label>
                    <Textarea
                      rows={2}
                      value={offerNotes}
                      onChange={(e) => setOfferNotes(e.target.value)}
                      placeholder={tr('Opsional: tunjangan khusus atau catatan...', 'Optional: special allowances or notes...')}
                    />
                  </div>

                  <div className="rounded-xl border border-border bg-muted/30 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label>{tr('Lampiran Surat Offer Letter (PDF)', 'Offer Letter PDF Attachment')}</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-[11px]"
                        onClick={() => {
                          const doc = generateOfferPdfBlob(offerCand);
                          window.open(doc.output('bloburl'), '_blank');
                        }}
                      >
                        <FileText size={11} />
                        <span>{tr('Pratinjau PDF', 'Preview PDF')}</span>
                      </Button>
                    </div>
                    <Button variant="outline" asChild className="w-full justify-start border-dashed font-normal text-muted-foreground">
                      <label className="cursor-pointer">
                        <Upload size={13} className="shrink-0" />
                        <span className="truncate">
                          {offerCustomFile
                            ? offerCustomFile.name
                            : tr(
                                'Otomatis dibuat dari template (atau klik unggah PDF sendiri)',
                                'Auto-generated from template (or click to upload custom PDF)'
                              )}
                        </span>
                        <input
                          type="file"
                          accept=".pdf"
                          className="hidden"
                          onChange={(e) => setOfferCustomFile(e.target.files?.[0] || null)}
                        />
                      </label>
                    </Button>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <Label htmlFor="offer-send-email" className="cursor-pointer text-xs leading-snug">
                      {offerCand.email
                        ? tr(`Kirim Offer Letter ke ${offerCand.email}`, `Send Offer Letter to ${offerCand.email}`)
                        : tr('Kandidat tidak memiliki alamat email', 'Candidate has no email address')}
                    </Label>
                    <Switch
                      id="offer-send-email"
                      checked={offerSendEmail}
                      disabled={!offerCand.email}
                      onCheckedChange={setOfferSendEmail}
                    />
                  </div>
                </div>

                <DialogFooter className="bg-muted/30 shrink-0">
                  <Button type="button" variant="outline" onClick={() => setOfferCand(null)}>
                    {tr('Batal', 'Cancel')}
                  </Button>
                  <Button type="submit">{tr('Simpan & Kirim', 'Save & Send Offer')}</Button>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* 5. ATS CV Review Split-Pane Dialog */}
      <AtsCvReviewDialog
        candidate={atsReviewCand}
        open={Boolean(atsReviewCand)}
        onOpenChange={(open) => {
          if (!open) setAtsReviewCand(null);
        }}
        onStageChange={moveStage}
        onRescored={load}
      />

      {/* Drag Ghost */}
      {draggedCandId && dragPos && (
        <div
          style={{ left: dragPos.x + 12, top: dragPos.y + 12 }}
          className="pointer-events-none fixed z-50 rounded-lg border border-primary bg-card px-3 py-2 text-xs font-semibold text-foreground shadow-lg"
        >
          {candidates.find((c) => c.id === draggedCandId)?.full_name}
        </div>
      )}
    </div>
  );
};
