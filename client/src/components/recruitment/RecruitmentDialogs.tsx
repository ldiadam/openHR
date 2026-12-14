import React, { useEffect, useState } from 'react';
import { Upload, FileText, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE, apiFetch, getToken } from '@/api';
import { useLanguage } from '@/context/LanguageContext';
import { useCompany } from '@/context/CompanyContext';
import {
  applyCandidateToTemplate,
  buildDefaultOfferLetter,
  extractTemplateDefaults,
  OfferLetterData,
  OfferLetterDoc,
  renderOfferLetterPdf,
  syncOfferLetterFields,
} from '@/utils/offerLetterPdf';
import { OfferLetterEditor } from './OfferLetterEditor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import {
  Candidate,
  JobOpening,
  RefOption,
  formatSkillsJson,
  parseSkillsInput,
} from './types';

/* -------------------------------------------------------------------------- */
/* 1. Job Create / Edit Dialog                                                */
/* -------------------------------------------------------------------------- */

interface JobFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingJob: JobOpening | null;
  departments: RefOption[];
  branches: RefOption[];
  onSaved: () => Promise<void>;
}

export const JobFormDialog: React.FC<JobFormDialogProps> = ({
  open,
  onOpenChange,
  editingJob,
  departments,
  branches,
  onSaved,
}) => {
  const { tr } = useLanguage();
  const [title, setTitle] = useState('');
  const [dept, setDept] = useState('');
  const [branch, setBranch] = useState('');
  const [type, setType] = useState('PKWTT');
  const [headcount, setHeadcount] = useState('1');
  const [workMode, setWorkMode] = useState('onsite');
  const [expLevel, setExpLevel] = useState('mid');
  const [salaryMin, setSalaryMin] = useState('');
  const [salaryMax, setSalaryMax] = useState('');
  const [showSalary, setShowSalary] = useState(false);
  const [closingDate, setClosingDate] = useState('');
  const [status, setStatus] = useState('open');
  const [desc, setDesc] = useState('');
  const [requirements, setRequirements] = useState('');
  const [requiredSkills, setRequiredSkills] = useState('');
  const [preferredSkills, setPreferredSkills] = useState('');
  const [minExpYears, setMinExpYears] = useState('0');
  const [suggesting, setSuggesting] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingJob) {
      setTitle(editingJob.title || '');
      setDept(editingJob.department_id || '');
      setBranch(editingJob.branch_id || '');
      setType(editingJob.employment_type || 'PKWTT');
      setHeadcount(String(editingJob.headcount || 1));
      setWorkMode(editingJob.work_mode || 'onsite');
      setExpLevel(editingJob.experience_level || 'mid');
      setSalaryMin(editingJob.salary_min ? String(editingJob.salary_min) : '');
      setSalaryMax(editingJob.salary_max ? String(editingJob.salary_max) : '');
      setShowSalary(Boolean(editingJob.show_salary));
      setClosingDate(editingJob.closing_date || '');
      setStatus(editingJob.status || 'open');
      setDesc(editingJob.description || '');
      setRequirements(editingJob.requirements || '');
      setRequiredSkills(formatSkillsJson(editingJob.required_skills_json));
      setPreferredSkills(formatSkillsJson(editingJob.preferred_skills_json));
      setMinExpYears(String(editingJob.min_experience_years || 0));
    } else {
      setTitle('');
      setDept(departments[0]?.id || '');
      setBranch(branches[0]?.id || '');
      setType('PKWTT');
      setHeadcount('1');
      setWorkMode('onsite');
      setExpLevel('mid');
      setSalaryMin('');
      setSalaryMax('');
      setShowSalary(false);
      setClosingDate('');
      setStatus('open');
      setDesc('');
      setRequirements('');
      setRequiredSkills('');
      setPreferredSkills('');
      setMinExpYears('0');
    }
  }, [open, editingJob, departments, branches]);

  const handleSuggestSkills = async () => {
    const combined = [title, requirements, desc].filter(Boolean).join('\n');
    if (!combined.trim()) {
      toast.error(tr('Isi deskripsi atau kualifikasi terlebih dahulu.', 'Enter description or requirements first.'));
      return;
    }
    setSuggesting(true);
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
      if (detectedYears && (!minExpYears || minExpYears === '0')) {
        setMinExpYears(String(detectedYears));
      }
      if (detected.length === 0) {
        toast.error(
          tr(
            'Tidak ada skill standar yang terdeteksi otomatis. Ketik manual dipisahkan koma.',
            'No standard skills auto-detected. Type them manually separated by commas.'
          )
        );
      } else {
        const merged = Array.from(new Set([...parseSkillsInput(requiredSkills), ...detected]));
        setRequiredSkills(merged.join(', '));
        toast.success(tr(`${detected.length} keahlian terdeteksi.`, `${detected.length} skills detected.`));
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSuggesting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        department_id: dept || null,
        branch_id: branch || null,
        employment_type: type,
        headcount: Number(headcount || 1) || 1,
        work_mode: workMode,
        experience_level: expLevel,
        salary_min: Number(salaryMin || 0) || 0,
        salary_max: Number(salaryMax || 0) || 0,
        show_salary: showSalary,
        closing_date: closingDate || null,
        status,
        description: desc.trim(),
        requirements: requirements.trim(),
        required_skills: parseSkillsInput(requiredSkills),
        preferred_skills: parseSkillsInput(preferredSkills),
        min_experience_years: Math.max(0, Number(minExpYears || 0) || 0),
      };
      if (editingJob) {
        await apiFetch(`/recruitment/jobs/${editingJob.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        toast.success(tr('Lowongan diperbarui.', 'Job opening updated.'));
      } else {
        await apiFetch('/recruitment/jobs', { method: 'POST', body: JSON.stringify(payload) });
        toast.success(tr('Lowongan dibuat.', 'Job opening created.'));
      }
      onOpenChange(false);
      await onSaved();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] p-0">
        <DialogHeader>
          <DialogTitle>
            {editingJob ? tr('Ubah Lowongan Kerja', 'Edit Job Opening') : tr('Buat Lowongan Kerja Baru', 'Create Job Opening')}
          </DialogTitle>
          <DialogDescription>
            {tr(
              'Lowongan berstatus Open akan tampil otomatis di halaman karir publik.',
              'Open positions are automatically published on the public careers portal.'
            )}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 space-y-6">
            {/* Role & Placement */}
            <div className="space-y-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {tr('Posisi & Penempatan', 'Role & Location')}
              </div>
              <div className="grid gap-1.5">
                <Label>{tr('Judul Posisi *', 'Job Title *')}</Label>
                <Input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Senior Field Engineer, HR Generalist"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="grid gap-1.5">
                  <Label>{tr('Departemen', 'Department')}</Label>
                  <Select value={dept || '__any__'} onValueChange={(v) => setDept(v === '__any__' ? '' : v)}>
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
                  <Select value={branch || '__any__'} onValueChange={(v) => setBranch(v === '__any__' ? '' : v)}>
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
                  <Select value={workMode} onValueChange={setWorkMode}>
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

            {/* Employment & Terms */}
            <div className="space-y-3.5 border-t border-border pt-5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {tr('Kontrak, Kompensasi & Kuota', 'Terms & Compensation')}
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="grid gap-1.5">
                  <Label>{tr('Tipe Kontrak', 'Employment Type')}</Label>
                  <Select value={type} onValueChange={setType}>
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
                  <Label>{tr('Level', 'Experience')}</Label>
                  <Select value={expLevel} onValueChange={setExpLevel}>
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
                  <Label>{tr('Kebutuhan', 'Headcount')}</Label>
                  <Input type="number" min={1} value={headcount} onChange={(e) => setHeadcount(e.target.value)} />
                </div>
                <div className="grid gap-1.5">
                  <Label>{tr('Status', 'Status')}</Label>
                  <Select value={status} onValueChange={setStatus}>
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
                    value={salaryMin}
                    onChange={(e) => setSalaryMin(e.target.value)}
                    placeholder="7000000"
                    className="font-mono"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>{tr('Gaji Maksimum (IDR/bln)', 'Max Salary (IDR/mo)')}</Label>
                  <Input
                    type="number"
                    min={0}
                    step={100000}
                    value={salaryMax}
                    onChange={(e) => setSalaryMax(e.target.value)}
                    placeholder="12000000"
                    className="font-mono"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>{tr('Batas Lamaran', 'Closing Date')}</Label>
                  <DatePicker
                    value={closingDate}
                    onChange={setClosingDate}
                    placeholder={tr('Pilih tanggal', 'Pick date')}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <Label htmlFor="job-show-salary" className="cursor-pointer text-xs font-normal text-muted-foreground">
                  {tr('Tampilkan kisaran gaji di halaman karir publik', 'Display salary range on Public Careers page')}
                </Label>
                <Switch id="job-show-salary" checked={showSalary} onCheckedChange={setShowSalary} />
              </div>
            </div>

            {/* Description & Requirements */}
            <div className="space-y-3.5 border-t border-border pt-5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {tr('Deskripsi & Kualifikasi', 'Description & Qualifications')}
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label>{tr('Tanggung Jawab (1 poin per baris)', 'Responsibilities (one per line)')}</Label>
                  <Textarea
                    rows={5}
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    placeholder={tr(
                      '- Mengelola operasional harian tim\n- Menyusun laporan mingguan ke manajer',
                      '- Manage daily team operations\n- Prepare weekly reports for management'
                    )}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>{tr('Persyaratan (1 poin per baris)', 'Requirements (one per line)')}</Label>
                  <Textarea
                    rows={5}
                    value={requirements}
                    onChange={(e) => setRequirements(e.target.value)}
                    placeholder={tr(
                      '- Pendidikan min. S1 jurusan terkait\n- Pengalaman minimal 2 tahun',
                      '- Bachelor degree in relevant field\n- Minimum 2 years of experience'
                    )}
                  />
                </div>
              </div>
            </div>

            {/* ATS CV Screening Criteria */}
            <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Sparkles size={13} className="text-primary" />
                    <span>{tr('Kriteria Penilaian ATS CV', 'ATS CV Screening Criteria')}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {tr(
                      'Opsional. Digunakan untuk menghitung skor kecocokan CV otomatis (pisahkan dengan koma).',
                      'Optional. Used to auto-score candidate CVs (comma-separated).'
                    )}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  disabled={suggesting}
                  onClick={handleSuggestSkills}
                >
                  <Sparkles size={12} />
                  <span>
                    {suggesting ? tr('Mendeteksi...', 'Detecting...') : tr('Deteksi Otomatis', 'Auto-detect Skills')}
                  </span>
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                <div className="grid gap-1.5 md:col-span-5">
                  <Label>{tr('Keahlian Wajib', 'Required Skills')}</Label>
                  <Input
                    value={requiredSkills}
                    onChange={(e) => setRequiredSkills(e.target.value)}
                    placeholder="React, TypeScript, SQL..."
                  />
                </div>
                <div className="grid gap-1.5 md:col-span-5">
                  <Label>{tr('Keahlian Tambahan', 'Preferred Skills')}</Label>
                  <Input
                    value={preferredSkills}
                    onChange={(e) => setPreferredSkills(e.target.value)}
                    placeholder="Docker, Figma..."
                  />
                </div>
                <div className="grid gap-1.5 md:col-span-2">
                  <Label>{tr('Min. Thn', 'Min. Yrs')}</Label>
                  <Input
                    type="number"
                    min={0}
                    max={30}
                    value={minExpYears}
                    onChange={(e) => setMinExpYears(e.target.value)}
                    className="font-mono"
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="bg-muted/30 shrink-0">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tr('Batal', 'Cancel')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan Lowongan', 'Save Job Opening')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Candidate Create / Edit Dialog                                          */
/* -------------------------------------------------------------------------- */

interface CandidateFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingCandidate: Candidate | null;
  jobs: JobOpening[];
  defaultJobId?: string;
  onSaved: () => Promise<void>;
}

export const CandidateFormDialog: React.FC<CandidateFormDialogProps> = ({
  open,
  onOpenChange,
  editingCandidate,
  jobs,
  defaultJobId,
  onSaved,
}) => {
  const { tr } = useLanguage();
  const [jobId, setJobId] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [salary, setSalary] = useState('');
  const [notes, setNotes] = useState('');
  const [rating, setRating] = useState('0');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingCandidate) {
      setJobId(editingCandidate.job_id || '');
      setFullName(editingCandidate.full_name || '');
      setEmail(editingCandidate.email || '');
      setPhone(editingCandidate.phone || '');
      setSalary(editingCandidate.offered_salary ? String(editingCandidate.offered_salary) : '');
      setNotes(editingCandidate.interview_notes || '');
      setRating(String(editingCandidate.rating || 0));
      setResumeFile(null);
    } else {
      setJobId(defaultJobId && defaultJobId !== 'all' ? defaultJobId : jobs[0]?.id || '');
      setFullName('');
      setEmail('');
      setPhone('');
      setSalary('');
      setNotes('');
      setRating('0');
      setResumeFile(null);
    }
  }, [open, editingCandidate, jobs, defaultJobId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        job_id: jobId,
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        offered_salary: Number(salary || 0) || 0,
        interview_notes: notes.trim(),
        rating: Number(rating || 0) || 0,
      };
      let targetId = editingCandidate?.id;
      if (editingCandidate) {
        await apiFetch(`/recruitment/candidates/${editingCandidate.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success(tr('Kandidat diperbarui.', 'Candidate updated.'));
      } else {
        const created = await apiFetch('/recruitment/candidates', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        targetId = created.id;
        toast.success(tr('Kandidat ditambahkan.', 'Candidate added.'));
      }

      if (resumeFile && targetId) {
        const fd = new FormData();
        fd.append('file', resumeFile);
        const token = getToken();
        const res = await fetch(`${API_BASE}/recruitment/candidates/${targetId}/resume`, {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: fd,
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as any;
          throw new Error(err.error || tr('Gagal mengunggah CV.', 'Failed to upload CV.'));
        }
      }

      onOpenChange(false);
      await onSaved();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-0">
        <DialogHeader>
          <DialogTitle>
            {editingCandidate ? tr('Ubah Kandidat', 'Edit Candidate') : tr('Tambah Kandidat', 'Add Candidate')}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 space-y-3.5 overflow-y-auto">
            {!editingCandidate && (
              <div className="grid gap-1.5">
                <Label>{tr('Posisi Lowongan', 'Job Opening')}</Label>
                <Select value={jobId} onValueChange={setJobId}>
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
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={tr('Nama Lengkap', 'Full Name')}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>Email</Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@email.com" />
              </div>
              <div className="grid gap-1.5">
                <Label>{tr('No. HP', 'Phone')}</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+62..." />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{tr('Gaji Ditawarkan', 'Offered Salary')}</Label>
                <Input
                  type="number"
                  value={salary}
                  onChange={(e) => setSalary(e.target.value)}
                  placeholder="0"
                  className="font-mono"
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Rating</Label>
                <Select value={rating} onValueChange={setRating}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Rating: -</SelectItem>
                    <SelectItem value="1">1 / 5</SelectItem>
                    <SelectItem value="2">2 / 5</SelectItem>
                    <SelectItem value="3">3 / 5</SelectItem>
                    <SelectItem value="4">4 / 5</SelectItem>
                    <SelectItem value="5">5 / 5</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('Catatan', 'Notes')}</Label>
              <Textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={tr('Catatan wawancara atau ringkasan...', 'Interview notes or summary...')}
              />
            </div>

            <div className="grid gap-1.5">
              <Label>{tr('CV / Resume', 'CV / Resume')}</Label>
              <Button variant="outline" asChild className="w-full justify-start border-dashed font-normal text-muted-foreground">
                <label className="cursor-pointer">
                  <Upload size={14} />
                  <span className="truncate">
                    {resumeFile ? resumeFile.name : tr('Unggah CV / Resume (PDF/DOC)', 'Upload CV / Resume (PDF/DOC)')}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,image/*"
                    className="hidden"
                    onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                  />
                </label>
              </Button>
            </div>
          </div>

          <DialogFooter className="bg-muted/30">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tr('Batal', 'Cancel')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan', 'Save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Interview Schedule Dialog                                               */
/* -------------------------------------------------------------------------- */

interface InterviewScheduleDialogProps {
  candidate: Candidate | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export const InterviewScheduleDialog: React.FC<InterviewScheduleDialogProps> = ({
  candidate,
  onClose,
  onSaved,
}) => {
  const { tr } = useLanguage();
  const [dateTime, setDateTime] = useState('');
  const [type, setType] = useState('online');
  const [location, setLocation] = useState('');
  const [interviewer, setInterviewer] = useState('');
  const [notes, setNotes] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!candidate) return;
    const defaultDt = candidate.interview_at || `${new Date(Date.now() + 86400000).toISOString().slice(0, 10)}T10:00`;
    setDateTime(defaultDt);
    setType(candidate.interview_type || 'online');
    setLocation(candidate.interview_location || '');
    setInterviewer(candidate.interviewer_name || '');
    setNotes(candidate.interview_notes || '');
    setSendEmail(Boolean(candidate.email));
  }, [candidate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidate) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/recruitment/candidates/${candidate.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          stage: 'interview',
          interview_at: dateTime,
          interview_type: type,
          interview_location: location.trim(),
          interviewer_name: interviewer.trim(),
          interview_notes: notes.trim(),
          send_interview_email: sendEmail,
        }),
      });
      onClose();
      toast.success(
        res.email_queued
          ? tr('Jadwal interview disimpan & email undangan dikirim.', 'Interview scheduled & invitation email sent.')
          : tr('Jadwal interview disimpan.', 'Interview schedule saved.')
      );
      await onSaved();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={Boolean(candidate)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md p-0">
        {candidate && (
          <>
            <DialogHeader>
              <DialogTitle>{tr('Jadwalkan Interview', 'Schedule Interview')}</DialogTitle>
              <DialogDescription>
                {candidate.full_name} · {candidate.job_title}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-6 space-y-3.5 overflow-y-auto">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label>{tr('Tanggal & Jam *', 'Date & Time *')}</Label>
                    <Input
                      required
                      type="datetime-local"
                      value={dateTime}
                      onChange={(e) => setDateTime(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{tr('Format', 'Format')}</Label>
                    <Select value={type} onValueChange={setType}>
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
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder={type === 'online' ? 'https://meet.google.com/...' : 'Batam Office - Meeting Room 1'}
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label>{tr('Pewawancara (Interviewer)', 'Interviewer')}</Label>
                  <Input
                    value={interviewer}
                    onChange={(e) => setInterviewer(e.target.value)}
                    placeholder="e.g. Siti Rahmawati (HR) & Tech Lead"
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label>{tr('Catatan', 'Notes')}</Label>
                  <Textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={tr('Topik wawancara atau catatan...', 'Interview topics or notes...')}
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <Label htmlFor="int-send-email" className="cursor-pointer text-xs leading-snug font-normal text-muted-foreground">
                    {candidate.email
                      ? tr(`Kirim undangan email ke ${candidate.email}`, `Send email invitation to ${candidate.email}`)
                      : tr('Kandidat tidak memiliki alamat email', 'Candidate has no email address')}
                  </Label>
                  <Switch
                    id="int-send-email"
                    checked={sendEmail}
                    disabled={!candidate.email}
                    onCheckedChange={setSendEmail}
                  />
                </div>
              </div>

              <DialogFooter className="bg-muted/30">
                <Button type="button" variant="outline" onClick={onClose}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan & Kirim', 'Save & Notify')}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Offer Letter Dialog                                                     */
/* -------------------------------------------------------------------------- */

interface OfferLetterDialogProps {
  candidate: Candidate | null;
  jobs: JobOpening[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export const OfferLetterDialog: React.FC<OfferLetterDialogProps> = ({
  candidate,
  jobs,
  onClose,
  onSaved,
}) => {
  const { tr } = useLanguage();
  const { company, companyName, documentLogoUrl, hasCustomDocumentLogo } = useCompany();
  const [activeTab, setActiveTab] = useState<'quick' | 'full'>('quick');
  const [savedTemplate, setSavedTemplate] = useState<OfferLetterDoc | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [agreementNo, setAgreementNo] = useState('');
  const [icNumber, setIcNumber] = useState('');
  const [address, setAddress] = useState('');
  const [workingHours, setWorkingHours] = useState('Monday to Friday: 08:30 to 17:30 hour');
  const [salary, setSalary] = useState('');
  const [startDate, setStartDate] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [jobScopeText, setJobScopeText] = useState('');
  const [notes, setNotes] = useState('');
  const [letterDoc, setLetterDoc] = useState<OfferLetterDoc | null>(null);
  const [customFile, setCustomFile] = useState<File | null>(null);
  const [sendEmail, setSendEmail] = useState(true);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);

  const buildOfferData = (
    c: Candidate,
    overrides?: Partial<OfferLetterData>
  ): OfferLetterData => {
    const scopeLines = (overrides?.jobScope ??
      jobScopeText
        .split(/\r?\n/)
        .map((s) => s.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '').trim())
        .filter(Boolean));
    return {
      companyName: company?.name || companyName || 'Company',
      logoUrl: documentLogoUrl || null,
      hasCustomDocumentLogo,
      agreementNo: (overrides?.agreementNo ?? agreementNo).trim() || 'OFF-001',
      offerDate: new Date().toISOString().slice(0, 10),
      candidateName: c.full_name,
      icNumber: (overrides?.icNumber ?? icNumber).trim(),
      address: (overrides?.address ?? address).trim(),
      jobTitle: c.job_title,
      startDate: overrides?.startDate ?? (startDate || new Date().toISOString().slice(0, 10)),
      monthlySalary: overrides?.monthlySalary ?? (Number(salary || 0) || 0),
      workingHours: (overrides?.workingHours ?? workingHours).trim(),
      jobScope: scopeLines,
      extraNotes: (overrides?.extraNotes ?? notes).trim() || undefined,
    };
  };

  useEffect(() => {
    if (!candidate) return;
    let cancelled = false;
    const ym = new Date().toISOString().slice(2, 7).replace('-', '');
    const initAgreement = candidate.offer_agreement_no || `OFF-${ym}-${String(Math.floor(Math.random() * 90) + 10)}`;
    const initSalary = candidate.offered_salary ? String(candidate.offered_salary) : '';
    const initStart = candidate.offer_start_date || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    const initExpires = candidate.offer_expires_at || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const initNotes = candidate.offer_notes || '';
    const initHours = 'Monday to Friday: 08:30 to 17:30 hour';
    const jobObj = jobs.find((j) => j.id === candidate.job_id);
    const initScope = String(jobObj?.description || '')
      .split(/\r?\n/)
      .map((s) => s.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '').trim())
      .filter(Boolean);

    const baseData: OfferLetterData = {
      companyName: company?.name || companyName || 'Company',
      logoUrl: documentLogoUrl || null,
      hasCustomDocumentLogo,
      agreementNo: initAgreement,
      offerDate: new Date().toISOString().slice(0, 10),
      candidateName: candidate.full_name,
      icNumber: '',
      address: '',
      jobTitle: candidate.job_title,
      startDate: initStart,
      monthlySalary: Number(initSalary || 0) || 0,
      workingHours: initHours,
      jobScope: initScope,
      extraNotes: initNotes.trim() || undefined,
    };

    const applyTpl = (tpl: OfferLetterDoc | null) => {
      if (tpl) {
        const defs = extractTemplateDefaults(tpl);
        const effHours = defs.workingHours || initHours;
        const effScope = initScope.length ? initScope : defs.jobScopeText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        const effNotes = initNotes.trim() || defs.extraNotes || undefined;
        setWorkingHours(effHours);
        setJobScopeText(effScope.join('\n'));
        setNotes(effNotes || '');
        setLetterDoc(
          applyCandidateToTemplate(tpl, {
            ...baseData,
            workingHours: effHours,
            jobScope: effScope,
            extraNotes: effNotes,
          })
        );
      } else {
        setWorkingHours(initHours);
        setJobScopeText(initScope.join('\n'));
        setNotes(initNotes);
        setLetterDoc(buildDefaultOfferLetter(baseData));
      }
    };

    setActiveTab('quick');
    setAgreementNo(initAgreement);
    setIcNumber('');
    setAddress('');
    setSalary(initSalary);
    setStartDate(initStart);
    setExpiresAt(initExpires);
    setCustomFile(null);
    setSendEmail(Boolean(candidate.email));
    applyTpl(savedTemplate);

    apiFetch('/recruitment/offer-letter-template')
      .then((res: any) => {
        if (cancelled) return;
        const tpl = (res?.template || null) as OfferLetterDoc | null;
        setSavedTemplate(tpl);
        if (tpl) applyTpl(tpl);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [candidate]);

  const handleSaveTemplate = async () => {
    if (!letterDoc) return;
    setSavingTemplate(true);
    try {
      const res = await apiFetch('/recruitment/offer-letter-template', {
        method: 'PUT',
        body: JSON.stringify({ template: letterDoc }),
      });
      setSavedTemplate(res.template || letterDoc);
      toast.success(tr('Template Offer Letter disimpan untuk kandidat berikutnya.', 'Offer Letter template saved for future hires.'));
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menyimpan template.', 'Failed to save template.'));
    } finally {
      setSavingTemplate(false);
    }
  };

  const syncQuickPatch = (patch: Partial<OfferLetterData>) => {
    if (!candidate) return;
    const data = buildOfferData(candidate, patch);
    setLetterDoc((prev) => (prev ? syncOfferLetterFields(prev, data) : buildDefaultOfferLetter(data)));
  };

  const generateOfferPdf = async (c: Candidate) => {
    const docData = letterDoc || buildDefaultOfferLetter(buildOfferData(c));
    return renderOfferLetterPdf(docData);
  };

  const handlePreview = async () => {
    if (!candidate) return;
    setPreviewing(true);
    try {
      const doc = await generateOfferPdf(candidate);
      const url = URL.createObjectURL(doc.output('blob'));
      window.open(url, '_blank');
    } catch (err: any) {
      toast.error(err.message || tr('Gagal membuat pratinjau PDF.', 'Failed to preview PDF.'));
    } finally {
      setPreviewing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidate) return;
    setSaving(true);
    try {
      const fd = new FormData();
      if (customFile) {
        fd.append('file', customFile);
      } else {
        const doc = await generateOfferPdf(candidate);
        const pdfBlob = doc.output('blob');
        const safeName = `Offer_Letter_${String(candidate.full_name || 'Candidate').replace(/\s+/g, '_')}.pdf`;
        fd.append('file', new File([pdfBlob], safeName, { type: 'application/pdf' }));
      }
      fd.append('agreement_no', (letterDoc?.agreementNo || agreementNo).trim());

      const token = getToken();
      const upRes = await fetch(`${API_BASE}/recruitment/candidates/${candidate.id}/offer-letter`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      if (!upRes.ok) {
        const errData = (await upRes.json().catch(() => ({}))) as any;
        throw new Error(errData.error || tr('Gagal mengunggah Offer Letter.', 'Failed to upload Offer Letter.'));
      }

      const res = await apiFetch(`/recruitment/candidates/${candidate.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          stage: 'offer',
          offered_salary: Number(salary || 0) || 0,
          offer_start_date: startDate || null,
          offer_expires_at: expiresAt || null,
          offer_notes: notes.trim(),
          send_offer_email: sendEmail,
        }),
      });
      onClose();
      toast.success(
        res.email_queued
          ? tr('Offer Letter PDF dibuat & email penawaran dikirim.', 'Offer Letter PDF generated & offer email sent.')
          : tr('Offer Letter disimpan.', 'Offer Letter saved.')
      );
      await onSaved();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={Boolean(candidate)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[92vh] p-0">
        {candidate && (
          <>
            <DialogHeader>
              <DialogTitle>{tr('Buat & Kirim Offer Letter', 'Create & Send Offer Letter')}</DialogTitle>
              <DialogDescription>
                {candidate.full_name} · {candidate.job_title}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
              <div className="px-6 pt-3">
                <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'quick' | 'full')}>
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="quick" className="text-xs">
                      {tr('Ringkasan Penawaran', 'Quick Offer Details')}
                    </TabsTrigger>
                    <TabsTrigger value="full" className="text-xs">
                      {tr('Sesuaikan Semua Field Surat', 'Customize All Letter Fields')}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 space-y-3.5">
                {activeTab === 'quick' ? (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="grid gap-1.5">
                        <Label>{tr('No. Perjanjian *', 'Agreement No. *')}</Label>
                        <Input
                          required
                          value={agreementNo}
                          onChange={(e) => {
                            const v = e.target.value;
                            setAgreementNo(v);
                            syncQuickPatch({ agreementNo: v });
                          }}
                          className="font-mono"
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label>{tr('No. KTP / Paspor / IC', 'IC / Passport / KTP No.')}</Label>
                        <Input
                          value={icNumber}
                          onChange={(e) => {
                            const v = e.target.value;
                            setIcNumber(v);
                            syncQuickPatch({ icNumber: v });
                          }}
                          placeholder="e.g. E0747602"
                        />
                      </div>
                    </div>

                    <div className="grid gap-1.5">
                      <Label>{tr('Alamat Kandidat', 'Candidate Address')}</Label>
                      <Input
                        value={address}
                        onChange={(e) => {
                          const v = e.target.value;
                          setAddress(v);
                          syncQuickPatch({ address: v });
                        }}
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
                          value={salary}
                          onChange={(e) => {
                            const v = e.target.value;
                            setSalary(v);
                            syncQuickPatch({ monthlySalary: Number(v || 0) || 0 });
                          }}
                          placeholder="6000000"
                          className="font-mono"
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label>{tr('Tanggal Mulai Kerja *', 'Start Date *')}</Label>
                        <DatePicker
                          required
                          value={startDate}
                          onChange={(v) => {
                            setStartDate(v);
                            syncQuickPatch({ startDate: v });
                          }}
                          placeholder={tr('Pilih tanggal mulai', 'Pick start date')}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="grid gap-1.5">
                        <Label>{tr('Jam Kerja Resmi', 'Official Working Hours')}</Label>
                        <Input
                          value={workingHours}
                          onChange={(e) => {
                            const v = e.target.value;
                            setWorkingHours(v);
                            syncQuickPatch({ workingHours: v });
                          }}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label>{tr('Berlaku Hingga', 'Offer Valid Until')}</Label>
                        <DatePicker
                          value={expiresAt}
                          onChange={setExpiresAt}
                          placeholder={tr('Pilih tanggal', 'Pick date')}
                        />
                      </div>
                    </div>

                    <div className="grid gap-1.5">
                      <Label>{tr('Tanggung Jawab Pekerjaan (satu per baris)', 'Job Responsibilities (one per line)')}</Label>
                      <Textarea
                        rows={3}
                        value={jobScopeText}
                        onChange={(e) => {
                          const v = e.target.value;
                          setJobScopeText(v);
                          syncQuickPatch({
                            jobScope: v
                              .split(/\r?\n/)
                              .map((s) => s.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '').trim())
                              .filter(Boolean),
                          });
                        }}
                        placeholder={tr('Satu poin tanggung jawab per baris...', 'One responsibility per line...')}
                      />
                    </div>

                    <div className="grid gap-1.5">
                      <Label>{tr('Tunjangan / Catatan Tambahan', 'Additional Benefits / Notes')}</Label>
                      <Textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => {
                          const v = e.target.value;
                          setNotes(v);
                          syncQuickPatch({ extraNotes: v.trim() || undefined });
                        }}
                        placeholder={tr('Opsional: tunjangan khusus atau catatan...', 'Optional: special allowances or notes...')}
                      />
                    </div>
                  </>
                ) : letterDoc ? (
                  <OfferLetterEditor
                    value={letterDoc}
                    onChange={setLetterDoc}
                    onReset={() => setLetterDoc(buildDefaultOfferLetter(buildOfferData(candidate)))}
                    onSaveTemplate={handleSaveTemplate}
                    savingTemplate={savingTemplate}
                  />
                ) : null}

                <div className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label>{tr('Lampiran Offer Letter (PDF)', 'Offer Letter PDF Attachment')}</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-[11px]"
                      disabled={previewing}
                      onClick={handlePreview}
                    >
                      {previewing ? <Loader2 size={11} className="animate-spin" /> : <FileText size={11} />}
                      <span>{tr('Pratinjau PDF', 'Preview PDF')}</span>
                    </Button>
                  </div>
                  <Button variant="outline" asChild className="w-full justify-start border-dashed font-normal text-muted-foreground">
                    <label className="cursor-pointer">
                      <Upload size={13} className="shrink-0" />
                      <span className="truncate">
                        {customFile
                          ? customFile.name
                          : tr(
                              'Otomatis dari template (atau klik unggah PDF sendiri)',
                              'Auto-generated from template (or click to upload PDF)'
                            )}
                      </span>
                      <input
                        type="file"
                        accept=".pdf"
                        className="hidden"
                        onChange={(e) => setCustomFile(e.target.files?.[0] || null)}
                      />
                    </label>
                  </Button>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <Label htmlFor="offer-send-email" className="cursor-pointer text-xs leading-snug font-normal text-muted-foreground">
                    {candidate.email
                      ? tr(`Kirim Offer Letter ke ${candidate.email}`, `Send Offer Letter to ${candidate.email}`)
                      : tr('Kandidat tidak memiliki alamat email', 'Candidate has no email address')}
                  </Label>
                  <Switch
                    id="offer-send-email"
                    checked={sendEmail}
                    disabled={!candidate.email}
                    onCheckedChange={setSendEmail}
                  />
                </div>
              </div>

              <DialogFooter className="bg-muted/30 shrink-0">
                <Button type="button" variant="outline" onClick={onClose}>
                  {tr('Batal', 'Cancel')}
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? tr('Menyimpan...', 'Saving...') : tr('Simpan & Kirim', 'Save & Send Offer')}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
