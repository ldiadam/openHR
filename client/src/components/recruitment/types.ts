import type { BadgeProps } from '@/components/ui/badge';

export const STAGES = ['applied', 'screening', 'interview', 'offer', 'hired', 'rejected'] as const;
export type CandidateStage = (typeof STAGES)[number];

export interface JobOpening {
  id: string;
  title: string;
  department_id?: string | null;
  department_name?: string | null;
  branch_id?: string | null;
  branch_name?: string | null;
  employment_type?: string | null;
  headcount?: number | null;
  work_mode?: string | null;
  experience_level?: string | null;
  salary_min?: number | null;
  salary_max?: number | null;
  show_salary?: number | boolean | null;
  description?: string | null;
  requirements?: string | null;
  closing_date?: string | null;
  required_skills_json?: string | null;
  preferred_skills_json?: string | null;
  min_experience_years?: number | null;
  status: 'open' | 'paused' | 'closed' | string;
  candidate_count?: number;
  created_at?: string;
}

export interface Candidate {
  id: string;
  job_id: string;
  job_title: string;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  stage: CandidateStage | string;
  resume_key?: string | null;
  resume_name?: string | null;
  interview_notes?: string | null;
  rating?: number | null;
  offered_salary?: number | null;
  hired_employee_id?: string | null;
  tracking_code?: string | null;
  interview_at?: string | null;
  interview_location?: string | null;
  interviewer_name?: string | null;
  interview_type?: string | null;
  offer_start_date?: string | null;
  offer_expires_at?: string | null;
  offer_notes?: string | null;
  offer_letter_key?: string | null;
  offer_letter_name?: string | null;
  offer_agreement_no?: string | null;
  ats_score?: number | null;
  ats_status?: string | null;
  ats_breakdown_json?: string | null;
  cv_parsed_json?: string | null;
  ats_parsed_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface OnboardingTask {
  id: string;
  title: string;
  owner_role: string;
  is_completed: number | boolean;
  completed_at?: string | null;
}

export interface OnboardingHire {
  employee_id: string;
  employee_name: string;
  nik: string;
  job_title: string;
  join_date: string;
  tasks: OnboardingTask[];
}

export interface RefOption {
  id: string;
  name: string;
}

export const STAGE_META: Record<
  CandidateStage,
  {
    labelId: string;
    labelEn: string;
    dotClass: string;
    badgeVariant: BadgeProps['variant'];
  }
> = {
  applied: {
    labelId: 'Melamar',
    labelEn: 'Applied',
    dotClass: 'bg-zinc-400',
    badgeVariant: 'secondary',
  },
  screening: {
    labelId: 'Screening',
    labelEn: 'Screening',
    dotClass: 'bg-sky-500',
    badgeVariant: 'info',
  },
  interview: {
    labelId: 'Interview',
    labelEn: 'Interview',
    dotClass: 'bg-amber-500',
    badgeVariant: 'warning',
  },
  offer: {
    labelId: 'Offer',
    labelEn: 'Offer',
    dotClass: 'bg-violet-500',
    badgeVariant: 'default',
  },
  hired: {
    labelId: 'Direkrut',
    labelEn: 'Hired',
    dotClass: 'bg-emerald-500',
    badgeVariant: 'success',
  },
  rejected: {
    labelId: 'Ditolak',
    labelEn: 'Rejected',
    dotClass: 'bg-rose-500',
    badgeVariant: 'destructive',
  },
};

export function stageBadgeVariant(stage: string): BadgeProps['variant'] {
  const key = stage as CandidateStage;
  return STAGE_META[key]?.badgeVariant ?? 'secondary';
}

export function stageDotClass(stage: string): string {
  const key = stage as CandidateStage;
  return STAGE_META[key]?.dotClass ?? 'bg-zinc-400';
}

export function parseJsonSafe<T = any>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function formatSkillsJson(raw: string | null | undefined): string {
  const parsed = parseJsonSafe<unknown>(raw);
  return Array.isArray(parsed) ? parsed.join(', ') : '';
}

export function parseSkillsInput(raw: string): string[] {
  return Array.from(
    new Set(
      String(raw || '')
        .split(/[,;\n]/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

export function getInitials(name: string | null | undefined): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatShortDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const cleaned = String(iso).replace('T', ' ').slice(0, 16);
  const [datePart, timePart] = cleaned.split(' ');
  if (!datePart) return cleaned;
  const parts = datePart.split('-');
  if (parts.length !== 3) return cleaned;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const m = months[Number(parts[1]) - 1] || parts[1];
  const d = Number(parts[2]);
  return timePart ? `${d} ${m}, ${timePart}` : `${d} ${m}`;
}

export function formatCompactIdr(amount: number | null | undefined): string {
  const n = Number(amount || 0);
  if (!n) return '';
  if (n >= 1_000_000) {
    const jt = n / 1_000_000;
    return `Rp ${Number.isInteger(jt) ? jt : jt.toFixed(1)} jt`;
  }
  return `Rp ${n.toLocaleString('id-ID')}`;
}
