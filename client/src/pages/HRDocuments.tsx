import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  PenLine,
  Plus,
  ChevronRight,
  RefreshCw,
  FileText,
  ExternalLink,
  Download,
  AlertTriangle,
  Clock,
  Users,
  Send,
  Trash2,
  Upload,
  Check,
} from 'lucide-react';
import { apiFetch, downloadFile } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { TableSkeleton } from '../components/Skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { confirmAction } from '@/components/ui/confirm-dialog';
import { DatePicker } from '@/components/ui/date-picker';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { SigningFieldPlacer, PlacedField } from '../components/SigningFieldPlacer';

const WORKFLOW_OPTIONS = [
  { code: 'offer_letter', id: 'Surat Penawaran Kerja', en: 'Offer Letter' },
  { code: 'nda', id: 'NDA / Hak Kekayaan Intelektual', en: 'NDA / IP' },
  { code: 'handbook_ack', id: 'Peraturan Perusahaan', en: 'Company Handbook' },
  { code: 'policy_ack', id: 'Persetujuan Kebijakan', en: 'Policy Acknowledgement' },
  { code: 'offboarding_clearance', id: 'Exit Clearance & Serah Terima', en: 'Exit Clearance' },
  { code: 'pip_warning', id: 'PIP / Surat Peringatan', en: 'PIP / Warning Letter' },
  { code: 'salary_change', id: 'Perubahan Gaji / Promosi', en: 'Salary Change / Promotion' },
];

const WORKFLOW_LABELS: Record<string, { id: string; en: string }> = Object.fromEntries(
  WORKFLOW_OPTIONS.map((option) => [option.code, { id: option.id, en: option.en }])
);

const STATUS_BADGE_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'success' | 'warning' | 'info' | 'outline'> = {
  draft: 'secondary',
  sent: 'info',
  partially_signed: 'info',
  completed: 'success',
  declined: 'destructive',
  expired: 'warning',
  archived: 'secondary',
  failed: 'destructive',
  superseded: 'outline',
};

const STATUS_LABELS: Record<string, { id: string; en: string }> = {
  draft: { id: 'Draf', en: 'Draft' },
  sent: { id: 'Terkirim', en: 'Sent' },
  partially_signed: { id: 'Sebagian', en: 'Partially signed' },
  completed: { id: 'Selesai', en: 'Completed' },
  declined: { id: 'Ditolak', en: 'Declined' },
  expired: { id: 'Kedaluwarsa', en: 'Expired' },
  archived: { id: 'Diarsipkan', en: 'Archived' },
  failed: { id: 'Gagal', en: 'Failed' },
  superseded: { id: 'Digantikan', en: 'Superseded' },
};

const SIGNER_STATUS_LABELS: Record<string, { id: string; en: string }> = {
  awaiting: { id: 'Menunggu', en: 'Awaiting' },
  sent: { id: 'Terkirim', en: 'Sent' },
  opened: { id: 'Dibuka', en: 'Opened' },
  completed: { id: 'Ditandatangani', en: 'Signed' },
  declined: { id: 'Ditolak', en: 'Declined' },
};

const OPEN_STATUSES = ['draft', 'sent', 'partially_signed', 'failed'];
const CLOSED_STATUSES = ['completed', 'declined', 'expired', 'archived', 'superseded'];

/** A signer is picked from the directory, or typed in for an outsider. */
interface SignerRow {
  id: string;
  role: string;
  /** directory = chosen from employees, guest = typed by hand. */
  kind: 'directory' | 'guest';
  employeeId?: string;
  name: string;
  email: string;
}

const ROLE_OPTIONS = ['Employee', 'Manager', 'HR', 'Guest', 'Witness'];

/** The request flow is asked one question at a time. */
const WIZARD_STEPS = [
  {
    id: 'Siapa yang menandatangani?',
    en: 'Who needs to sign?',
    shortId: 'Penandatangan',
    shortEn: 'Signers',
  },
  {
    id: 'Dokumen apa yang perlu ditandatangani?',
    en: 'Which document needs signing?',
    shortId: 'Dokumen',
    shortEn: 'Document',
  },
  {
    id: 'Di mana tanda tangannya?',
    en: 'Where do the signatures go?',
    shortId: 'Penempatan',
    shortEn: 'Placement',
  },
  {
    id: 'Periksa dan kirim',
    en: 'Review and send',
    shortId: 'Kirim',
    shortEn: 'Send',
  },
] as const;

const ROLE_DESCRIPTIONS: Record<string, { id: string; en: string }> = {
  Employee: { id: 'Karyawan yang menerima dokumen', en: 'The employee this document is for' },
  Manager: { id: 'Atasan langsung', en: 'Their direct manager' },
  HR: { id: 'Tim HR perusahaan', en: 'Company HR' },
  Guest: { id: 'Orang di luar perusahaan', en: 'Someone outside the company' },
  Witness: { id: 'Saksi', en: 'A witness' },
};

/** Which directory members make sense for a role. */
function matchesRole(emp: any, role: string): boolean {
  const key = role.trim().toLowerCase();
  if (key === 'manager') return emp.user_role === 'manager';
  if (key === 'hr') return emp.user_role === 'owner_admin' || emp.user_role === 'finance';
  return true;
}

let signerSeq = 0;
const emptySigner = (role: string, kind: 'directory' | 'guest' = 'directory'): SignerRow => ({
  id: `signer-${++signerSeq}`,
  role,
  kind,
  name: '',
  email: '',
});

/** Read a File into base64. Chunked so large PDFs cannot blow the call stack. */
async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

/**
 * One signer. A role picks people from the directory — choosing "Manager"
 * lists managers, "HR" lists HR — and only Guest/Witness ask for a typed email.
 */
const SignerCard: React.FC<{
  signer: SignerRow;
  employees: any[];
  canRemove: boolean;
  tr: (id: string, en: string) => string;
  onChangeRole: (role: string) => void;
  onPickEmployee: (employeeId: string) => void;
  onSetGuest: () => void;
  onPatch: (patch: Partial<SignerRow>) => void;
  onRemove: () => void;
}> = ({ signer, employees, canRemove, tr, onChangeRole, onPickEmployee, onSetGuest, onPatch, onRemove }) => {
  const candidates = employees.filter((emp) => matchesRole(emp, signer.role));
  const description = ROLE_DESCRIPTIONS[signer.role];

  return (
    <div className="rounded-xl border border-border bg-card p-2.5">
      <div className="flex items-center gap-1.5">
        <Select value={signer.role} onValueChange={onChangeRole}>
          <SelectTrigger className="h-8 w-[108px] text-[11px] font-bold">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ROLE_OPTIONS.map((role) => (
              <SelectItem key={role} value={role}>
                {role}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Directory members are picked; outsiders are typed. */}
        {signer.kind === 'directory' ? (
          <Select
            value={signer.employeeId || '__none__'}
            onValueChange={(v) => onPickEmployee(v === '__none__' ? '' : v)}
          >
            <SelectTrigger className="h-8 min-w-0 flex-1 text-[11px] font-medium">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">
                {candidates.length > 0
                  ? tr('Pilih orang…', 'Choose a person…')
                  : tr('Tidak ada kandidat', 'No candidates')}
              </SelectItem>
              {candidates.map((emp) => (
                <SelectItem key={emp.id} value={emp.id}>
                  {emp.full_name}
                  {emp.job_title ? ` · ${emp.job_title}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Input
            value={signer.name}
            onChange={(event) => onPatch({ name: event.target.value })}
            placeholder={tr('Nama lengkap', 'Full name')}
            className="h-8 min-w-0 flex-1 text-[11px] font-medium"
          />
        )}

        {canRemove && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onRemove}
            className="h-7 w-7 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            aria-label={tr('Hapus penandatangan', 'Remove signer')}
          >
            <Trash2 size={12} />
          </Button>
        )}
      </div>

      {signer.kind === 'directory' ? (
        <div className="mt-1 flex items-center gap-1.5 pl-1">
          <span className="min-w-0 flex-1 truncate text-[10px] text-muted-foreground">
            {signer.email || (description ? tr(description.id, description.en) : '')}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onSetGuest}
            className="h-5 shrink-0 px-1.5 text-[9px] font-bold text-primary"
          >
            {tr('Bukan karyawan?', 'Not an employee?')}
          </Button>
        </div>
      ) : (
        <div className="mt-1.5 flex items-center gap-1.5">
          <Input
            type="email"
            value={signer.email}
            onChange={(event) => onPatch({ email: event.target.value })}
            placeholder={tr('email@contoh.com', 'email@example.com')}
            className="h-8 min-w-0 flex-1 text-[11px]"
          />
          <Badge variant="warning" className="shrink-0 text-[9px]">
            {tr('Tamu', 'Guest')}
          </Badge>
        </div>
      )}
    </div>
  );
};

export const HRDocuments: React.FC = () => {
  const { isOwnerAdmin, isFinance } = useAuth();
  const { tr, formatDate } = useLanguage();

  const [requests, setRequests] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const setMsg = (next: { type: 'success' | 'error' | 'info' | 'warning'; text: string } | null) => {
    if (!next) return;
    if (next.type === 'success') toast.success(next.text);
    else if (next.type === 'error') toast.error(next.text);
    else toast(next.text);
  };
  const [statusFilter, setStatusFilter] = useState('all');

  const [showCreate, setShowCreate] = useState(false);
  const [detail, setDetail] = useState<any>(null);
  const [signingFrame, setSigningFrame] = useState<{ url: string; title: string } | null>(null);
  const [supersedeTarget, setSupersedeTarget] = useState<any>(null);
  const [supersedeReason, setSupersedeReason] = useState('');
  const [superseding, setSuperseding] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Create-request form
  const [employeeId, setEmployeeId] = useState('');
  const [templateCode, setTemplateCode] = useState('offer_letter');
  const [dueAt, setDueAt] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [prefill, setPrefill] = useState('');

  // Every request carries its own document: upload the PDF for this employee,
  // place the fields, send. There is no reusable template registry.
  const [oneOff, setOneOff] = useState<{ file: File | null; base64: string; name: string; fields: PlacedField[] }>({
    file: null,
    base64: '',
    name: '',
    fields: [],
  });

  // Signers are picked from the directory, or typed in for an outsider.
  const [signers, setSigners] = useState<SignerRow[]>(() => [emptySigner('Employee')]);

  /** Wizard position: 0 people, 1 document, 2 placement, 3 review. */
  const [step, setStep] = useState(0);

  const canCreate = isOwnerAdmin || isFinance;

  const load = async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);

    try {
      const [requestRes, employeeRes] = await Promise.all([
        apiFetch('/hr/signing-requests'),
        apiFetch('/employees'),
      ]);
      setRequests(requestRes.signingRequests || []);
      setEmployees(employeeRes.employees || []);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const counts = useMemo(
    () => ({
      all: requests.length,
      open: requests.filter((r) => OPEN_STATUSES.includes(r.status)).length,
      completed: requests.filter((r) => r.status === 'completed').length,
      declined: requests.filter((r) => r.status === 'declined').length,
    }),
    [requests]
  );

  const filtered = useMemo(() => {
    if (statusFilter === 'open') return requests.filter((r) => OPEN_STATUSES.includes(r.status));
    if (statusFilter === 'all') return requests;
    return requests.filter((r) => r.status === statusFilter);
  }, [requests, statusFilter]);

  const openDetail = useCallback(async (id: string) => {
    try {
      const res = await apiFetch(`/hr/signing-requests/${id}`);
      setDetail(res);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  }, []);

  // DocuSeal's webhook is optional here, so pull the live status whenever a
  // request is still open. Without this, signers show 0/3 forever.
  const syncRequest = useCallback(
    async (id: string, silent = true) => {
      if (!silent) setSyncing(true);
      try {
        const res = await apiFetch(`/hr/signing-requests/${id}/sync`, { method: 'POST' });
        if (!silent) {
          setMsg({
            type: 'success',
            text: tr(
              `Status diperbarui: ${res.status} · ${res.signersUpdated} penandatangan · ${res.documentsStored} dokumen tersimpan.`,
              `Status refreshed: ${res.status} · ${res.signersUpdated} signers · ${res.documentsStored} documents stored.`
            ),
          });
        }
        await load(true);
        await openDetail(id);
        return res;
      } catch (err: any) {
        if (!silent) setMsg({ type: 'error', text: err.message });
        return null;
      } finally {
        if (!silent) setSyncing(false);
      }
    },
    [tr]
  );

  // Opening a request refreshes it from DocuSeal first, so the signer list is
  // never stale just because no webhook is configured.
  const openDetailSynced = useCallback(
    async (id: string) => {
      const res = await apiFetch(`/hr/signing-requests/${id}`);
      setDetail(res);
      if (['draft', 'sent', 'partially_signed', 'failed'].includes(res?.signingRequest?.status)) {
        await syncRequest(id, true);
      }
    },
    [syncRequest]
  );

  const closeCreate = useCallback(() => {
    setShowCreate(false);
    setPrefill('');
    setOneOff({ file: null, base64: '', name: '', fields: [] });
    setSigners([emptySigner('Employee')]);
    setStep(0);
  }, []);

  const openCreate = () => {
    setEmployeeId(employees[0]?.id || '');
    setTemplateCode('offer_letter');
    setDueAt(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
    setSendEmail(true);
    setSigners([emptySigner('Employee')]);
    setStep(0);
    setShowCreate(true);
  };

  // Closing the signing frame re-reads the request: the signer may have just
  // finished inside the iframe, and there is no webhook to tell us otherwise.
  const closeSigningFrame = useCallback(() => {
    const requestId = detail?.signingRequest?.id;
    setSigningFrame(null);
    if (requestId) void syncRequest(requestId, true);
  }, [detail, syncRequest]);

  // Picking the document's employee fills the Employee signer with them.
  useEffect(() => {
    if (!employeeId) return;
    const employee = employees.find((e) => e.id === employeeId);
    if (!employee) return;
    setSigners((prev) => {
      const next = [...prev];
      if (next.length === 0) next.push(emptySigner('Employee'));
      // Only the row that is meant to hold the employee gets overwritten.
      next[0] = {
        ...next[0],
        role: next[0].role || 'Employee',
        kind: 'directory',
        employeeId: employee.id,
        name: employee.full_name || '',
        email: employee.company_email || employee.personal_email || '',
      };
      return next;
    });
  }, [employeeId, employees]);

  const updateSigner = (index: number, patch: Partial<SignerRow>) => {
    setSigners((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));

    // Renaming a role must carry its placed fields along, or the boxes silently
    // become orphans that no submitter will ever see.
    const previousRole = signers[index]?.role?.trim();
    const nextRole = patch.role?.trim();
    if (previousRole && nextRole && previousRole !== nextRole) {
      setOneOff((prev) => ({
        ...prev,
        fields: prev.fields.map((field) =>
          field.role === previousRole
            ? { ...field, role: nextRole, name: `${nextRole} ${field.type}` }
            : field
        ),
      }));
    }
  };

  /** The obvious person for a role, so the operator rarely has to pick twice. */
  const preferredForRole = useCallback(
    (role: string): any | undefined => {
      if (role.trim().toLowerCase() === 'guest') return undefined;
      const candidates = employees.filter((emp) => matchesRole(emp, role));
      const owner = employees.find((e) => e.id === employeeId);
      if (role.toLowerCase() === 'manager' && owner?.manager_id) {
        const manager = candidates.find((emp) => emp.id === owner.manager_id);
        if (manager) return manager;
      }
      return candidates.length === 1 ? candidates[0] : undefined;
    },
    [employees, employeeId]
  );

  const addSigner = () => {
    const used = new Set(signers.map((s) => s.role.trim().toLowerCase()));
    const role = ROLE_OPTIONS.find((r) => !used.has(r.toLowerCase())) || 'Witness';
    const preferred = preferredForRole(role);
    setSigners((prev) => [
      ...prev,
      {
        ...emptySigner(role, role.toLowerCase() === 'guest' ? 'guest' : 'directory'),
        employeeId: preferred?.id,
        name: preferred?.full_name || '',
        email: preferred?.company_email || preferred?.personal_email || '',
      },
    ]);
  };

  /** Choosing a role switches the row between directory picking and free text. */
  const changeSignerRole = (index: number, role: string) => {
    if (role.trim().toLowerCase() === 'guest') {
      updateSigner(index, { role, kind: 'guest', employeeId: undefined, name: '', email: '' });
      return;
    }

    const preferred = preferredForRole(role);
    updateSigner(index, {
      role,
      kind: 'directory',
      employeeId: preferred?.id,
      name: preferred?.full_name || '',
      email: preferred?.company_email || preferred?.personal_email || '',
    });
  };

  /** Picking someone from the directory fills the row from their record. */
  const pickDirectoryEmployee = (index: number, empId: string) => {
    const employee = employees.find((e) => e.id === empId);
    if (!employee) {
      updateSigner(index, { employeeId: undefined, name: '', email: '' });
      return;
    }
    updateSigner(index, {
      employeeId: employee.id,
      name: employee.full_name || '',
      email: employee.company_email || employee.personal_email || '',
    });
  };

  const removeSigner = (index: number) => {
    setSigners((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  };

  const documentLabel = (row: any) => {
    if (row.document_name) return row.document_name;
    const fallback = WORKFLOW_LABELS[row.template_code];
    return fallback ? tr(fallback.id, fallback.en) : row.template_code || '-';
  };

  const handleFile = async (file: File | null) => {
    if (!file) {
      setOneOff({ file: null, base64: '', name: '', fields: [] });
      return;
    }
    if (!/\.pdf$/i.test(file.name)) {
      toast.error(tr('Dokumen harus berformat PDF.', 'The document must be a PDF.'));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.error(tr('Ukuran file maksimal 15 MB.', 'Maximum file size is 15 MB.'));
      return;
    }
    try {
      const base64 = await fileToBase64(file);
      setOneOff({ file, base64, name: file.name.replace(/\.pdf$/i, ''), fields: [] });
    } catch {
      toast.error(tr('Gagal membaca file.', 'Failed to read the file.'));
    }
  };

  // A role with no field never becomes a DocuSeal submitter, so the request can
  // never complete. Only the signers actually being sent need a field.
  const rolesMissingFields = useMemo(() => {
    const placed = new Set(oneOff.fields.map((f) => f.role.toLowerCase()));
    return signers
      .map((s) => s.role.trim())
      .filter((role) => role && !placed.has(role.toLowerCase()));
  }, [oneOff.fields, signers]);

  // Signers need a role, a name and a plausible email before we can send.
  const incompleteSigners = useMemo(
    () =>
      signers.filter(
        (s) => !s.role.trim() || !s.name.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.email.trim())
      ),
    [signers]
  );

  const duplicateRoles = useMemo(() => {
    const seen = new Set<string>();
    const dupes = new Set<string>();
    for (const signer of signers) {
      const role = signer.role.trim().toLowerCase();
      if (!role) continue;
      if (seen.has(role)) dupes.add(signer.role.trim());
      seen.add(role);
    }
    return Array.from(dupes);
  }, [signers]);

  const canSubmit =
    Boolean(employeeId) &&
    Boolean(oneOff.base64) &&
    oneOff.fields.length > 0 &&
    signers.length > 0 &&
    incompleteSigners.length === 0 &&
    duplicateRoles.length === 0 &&
    rolesMissingFields.length === 0 &&
    !submitting;

  /** What still blocks leaving each step, shown instead of a dead button. */
  const stepProblems = useMemo(() => {
    const people: string[] = [];
    if (!employeeId) people.push(tr('Pilih karyawan pemilik dokumen.', 'Choose the employee this is for.'));
    if (incompleteSigners.length > 0) {
      people.push(
        tr(
          'Lengkapi nama dan email setiap penandatangan.',
          'Complete every signer’s name and email.'
        )
      );
    }
    if (duplicateRoles.length > 0) {
      people.push(
        tr(`Peran duplikat: ${duplicateRoles.join(', ')}.`, `Duplicate roles: ${duplicateRoles.join(', ')}.`)
      );
    }

    const document: string[] = [];
    if (!oneOff.base64) document.push(tr('Unggah file PDF.', 'Upload a PDF file.'));

    const placement: string[] = [];
    if (oneOff.base64 && rolesMissingFields.length > 0) {
      placement.push(
        tr(
          `Belum ada field untuk: ${rolesMissingFields.join(', ')}.`,
          `No field yet for: ${rolesMissingFields.join(', ')}.`
        )
      );
    }

    return [people, document, placement, []];
  }, [employeeId, incompleteSigners, duplicateRoles, oneOff.base64, rolesMissingFields, tr]);

  const canAdvance = stepProblems[step].length === 0;

  const goNext = () => {
    if (!canAdvance) {
      toast.error(stepProblems[step][0]);
      return;
    }
    setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1));
  };

  const goBack = () => {
    setStep((s) => Math.max(0, s - 1));
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!oneOff.base64) {
      toast.error(tr('Pilih file PDF dokumen.', 'Choose the document PDF file.'));
      return;
    }
    if (oneOff.fields.length === 0) {
      toast.error(
        tr(
          'Tempatkan minimal satu field tanda tangan pada dokumen.',
          'Place at least one signing field on the document.'
        )
      );
      return;
    }
    if (rolesMissingFields.length > 0) {
      toast.error(
        tr(
          `Tempatkan minimal satu field untuk setiap penandatangan. Belum ada field untuk: ${rolesMissingFields.join(
            ', '
          )}.`,
          `Place at least one field for every signer. Missing a field for: ${rolesMissingFields.join(', ')}.`
        )
      );
      return;
    }
    if (incompleteSigners.length > 0) {
      toast.error(
        tr(
          'Setiap penandatangan wajib punya nama, email yang valid, dan peran.',
          'Every signer needs a name, a valid email and a role.'
        )
      );
      return;
    }
    if (duplicateRoles.length > 0) {
      toast.error(
        tr(
          `Peran penandatangan harus unik. Duplikat: ${duplicateRoles.join(', ')}.`,
          `Signer roles must be unique. Duplicate: ${duplicateRoles.join(', ')}.`
        )
      );
      return;
    }

    setSubmitting(true);

    try {
      let parsedPrefill: Record<string, unknown> | undefined;
      if (prefill.trim()) {
        try {
          parsedPrefill = JSON.parse(prefill);
        } catch {
          throw new Error(tr('Prefill harus berupa JSON yang valid.', 'Prefill must be valid JSON.'));
        }
      }

      const employeeName = employees.find((e) => e.id === employeeId)?.full_name || employeeId;
      // Fields placed for a role that is not being sent would create a DocuSeal
      // role with no submitter, so only the chosen roles' fields go along.
      const chosenRoleKeys = new Set(signers.map((s) => s.role.trim().toLowerCase()));
      const sentFields = oneOff.fields.filter((f) => chosenRoleKeys.has(f.role.toLowerCase()));

      const res = await apiFetch('/hr/signing-requests', {
        method: 'POST',
        body: JSON.stringify({
          employeeId,
          document: {
            name: oneOff.name || `${documentLabel({ template_code: templateCode })} - ${employeeName}`,
            code: templateCode,
            pdfBase64: oneOff.base64,
            fields: sentFields,
          },
          dueAt: dueAt ? new Date(dueAt).toISOString() : undefined,
          // Exactly the signers listed in the form — employee or guest.
          signers: signers.map((s) => ({
            role: s.role.trim(),
            email: s.email.trim(),
            name: s.name.trim(),
          })),
          sendEmail,
          prefill: parsedPrefill,
          idempotencyKey: `${templateCode}-${employeeId}-${Date.now()}`,
        }),
      });

      setMsg({
        type: 'success',
        text: sendEmail
          ? tr('Dokumen terkirim dan email tanda tangan dikirim.', 'Document sent and signing emails delivered.')
          : tr(
              'Dokumen terkirim. Bagikan tautan tanda tangan secara manual.',
              'Document sent. Share the signing links manually.'
            ),
      });
      closeCreate();
      await load(true);
      if (res.signingRequestId) openDetailSynced(res.signingRequestId);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownload = async (document: any) => {
    try {
      await downloadFile(
        `/hr/signing-documents/${document.id}/download`,
        `${document.kind}-${document.signingRequestId || document.signing_request_id}.pdf`
      );
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleDeleteRequest = async (request: any, force = false) => {
    const label = request.employee_name || request.employee_id;
    const confirmation = force
      ? tr(
          `Hapus pengajuan untuk ${label}? Dokumen bertanda tangan dan bukti auditnya akan ikut dihapus permanen.`,
          `Delete the request for ${label}? Signed documents and audit evidence will be permanently removed.`
        )
      : tr(`Hapus pengajuan untuk ${label}?`, `Delete the request for ${label}?`);
    const ok = await confirmAction({
      title: tr('Hapus Pengajuan', 'Delete Request'),
      description: confirmation,
      confirmLabel: tr('Hapus', 'Delete'),
      cancelLabel: tr('Batal', 'Cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/hr/signing-requests/${request.id}${force ? '?force=true' : ''}`, { method: 'DELETE' });
      setMsg({ type: 'success', text: tr('Pengajuan dihapus.', 'Request deleted.') });
      setDetail(null);
      await load(true);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const openSupersedeDialog = (request: any) => {
    setSupersedeTarget(request);
    setSupersedeReason('');
  };

  const handleConfirmSupersede = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supersedeTarget || !supersedeReason.trim()) return;
    setSuperseding(true);
    try {
      await apiFetch(`/hr/signing-requests/${supersedeTarget.id}/supersede`, {
        method: 'POST',
        body: JSON.stringify({ reason: supersedeReason.trim() }),
      });
      setMsg({ type: 'success', text: tr('Pengajuan ditandai digantikan.', 'Request marked superseded.') });
      setSupersedeTarget(null);
      setSupersedeReason('');
      setDetail(null);
      await load(true);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSuperseding(false);
    }
  };

  const handleResend = async (request: any) => {
    try {
      const res = await apiFetch(`/hr/signing-requests/${request.id}/resend`, { method: 'POST' });
      setMsg({
        type: 'success',
        text: res.message || tr('Tautan tanda tangan diperbarui.', 'Signing links refreshed.'),
      });
      await load(true);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const statusLabel = (status: string) =>
    STATUS_LABELS[status] ? tr(STATUS_LABELS[status].id, STATUS_LABELS[status].en) : status;

  const progressOf = (row: any) => {
    const total = Number(row.signer_total || 0);
    const signed = Number(row.signer_signed || 0);
    return { total, signed, complete: total > 0 && signed >= total };
  };

  const isOverdue = (row: any) =>
    row.due_at && !CLOSED_STATUSES.includes(row.status)
      ? new Date(row.due_at).getTime() < Date.now()
      : false;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground">
            {tr('Dokumen & Tanda Tangan', 'Documents & Signing')}
          </h1>
          <p className="text-xs text-muted-foreground">
            {tr(
              'Unggah dokumen, tempatkan tanda tangan, lalu kirim untuk ditandatangani.',
              'Upload a document, place the signatures, then send it for signing.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => load(true)}
            disabled={refreshing}
            title={tr('Muat ulang', 'Refresh')}
            aria-label={tr('Muat ulang', 'Refresh')}
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          </Button>
          {canCreate && (
            <Button type="button" onClick={openCreate}>
              <Plus size={16} />
              {tr('Minta Tanda Tangan', 'Request Signature')}
            </Button>
          )}
        </div>
      </div>

      <Card className="overflow-hidden rounded-3xl">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border p-4">
          {[
            { key: 'all', label: tr('Semua', 'All'), count: counts.all },
            { key: 'open', label: tr('Perlu Tindakan', 'Action needed'), count: counts.open },
            { key: 'completed', label: tr('Selesai', 'Completed'), count: counts.completed },
            { key: 'declined', label: tr('Ditolak', 'Declined'), count: counts.declined },
          ].map((filter) => (
            <Button
              key={filter.key}
              type="button"
              size="sm"
              variant={statusFilter === filter.key ? 'default' : 'secondary'}
              onClick={() => setStatusFilter(filter.key)}
              className="h-7 rounded-full px-3 text-[10px] font-bold"
            >
              <span>{filter.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[9px] ${
                  statusFilter === filter.key ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-background text-foreground'
                }`}
              >
                {filter.count}
              </span>
            </Button>
          ))}
        </div>

        {loading ? (
          <div className="overflow-x-auto">
            <Table>
              <TableSkeleton rows={6} columns={6} />
            </Table>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-primary/10 text-primary">
              <PenLine size={24} />
            </div>
            <p className="mt-3 text-sm font-bold text-foreground">
              {statusFilter === 'all'
                ? tr('Belum ada pengajuan', 'No signing requests yet')
                : tr('Tidak ada pengajuan di filter ini', 'No requests in this filter')}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {statusFilter === 'all'
                ? tr(
                    'Unggah dokumen pertama untuk mulai meminta tanda tangan.',
                    'Upload your first document to start collecting signatures.'
                  )
                : tr('Coba pilih filter lain.', 'Try a different filter.')}
            </p>
            {canCreate && statusFilter === 'all' && (
              <Button type="button" onClick={openCreate} className="mt-4">
                <Plus size={14} /> {tr('Minta Tanda Tangan', 'Request Signature')}
              </Button>
            )}
          </div>
        ) : (
          <>
            <CardContent className="hidden p-0 overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-5">{tr('Karyawan', 'Employee')}</TableHead>
                    <TableHead className="px-3">{tr('Dokumen', 'Document')}</TableHead>
                    <TableHead className="px-3">{tr('Penandatangan', 'Signers')}</TableHead>
                    <TableHead className="px-3">{tr('Batas Waktu', 'Due')}</TableHead>
                    <TableHead className="px-3 text-center">Status</TableHead>
                    <TableHead className="px-5 text-right">{tr('Aksi', 'Action')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((row) => {
                    const progress = progressOf(row);
                    return (
                      <TableRow
                        key={row.id}
                        className="cursor-pointer"
                        onClick={() => openDetailSynced(row.id)}
                      >
                        <TableCell className="px-5">
                          <div className="font-semibold text-foreground">{row.employee_name || row.employee_id}</div>
                          <div className="text-[10px] text-muted-foreground">{row.employee_nik || ''}</div>
                        </TableCell>
                        <TableCell className="px-3">
                          <div className="flex items-center gap-2">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                              <FileText size={12} />
                            </span>
                            <span className="font-medium text-foreground">{documentLabel(row)}</span>
                          </div>
                        </TableCell>
                        <TableCell className="px-3">
                          {progress.total === 0 ? (
                            <span className="text-muted-foreground">-</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                                <div
                                  className={`h-full rounded-full ${progress.complete ? 'bg-emerald-500' : 'bg-primary'}`}
                                  style={{ width: `${(progress.signed / progress.total) * 100}%` }}
                                />
                              </div>
                              <span className="whitespace-nowrap text-[10px] font-semibold text-muted-foreground">
                                {progress.signed}/{progress.total}
                              </span>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-3">
                          {row.due_at ? (
                            <span className={isOverdue(row) ? 'font-semibold text-destructive' : 'text-muted-foreground'}>
                              {formatDate(row.due_at)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell className="px-3 text-center">
                          <Badge variant={STATUS_BADGE_VARIANT[row.status] || 'secondary'}>
                            {statusLabel(row.status)}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-5 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2.5 text-[11px] text-primary"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDetailSynced(row.id);
                            }}
                          >
                            {tr('Detail', 'Detail')}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>

            <div className="divide-y divide-border md:hidden">
              {filtered.map((row) => {
                const progress = progressOf(row);
                return (
                  <div key={row.id} className="space-y-2 p-4 active:bg-muted/30" onClick={() => openDetailSynced(row.id)}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-foreground">
                          {row.employee_name || row.employee_id}
                        </div>
                        <div className="truncate text-[11px] text-muted-foreground">{documentLabel(row)}</div>
                      </div>
                      <Badge variant={STATUS_BADGE_VARIANT[row.status] || 'secondary'} className="shrink-0">
                        {statusLabel(row.status)}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                      {progress.total > 0 && (
                        <span className="font-bold text-foreground">
                          {progress.signed}/{progress.total} {tr('tanda tangan', 'signed')}
                        </span>
                      )}
                      {row.due_at && (
                        <span
                          className={`inline-flex items-center gap-1 ${isOverdue(row) ? 'font-bold text-destructive' : ''}`}
                        >
                          <Clock size={11} /> {formatDate(row.due_at)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

      {/* CREATE REQUEST WIZARD */}
      <Dialog open={showCreate} onOpenChange={(open) => !open && closeCreate()}>
        <DialogContent className="max-h-[92vh] max-w-3xl p-0">
          <DialogHeader className="px-5 py-4 pr-10">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <PenLine size={18} />
              </div>
              <div>
                <DialogTitle className="text-base">
                  {tr(WIZARD_STEPS[step].id, WIZARD_STEPS[step].en)}
                </DialogTitle>
                <DialogDescription className="text-[11px]">
                  {tr(
                    `Langkah ${step + 1} dari ${WIZARD_STEPS.length}`,
                    `Step ${step + 1} of ${WIZARD_STEPS.length}`
                  )}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Progress rail — clickable back to any step already reached. */}
          <div className="flex shrink-0 items-center gap-1 border-b border-border/60 px-5 py-2.5">
            {WIZARD_STEPS.map((item, index) => (
              <Button
                key={item.en}
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (index <= step) setStep(index);
                }}
                disabled={index > step}
                className="h-auto flex-1 justify-start gap-1.5 px-1 py-0.5 hover:bg-transparent"
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-black transition ${
                    index === step
                      ? 'bg-primary text-primary-foreground'
                      : index < step
                        ? 'bg-emerald-500 text-white'
                        : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {index < step ? <Check size={10} /> : index + 1}
                </span>
                <span
                  className={`hidden truncate text-[10px] font-bold sm:block ${
                    index === step ? 'text-foreground' : 'text-muted-foreground'
                  }`}
                >
                  {tr(item.shortId, item.shortEn)}
                </span>
                {index < WIZARD_STEPS.length - 1 && (
                  <span className="h-px flex-1 bg-border" />
                )}
              </Button>
            ))}
          </div>

          <form onSubmit={handleCreate} className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
              {/* STEP 1 — who signs */}
              {step === 0 && (
                <div className="space-y-4 text-xs">
                  <div>
                    <Label className="mb-1.5 block font-semibold text-foreground">
                      {tr('Dokumen ini untuk siapa?', 'Who is this document for?')}{' '}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={employeeId || '__none__'}
                      onValueChange={(v) => setEmployeeId(v === '__none__' ? '' : v)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">{tr('Pilih karyawan', 'Select employee')}</SelectItem>
                        {employees.map((emp) => (
                          <SelectItem key={emp.id} value={emp.id}>
                            {emp.full_name} ({emp.nik})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {tr('Siapa saja yang menandatangani?', 'Who has to sign?')}
                      </span>
                      <Button type="button" variant="secondary" size="sm" onClick={addSigner} className="h-7 px-2 text-[10px]">
                        <Plus size={11} /> {tr('Tambah', 'Add')}
                      </Button>
                    </div>

                    <div className="space-y-2">
                      {signers.map((signer, index) => (
                        <SignerCard
                          key={signer.id}
                          signer={signer}
                          employees={employees}
                          canRemove={signers.length > 1}
                          tr={tr}
                          onChangeRole={(role) => changeSignerRole(index, role)}
                          onPickEmployee={(id) => pickDirectoryEmployee(index, id)}
                          onSetGuest={() =>
                            updateSigner(index, { kind: 'guest', employeeId: undefined, name: '', email: '' })
                          }
                          onPatch={(patch) => updateSigner(index, patch)}
                          onRemove={() => removeSigner(index)}
                        />
                      ))}

                      {duplicateRoles.length > 0 && (
                        <p className="flex items-start gap-1.5 text-[10px] font-medium leading-relaxed text-destructive">
                          <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                          {tr(
                            `Peran harus unik. Duplikat: ${duplicateRoles.join(', ')}.`,
                            `Roles must be unique. Duplicate: ${duplicateRoles.join(', ')}.`
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2 — what is being signed */}
              {step === 1 && (
                <div className="space-y-4 text-xs">
                  <div>
                    <Label className="mb-1.5 block font-semibold text-foreground">
                      {tr('Jenis Dokumen', 'Document Type')}
                    </Label>
                    <Select value={templateCode} onValueChange={setTemplateCode}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {WORKFLOW_OPTIONS.map((option) => (
                          <SelectItem key={option.code} value={option.code}>
                            {tr(option.id, option.en)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {!oneOff.file ? (
                    <label
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => {
                        event.preventDefault();
                        handleFile(event.dataTransfer.files?.[0] || null);
                      }}
                      className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-muted/30 px-6 py-12 text-center transition hover:border-primary hover:bg-primary/5"
                    >
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-card text-primary shadow-sm">
                        <Upload size={20} />
                      </div>
                      <span className="mt-3 text-sm font-bold text-foreground">
                        {tr('Unggah dokumen PDF', 'Upload a PDF document')}
                      </span>
                      <span className="mt-1 text-[11px] text-muted-foreground">
                        {tr(
                          'Tarik file ke sini atau klik untuk memilih. Maks. 15 MB.',
                          'Drag a file here or click to choose. Max 15 MB.'
                        )}
                      </span>
                      <input
                        type="file"
                        accept=".pdf"
                        className="hidden"
                        onChange={(event) => handleFile(event.target.files?.[0] || null)}
                      />
                    </label>
                  ) : (
                    <div className="flex items-center gap-3 rounded-2xl border border-border bg-muted/30 p-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card text-destructive shadow-sm">
                        <FileText size={16} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-foreground">{oneOff.file.name}</div>
                        <div className="text-[10px] text-muted-foreground">{formatBytes(oneOff.file.size)}</div>
                      </div>
                      <Button asChild variant="outline" size="sm" className="h-7 px-2.5 text-[10px]">
                        <label className="cursor-pointer">
                          {tr('Ganti', 'Change')}
                          <input
                            type="file"
                            accept=".pdf"
                            className="hidden"
                            onChange={(event) => handleFile(event.target.files?.[0] || null)}
                          />
                        </label>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleFile(null)}
                        className="h-7 w-7 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        aria-label={tr('Hapus file', 'Remove file')}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 3 — where the signatures go */}
              {step === 2 && (
                <div className="space-y-3">
                  <SigningFieldPlacer
                    file={oneOff.file}
                    fields={oneOff.fields}
                    roles={signers.map((s) => s.role.trim()).filter(Boolean)}
                    onChange={(fields) => setOneOff({ ...oneOff, fields })}
                  />
                </div>
              )}

              {/* STEP 4 — review and send */}
              {step === 3 && (
                <div className="space-y-4 text-xs">
                  <div className="rounded-xl border border-border bg-card p-3">
                    <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      <Users size={12} /> {tr('Penandatangan', 'Signers')}
                    </div>
                    <div className="space-y-1">
                      {signers.map((signer) => (
                        <div key={signer.id} className="flex items-baseline gap-2">
                          <Badge variant="secondary" className="w-16 shrink-0 justify-center text-[9px]">
                            {signer.role || '—'}
                          </Badge>
                          <span className="min-w-0 flex-1 truncate font-semibold text-foreground">
                            {signer.name || '—'}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[10px] text-muted-foreground">
                            {signer.email || '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-card p-3">
                    <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      <FileText size={12} /> {tr('Dokumen', 'Document')}
                    </div>
                    <div className="truncate font-semibold text-foreground">
                      {oneOff.name || documentLabel({ template_code: templateCode })}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      {oneOff.file?.name} · {oneOff.fields.length} {tr('field', 'fields')}
                    </div>
                  </div>

                  <div>
                    <Label className="mb-1.5 block font-semibold text-foreground">{tr('Batas Waktu', 'Due Date')}</Label>
                    <DatePicker value={dueAt} onChange={setDueAt} />
                  </div>

                  <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-3">
                    <div>
                      <span className="block font-semibold text-foreground">
                        {tr('Kirim email tanda tangan', 'Send signing emails')}
                      </span>
                      <span className="block text-[10px] text-muted-foreground">
                        {tr(
                          'Penandatangan menerima tautan dari email openHR.',
                          'Signers receive the link from openHR email.'
                        )}
                      </span>
                    </div>
                    <Switch checked={sendEmail} onCheckedChange={setSendEmail} />
                  </div>

                  <details className="rounded-xl border border-border bg-card p-2.5">
                    <summary className="cursor-pointer text-[11px] font-semibold text-muted-foreground">
                      {tr('Isian otomatis (opsional)', 'Prefill values (optional)')}
                    </summary>
                    <Textarea
                      rows={3}
                      value={prefill}
                      onChange={(e) => setPrefill(e.target.value)}
                      placeholder='{"Position":"Engineer","Start Date":"2026-12-01"}'
                      className="mt-2 font-mono text-[10px]"
                    />
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {tr(
                        'Pasangan nama field dan nilai dalam format JSON.',
                        'Field name and value pairs in JSON format.'
                      )}
                    </p>
                  </details>
                </div>
              )}
            </div>

            {/* Footer — readiness checklist plus the primary action. */}
            <DialogFooter className="shrink-0 flex-wrap justify-between gap-3 bg-muted/30 px-5 py-3 sm:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-[10px]">
                {stepProblems[step].length > 0 ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-muted-foreground">
                    <span className="h-2.5 w-2.5 rounded-full border border-current" />
                    {stepProblems[step][0]}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                    <Check size={11} /> {tr('Siap', 'Ready')}
                  </span>
                )}
              </div>

              <div className="ml-auto flex items-center gap-2">
                <Button type="button" variant="outline" onClick={step === 0 ? closeCreate : goBack}>
                  {step === 0 ? tr('Batal', 'Cancel') : tr('Kembali', 'Back')}
                </Button>
                {step < WIZARD_STEPS.length - 1 ? (
                  <Button type="button" onClick={goNext}>
                    {tr('Lanjut', 'Next')} <ChevronRight size={13} />
                  </Button>
                ) : (
                  <Button type="submit" disabled={!canSubmit}>
                    <Send size={13} />
                    {submitting ? tr('Mengirim...', 'Sending...') : tr('Kirim', 'Send')}
                  </Button>
                )}
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DETAIL MODAL */}
      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-h-[92vh] max-w-lg p-0">
          {detail && (
            <>
              <DialogHeader className="p-5 pr-10">
                <DialogTitle className="truncate text-base">
                  {documentLabel(detail.signingRequest)}
                </DialogTitle>
                <DialogDescription className="truncate text-[11px]">
                  {detail.signingRequest.employee?.full_name || detail.signingRequest.employee_id}
                </DialogDescription>
              </DialogHeader>

              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={STATUS_BADGE_VARIANT[detail.signingRequest.status] || 'secondary'}>
                    {statusLabel(detail.signingRequest.status)}
                  </Badge>
                  {detail.signingRequest.due_at && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                      <Clock size={11} /> {tr('Batas', 'Due')} {formatDate(detail.signingRequest.due_at)}
                    </span>
                  )}
                </div>

                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    <Users size={12} /> {tr('Penandatangan', 'Signers')}
                  </div>
                  <div className="space-y-2">
                    {(detail.signers || []).map((signer: any) => (
                      <div key={signer.id} className="rounded-xl border border-border bg-card p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-foreground">
                              {signer.name} <span className="font-normal text-muted-foreground">({signer.role})</span>
                            </div>
                            <div className="truncate text-[10px] text-muted-foreground">{signer.email}</div>
                          </div>
                          <Badge
                            variant={
                              signer.status === 'completed'
                                ? 'success'
                                : signer.status === 'declined'
                                  ? 'destructive'
                                  : signer.status === 'opened'
                                    ? 'info'
                                    : 'secondary'
                            }
                            className="shrink-0"
                          >
                            {SIGNER_STATUS_LABELS[signer.status]
                              ? tr(SIGNER_STATUS_LABELS[signer.status].id, SIGNER_STATUS_LABELS[signer.status].en)
                              : signer.status}
                          </Badge>
                        </div>
                        {signer.signing_url && signer.status !== 'completed' && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              setSigningFrame({
                                url: signer.signing_url,
                                title: `${signer.name} · ${signer.role}`,
                              })
                            }
                            className="mt-2 h-7 px-2 text-[10px] text-primary"
                          >
                            <PenLine size={11} /> {tr('Tanda tangani', 'Sign')}
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    <FileText size={12} /> {tr('Dokumen Tersimpan', 'Stored Documents')}
                  </div>
                  {(detail.documents || []).length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border p-3 text-[11px] leading-relaxed text-muted-foreground">
                      {tr(
                        'Dokumen tersedia setelah semua pihak menandatangani.',
                        'Documents become available once everyone signs.'
                      )}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {detail.documents.map((doc: any) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-[11px] font-bold text-foreground">{doc.kind}</div>
                            <div className="truncate font-mono text-[9px] text-muted-foreground">
                              {doc.byteSize ? formatBytes(doc.byteSize) : ''}
                              {doc.sha256 ? ` · ${doc.sha256.slice(0, 12)}…` : ''}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => handleDownload({ ...doc, signingRequestId: detail.signingRequest.id })}
                            className="h-7 shrink-0 px-2 text-[10px]"
                          >
                            <Download size={11} /> {tr('Unduh', 'Download')}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {detail.signingRequest.last_error && (
                  <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-2.5 text-[10px] font-medium text-destructive">
                    {detail.signingRequest.last_error}
                  </p>
                )}
              </div>

              <DialogFooter className="shrink-0 flex-wrap justify-between gap-2 bg-muted/30 px-5 py-3 sm:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  {detail.signingRequest.docuseal_submission_id && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => syncRequest(detail.signingRequest.id, false)}
                      disabled={syncing}
                      className="h-7 px-2.5 text-[11px]"
                      title={tr('Ambil status terbaru dari DocuSeal', 'Pull the latest status from DocuSeal')}
                    >
                      <RefreshCw size={11} className={syncing ? 'animate-spin' : ''} />
                      {syncing ? tr('Menyinkron...', 'Syncing...') : tr('Sinkronkan', 'Sync')}
                    </Button>
                  )}
                  {OPEN_STATUSES.includes(detail.signingRequest.status) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleResend(detail.signingRequest)}
                      className="h-7 px-2.5 text-[11px]"
                    >
                      {tr('Kirim Ulang', 'Resend')}
                    </Button>
                  )}
                  {OPEN_STATUSES.includes(detail.signingRequest.status) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openSupersedeDialog(detail.signingRequest)}
                      className="h-7 px-2.5 text-[11px]"
                    >
                      {tr('Gantikan', 'Supersede')}
                    </Button>
                  )}
                  {(() => {
                    const status = detail.signingRequest.status;
                    const isEvidence = status === 'completed' || status === 'partially_signed';
                    // Signed requests are evidence: only an HR admin may destroy them.
                    if (isEvidence && !isOwnerAdmin) return null;
                    return (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteRequest(detail.signingRequest, isEvidence)}
                        className="h-7 px-2.5 text-[11px] border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        title={
                          isEvidence
                            ? tr(
                                'Hapus permanen termasuk dokumen bertanda tangan',
                                'Permanently delete including signed documents'
                              )
                            : tr(
                                'Hanya untuk pengajuan yang belum ditandatangani',
                                'Only for requests that have not been signed'
                              )
                        }
                      >
                        <Trash2 size={11} /> {tr('Hapus', 'Delete')}
                      </Button>
                    );
                  })()}
                </div>
                <Button type="button" size="sm" onClick={() => setDetail(null)}>
                  {tr('Tutup', 'Close')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* SUPERSEDE REASON MODAL */}
      <Dialog open={Boolean(supersedeTarget)} onOpenChange={(open) => !open && setSupersedeTarget(null)}>
        <DialogContent className="max-w-md p-0">
          <DialogHeader>
            <DialogTitle>{tr('Gantikan Pengajuan', 'Supersede Request')}</DialogTitle>
            <DialogDescription>
              {tr('Masukkan alasan penggantian pengajuan ini (wajib).', 'Enter the reason for replacing this request (required).')}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmSupersede}>
            <div className="p-5">
              <Textarea
                rows={3}
                required
                value={supersedeReason}
                onChange={(e) => setSupersedeReason(e.target.value)}
                placeholder={tr('Alasan penggantian...', 'Reason for replacing...')}
              />
            </div>
            <DialogFooter className="bg-muted/30">
              <Button type="button" variant="outline" onClick={() => setSupersedeTarget(null)}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit" disabled={superseding || !supersedeReason.trim()}>
                {superseding ? tr('Menyimpan...', 'Saving...') : tr('Tandai Digantikan', 'Mark Superseded')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* SIGNING FRAME — DocuSeal is framed directly so the signer can sign without leaving the HR app. */}
      <Dialog open={Boolean(signingFrame)} onOpenChange={(open) => !open && closeSigningFrame()}>
        <DialogContent className="h-[88vh] max-w-3xl p-0">
          {signingFrame && (
            <>
              <DialogHeader className="px-5 py-3 pr-16">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <PenLine size={16} />
                    </div>
                    <div className="min-w-0">
                      <DialogTitle className="truncate text-sm">
                        {tr('Tanda Tangan Dokumen', 'Sign Document')}
                      </DialogTitle>
                      <DialogDescription className="truncate text-[11px]">
                        {signingFrame.title}
                      </DialogDescription>
                    </div>
                  </div>
                  <Button asChild variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                    <a
                      href={signingFrame.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      title={tr('Buka di tab baru', 'Open in new tab')}
                    >
                      <ExternalLink size={16} />
                    </a>
                  </Button>
                </div>
              </DialogHeader>

              <iframe
                src={signingFrame.url}
                title={signingFrame.title}
                className="min-h-0 flex-1 border-0 bg-white"
                allow="camera; microphone; clipboard-write"
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
