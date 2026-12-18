import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Copy, ExternalLink, FileDown, FileText, Link2, Loader2, Mail, PenTool, Save, Send, UserCheck, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE, apiFetch, getToken } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useCompany } from '@/context/CompanyContext';
import { confirmAction } from '@/components/ui/confirm-dialog';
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { RefOption } from './types';

interface InviteFile {
  id: string;
  doc_type: string;
  file_name: string;
  file_size: number;
}

interface InviteReviewDraft {
  job_title?: string;
  department_id?: string;
  branch_id?: string;
  employment_status?: string;
  join_date?: string;
  base_salary?: string;
  working_hours?: string;
  agreement_no?: string;
  job_scope?: string;
  extra_notes?: string;
  save_letter?: boolean;
  letter_doc?: OfferLetterDoc | null;
}

interface InviteSignRequest {
  id: string;
  token: string;
  company_token?: string | null;
  title: string;
  status: 'pending' | 'partially_signed' | 'signed' | 'cancelled';
  signer_name?: string | null;
  signer_email?: string | null;
  signed_by_name?: string | null;
  signed_at?: string | null;
  company_signer_name?: string | null;
  company_signer_title?: string | null;
  company_signer_email?: string | null;
  company_signed_by_name?: string | null;
  company_signed_at?: string | null;
  expires_at: string;
  link: string;
  company_link?: string | null;
}

interface Invite {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  status: 'pending' | 'submitted' | 'converted' | 'cancelled';
  expires_at: string;
  submitted_at: string | null;
  employee_id: string | null;
  link: string;
  expired: boolean;
  data: Record<string, string> | null;
  review_draft?: InviteReviewDraft | null;
  sign_request?: InviteSignRequest | null;
  files: InviteFile[];
  created_at: string;
}

interface Props {
  departments: RefOption[];
  branches: RefOption[];
  onConverted: () => void;
}

const today = () => new Date().toISOString().slice(0, 10);

export const OnboardingInvitesSection: React.FC<Props> = ({ departments, branches, onConverted }) => {
  const { user } = useAuth();
  const { tr } = useLanguage();
  const { company, companyName, documentLogoUrl, hasCustomDocumentLogo } = useCompany();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [savedTemplate, setSavedTemplate] = useState<OfferLetterDoc | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);

  // create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cTitle, setCTitle] = useState('');
  const [cSend, setCSend] = useState(true);
  const [creating, setCreating] = useState(false);

  // review / convert dialog
  const [review, setReview] = useState<Invite | null>(null);
  const [rTab, setRTab] = useState<'details' | 'letter'>('details');
  const [rTitle, setRTitle] = useState('');
  const [rDept, setRDept] = useState('__none__');
  const [rBranch, setRBranch] = useState('__none__');
  const [rStatus, setRStatus] = useState('probation');
  const [rJoin, setRJoin] = useState(today());
  const [rSalary, setRSalary] = useState('');
  const [rHours, setRHours] = useState('Monday to Friday: 08:30 to 17:30 hour');
  const [rAgreementNo, setRAgreementNo] = useState('');
  const [rScope, setRScope] = useState('');
  const [rNotes, setRNotes] = useState('');
  const [rSaveLetter, setRSaveLetter] = useState(true);
  const [rLetterDoc, setRLetterDoc] = useState<OfferLetterDoc | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [downloadingOffer, setDownloadingOffer] = useState(false);
  const [sendingSign, setSendingSign] = useState(false);
  const [resendingSign, setResendingSign] = useState(false);
  const [converting, setConverting] = useState(false);

  // Send for signature modal (Director/Manager + New Hire)
  const [signModalOpen, setSignModalOpen] = useState(false);
  const [sIncludeDirector, setSIncludeDirector] = useState(true);
  const [sDirectorName, setSDirectorName] = useState('');
  const [sDirectorTitle, setSDirectorTitle] = useState('Director');
  const [sDirectorEmail, setSDirectorEmail] = useState('');
  const [sEmpName, setSEmpName] = useState('');
  const [sEmpEmail, setSEmpEmail] = useState('');
  const [sSendEmail, setSSendEmail] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch('/recruitment/invites');
      setInvites(res.invites || []);
    } catch {
      // keep silent; section is secondary to the main tab
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setCName('');
    setCEmail('');
    setCPhone('');
    setCTitle('');
    setCSend(true);
    setCreateOpen(true);
  };

  const copyLink = (inv: Invite) => {
    navigator.clipboard?.writeText(inv.link);
    toast.success(tr('Tautan formulir disalin.', 'Form link copied.'));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await apiFetch('/recruitment/invites', {
        method: 'POST',
        body: JSON.stringify({
          full_name: cName.trim(),
          email: cEmail.trim(),
          phone: cPhone.trim(),
          job_title: cTitle.trim(),
          send_email: cSend,
        }),
      });
      navigator.clipboard?.writeText(res.link);
      toast.success(
        res.email_queued
          ? tr('Formulir dikirim ke email. Tautan juga disalin.', 'Form emailed. Link copied too.')
          : tr('Tautan formulir dibuat & disalin.', 'Form link created & copied.')
      );
      setCreateOpen(false);
      await load();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleResend = async (inv: Invite) => {
    try {
      await apiFetch(`/recruitment/invites/${inv.id}/resend`, { method: 'POST' });
      toast.success(tr('Email dikirim ulang.', 'Email resent.'));
      await load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCancel = async (inv: Invite) => {
    const ok = await confirmAction({
      title: tr('Batalkan formulir?', 'Cancel form?'),
      description: tr(
        `Tautan untuk ${inv.full_name} tidak akan bisa dibuka lagi.`,
        `The link for ${inv.full_name} will stop working.`
      ),
      confirmLabel: tr('Batalkan Formulir', 'Cancel Form'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/recruitment/invites/${inv.id}`, { method: 'DELETE' });
      toast.success(tr('Formulir dibatalkan.', 'Form cancelled.'));
      await load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const buildReviewOfferData = (inv: Invite, overrides?: Partial<OfferLetterData>): OfferLetterData => {
    const data = inv.data || {};
    const scopeLines =
      overrides?.jobScope ??
      rScope
        .split(/\r?\n/)
        .map((s) => s.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '').trim())
        .filter(Boolean);
    return {
      companyName: company?.name || companyName || 'Company',
      logoUrl: documentLogoUrl || null,
      hasCustomDocumentLogo,
      agreementNo: (overrides?.agreementNo ?? rAgreementNo).trim() || 'OFF-001',
      offerDate: today(),
      candidateName: data.full_name || inv.full_name,
      icNumber: data.ktp_number || data.passport_number || '',
      address: data.address || '',
      jobTitle: (overrides?.jobTitle ?? rTitle).trim() || inv.job_title || '',
      startDate: overrides?.startDate ?? (rJoin || today()),
      monthlySalary: overrides?.monthlySalary ?? (Number(rSalary || 0) || 0),
      workingHours: (overrides?.workingHours ?? rHours).trim(),
      jobScope: scopeLines,
      extraNotes: (overrides?.extraNotes ?? rNotes).trim() || undefined,
    };
  };

  const syncReviewLetter = (patch: Partial<OfferLetterData>) => {
    if (!review) return;
    const nextData = buildReviewOfferData(review, patch);
    setRLetterDoc((prev) => (prev ? syncOfferLetterFields(prev, nextData) : buildDefaultOfferLetter(nextData)));
  };

  const openReview = (inv: Invite) => {
    const ym = new Date().toISOString().slice(2, 7).replace('-', '');
    const draft = inv.review_draft || null;
    const initAgreement = draft?.agreement_no || `OFF-${ym}-${String(Math.floor(Math.random() * 90) + 10)}`;
    const initTitle = draft?.job_title ?? inv.job_title ?? '';
    const initJoin = draft?.join_date || today();
    const initHours = draft?.working_hours || 'Monday to Friday: 08:30 to 17:30 hour';
    const initSalary = draft?.base_salary ?? '';
    const initScope = draft?.job_scope ?? '';
    const initNotes = draft?.extra_notes ?? '';

    const baseData = buildReviewOfferData(inv, {
      agreementNo: initAgreement,
      jobTitle: initTitle,
      startDate: initJoin,
      monthlySalary: Number(initSalary || 0) || 0,
      workingHours: initHours,
      jobScope: initScope.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
      extraNotes: initNotes.trim() || undefined,
    });

    setReview(inv);
    setRTab('details');
    setRTitle(initTitle);
    setRDept(draft?.department_id || '__none__');
    setRBranch(draft?.branch_id || '__none__');
    setRStatus(draft?.employment_status || 'probation');
    setRJoin(initJoin);
    setRSalary(initSalary);
    setRAgreementNo(initAgreement);
    setRSaveLetter(draft?.save_letter !== undefined ? Boolean(draft.save_letter) : true);

    if (draft) {
      setRHours(initHours);
      setRScope(initScope);
      setRNotes(initNotes);
      if (draft.letter_doc) {
        setRLetterDoc({
          ...draft.letter_doc,
          logoUrl: documentLogoUrl || draft.letter_doc.logoUrl || null,
        });
      } else {
        setRLetterDoc(buildDefaultOfferLetter(baseData));
      }
      return;
    }

    const applyTpl = (tpl: OfferLetterDoc | null) => {
      if (tpl) {
        const defs = extractTemplateDefaults(tpl);
        const effHours = defs.workingHours || initHours;
        const effScope = defs.jobScopeText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        const effNotes = defs.extraNotes || '';
        setRHours(effHours);
        setRScope(defs.jobScopeText);
        setRNotes(effNotes);
        setRLetterDoc(
          applyCandidateToTemplate(tpl, {
            ...baseData,
            workingHours: effHours,
            jobScope: effScope,
            extraNotes: effNotes || undefined,
          })
        );
      } else {
        setRHours(initHours);
        setRScope('');
        setRNotes('');
        setRLetterDoc(buildDefaultOfferLetter(baseData));
      }
    };

    applyTpl(savedTemplate);

    apiFetch('/recruitment/offer-letter-template')
      .then((res: any) => {
        const tpl = (res?.template || null) as OfferLetterDoc | null;
        setSavedTemplate(tpl);
        if (tpl) applyTpl(tpl);
      })
      .catch(() => {});
  };

  const handleSaveDraft = async () => {
    if (!review) return;
    setSavingDraft(true);
    try {
      const draft: InviteReviewDraft = {
        job_title: rTitle.trim(),
        department_id: rDept,
        branch_id: rBranch,
        employment_status: rStatus,
        join_date: rJoin,
        base_salary: rSalary,
        working_hours: rHours,
        agreement_no: rAgreementNo,
        job_scope: rScope,
        extra_notes: rNotes,
        save_letter: rSaveLetter,
        letter_doc: rLetterDoc,
      };
      await apiFetch(`/recruitment/invites/${review.id}/draft`, {
        method: 'PUT',
        body: JSON.stringify({ draft }),
      });
      setInvites((prev) =>
        prev.map((item) =>
          item.id === review.id
            ? { ...item, job_title: rTitle.trim() || item.job_title, review_draft: draft }
            : item
        )
      );
      setReview((prev) =>
        prev ? { ...prev, job_title: rTitle.trim() || prev.job_title, review_draft: draft } : prev
      );
      toast.success(tr('Perubahan disimpan untuk kandidat ini.', 'Changes saved for this new hire.'));
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menyimpan perubahan.', 'Failed to save changes.'));
    } finally {
      setSavingDraft(false);
    }
  };

  const handleSaveTemplate = async () => {
    if (!rLetterDoc) return;
    setSavingTemplate(true);
    try {
      const res = await apiFetch('/recruitment/offer-letter-template', {
        method: 'PUT',
        body: JSON.stringify({ template: rLetterDoc }),
      });
      setSavedTemplate(res.template || rLetterDoc);
      toast.success(tr('Template Offer Letter disimpan untuk karyawan baru berikutnya.', 'Offer Letter template saved for future hires.'));
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menyimpan template.', 'Failed to save template.'));
    } finally {
      setSavingTemplate(false);
    }
  };

  const openFile = async (inv: Invite, f: InviteFile) => {
    try {
      const token = getToken();
      const res = await fetch(`${API_BASE}/recruitment/invites/${inv.id}/files/${f.id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(tr('Dokumen tidak ditemukan.', 'Document not found.'));
      window.open(URL.createObjectURL(await res.blob()), '_blank');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const downloadOfferLetter = async () => {
    if (!review?.data) return;
    setDownloadingOffer(true);
    try {
      const letter = rLetterDoc || buildDefaultOfferLetter(buildReviewOfferData(review));
      const doc = await renderOfferLetterPdf(letter);
      doc.save(`Offer_Letter_${String(review.full_name).replace(/\s+/g, '_')}.pdf`);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal membuat PDF Offer Letter.', 'Failed to generate Offer Letter PDF.'));
    } finally {
      setDownloadingOffer(false);
    }
  };

  const openSignModal = () => {
    if (!review) return;
    setSIncludeDirector(true);
    setSDirectorName(review.sign_request?.company_signer_name || user?.name || '');
    setSDirectorTitle(review.sign_request?.company_signer_title || 'Director');
    setSDirectorEmail(review.sign_request?.company_signer_email || user?.email || '');
    setSEmpName(review.data?.full_name || review.full_name || '');
    setSEmpEmail(review.email || review.data?.personal_email || '');
    setSSendEmail(true);
    setSignModalOpen(true);
  };

  const sendForSignature = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!review) return;
    if (!sEmpName.trim()) {
      toast.error(tr('Nama karyawan wajib diisi.', 'Employee name is required.'));
      return;
    }
    if (sIncludeDirector && !sDirectorName.trim()) {
      toast.error(tr('Nama Direktur / Manajer wajib diisi.', 'Director / Manager name is required.'));
      return;
    }
    setSendingSign(true);
    try {
      const letter = rLetterDoc || buildDefaultOfferLetter(buildReviewOfferData(review));
      const doc = await renderOfferLetterPdf(letter);
      const pdfBlob = doc.output('blob');
      const safeName = `Offer_Letter_${String(review.full_name || 'Candidate').replace(/\s+/g, '_')}.pdf`;
      const fd = new FormData();
      fd.append('file', new File([pdfBlob], safeName, { type: 'application/pdf' }));
      fd.append('title', `Offer Letter — ${review.full_name}${rTitle.trim() ? ` (${rTitle.trim()})` : ''}`);
      fd.append('signer_name', sEmpName.trim());
      if (sEmpEmail.trim()) fd.append('signer_email', sEmpEmail.trim());
      if (sIncludeDirector && sDirectorName.trim()) {
        fd.append('company_signer_name', sDirectorName.trim());
        fd.append('company_signer_title', sDirectorTitle.trim() || 'Director');
        if (sDirectorEmail.trim()) fd.append('company_signer_email', sDirectorEmail.trim());
      }
      fd.append('invite_id', review.id);
      fd.append('send_email', sSendEmail ? 'true' : 'false');

      const token = getToken();
      const res = await fetch(`${API_BASE}/simple-sign`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as any).error || tr('Gagal membuat tautan tanda tangan.', 'Failed to create signing link.'));

      const signLink = (data as any).link as string;
      const companyLink = (data as any).company_link as string | null;
      if (signLink) navigator.clipboard?.writeText(signLink);

      const newSignReq: InviteSignRequest = {
        id: (data as any).id,
        token: (data as any).token,
        company_token: (data as any).company_token || null,
        title: `Offer Letter — ${review.full_name}`,
        status: 'pending',
        signer_name: sEmpName.trim(),
        signer_email: sEmpEmail.trim() || null,
        company_signer_name: sIncludeDirector ? sDirectorName.trim() : null,
        company_signer_title: sIncludeDirector ? sDirectorTitle.trim() || 'Director' : null,
        company_signer_email: sIncludeDirector ? sDirectorEmail.trim() || null : null,
        expires_at: (data as any).expires_at,
        link: signLink,
        company_link: companyLink,
      };
      setReview((prev) => (prev ? { ...prev, sign_request: newSignReq } : prev));
      setInvites((prev) => prev.map((i) => (i.id === review.id ? { ...i, sign_request: newSignReq } : i)));
      setSignModalOpen(false);

      const emailedParts = [
        (data as any).company_email_sent ? tr('Direktur/Manajer', 'Director/Manager') : '',
        (data as any).employee_email_sent ? tr('Kandidat', 'New Hire') : '',
      ].filter(Boolean);

      toast.success(
        emailedParts.length > 0
          ? tr(
              `Tautan TTD dikirim via email ke ${emailedParts.join(' & ')}! Link juga tersedia di bawah.`,
              `Signing link emailed to ${emailedParts.join(' & ')}! Links are also ready to copy.`
            )
          : tr('Tautan tanda tangan dibuat! Salin link Direktur & Kandidat di bawah.', 'Signing links created! Copy Director & New Hire links below.')
      );
    } catch (err: any) {
      toast.error(err.message || tr('Gagal mengirim untuk tanda tangan.', 'Failed to send for signature.'));
    } finally {
      setSendingSign(false);
    }
  };

  const resendSignEmail = async (signId: string, target: 'employee' | 'company' | 'both') => {
    setResendingSign(true);
    try {
      const res = await apiFetch(`/simple-sign/${signId}/resend`, {
        method: 'POST',
        body: JSON.stringify({ target }),
      });
      if (res.email_sent) {
        toast.success(tr('Email tautan tanda tangan dikirim ulang.', 'Signing link email resent.'));
      } else {
        toast.error(tr('Email tidak terkirim. Pastikan alamat email & SMTP sudah diatur, atau salin link langsung.', 'Email could not be sent. Check email/SMTP settings or copy the link directly.'));
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setResendingSign(false);
    }
  };

  const downloadSignedPdf = async (signId: string, fullName: string) => {
    try {
      const token = getToken();
      const res = await fetch(`${API_BASE}/simple-sign/${signId}/signed-pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(tr('Gagal mengunduh PDF bertanda tangan.', 'Failed to download signed PDF.'));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Offer_Letter_${String(fullName).replace(/\s+/g, '_')}_Signed.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleConvert = async () => {
    if (!review) return;
    setConverting(true);
    try {
      const res = await apiFetch(`/recruitment/invites/${review.id}/convert`, {
        method: 'POST',
        body: JSON.stringify({
          job_title: rTitle.trim(),
          department_id: rDept === '__none__' ? undefined : rDept,
          branch_id: rBranch === '__none__' ? undefined : rBranch,
          employment_status: rStatus,
          join_date: rJoin,
          base_salary: Number(rSalary || 0) || 0,
        }),
      });

      let letterSaved = false;
      if (rSaveLetter && res.employee_id) {
        try {
          const letter = rLetterDoc || buildDefaultOfferLetter(buildReviewOfferData(review));
          const doc = await renderOfferLetterPdf(letter);
          const pdfBlob = doc.output('blob');
          const safeName = `Offer_Letter_${String(review.full_name || 'Employee').replace(/\s+/g, '_')}.pdf`;
          const fd = new FormData();
          fd.append('file', new File([pdfBlob], safeName, { type: 'application/pdf' }));
          const token = getToken();
          const upRes = await fetch(`${API_BASE}/recruitment/hires/${res.employee_id}/offer-letter`, {
            method: 'POST',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            body: fd,
          });
          letterSaved = upRes.ok;
        } catch {
          // Non-fatal: employee was already created
        }
      }

      toast.success(
        letterSaved
          ? tr(
              'Karyawan dibuat, Offer Letter disimpan ke dokumen karyawan & onboarding dimulai.',
              'Employee created, Offer Letter saved to employee documents & onboarding started.'
            )
          : tr('Karyawan dibuat & checklist onboarding dimulai.', 'Employee created & onboarding checklist started.')
      );
      setReview(null);
      await load();
      onConverted();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setConverting(false);
    }
  };

  const statusBadge = (inv: Invite) => {
    if (inv.status === 'converted') return <Badge variant="success" className="text-[10px]">{tr('Jadi Karyawan', 'Employee Created')}</Badge>;
    if (inv.status === 'cancelled') return <Badge variant="secondary" className="text-[10px]">{tr('Dibatalkan', 'Cancelled')}</Badge>;
    if (inv.expired) return <Badge variant="destructive" className="text-[10px]">{tr('Kedaluwarsa', 'Expired')}</Badge>;
    if (inv.status === 'submitted') return <Badge variant="warning" className="text-[10px]">{tr('Siap Ditinjau', 'Ready to Review')}</Badge>;
    return <Badge variant="outline" className="text-[10px]">{tr('Menunggu Diisi', 'Awaiting Response')}</Badge>;
  };

  const active = invites.filter((i) => i.status === 'pending' || i.status === 'submitted');
  const history = invites.filter((i) => i.status === 'converted' || i.status === 'cancelled');
  const visible = showHistory ? [...active, ...history] : active;
  const d = review?.data || {};

  const detail = (label: string, value?: string) => (
    <div className="min-w-0">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="truncate text-xs font-medium text-foreground">{value || '-'}</div>
    </div>
  );

  return (
    <>
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">{tr('Formulir Data Karyawan Baru', 'New Hire Details Forms')}</h3>
              <p className="text-xs text-muted-foreground">
                {tr(
                  'Kirim tautan unik agar karyawan baru mengisi data & dokumen sendiri sebelum kontrak dibuat.',
                  'Send a unique link so new hires fill in their own details & documents before the contract.'
                )}
              </p>
            </div>
            <Button type="button" size="sm" onClick={openCreate}>
              <UserPlus size={14} />
              <span>{tr('Kirim Formulir', 'Send Form')}</span>
            </Button>
          </div>

          {loading ? (
            <div className="flex justify-center py-4">
              <Loader2 size={16} className="animate-spin text-muted-foreground" />
            </div>
          ) : visible.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border py-5 text-center text-xs text-muted-foreground">
              {tr('Belum ada formulir aktif.', 'No active forms.')}
            </p>
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border">
              {visible.map((inv) => (
                <div key={inv.id} className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-foreground">{inv.full_name}</span>
                      {statusBadge(inv)}
                      {inv.sign_request?.status === 'signed' && (
                        <Badge variant="success" className="gap-1 text-[10px]">
                          <CheckCircle2 size={10} />
                          <span>{tr('TTD Lengkap', 'Fully Signed')}</span>
                        </Badge>
                      )}
                      {inv.sign_request?.status === 'partially_signed' && (
                        <Badge variant="warning" className="gap-1 text-[10px]">
                          <PenTool size={10} />
                          <span>{tr('1/2 TTD', '1/2 Signed')}</span>
                        </Badge>
                      )}
                      {inv.sign_request?.status === 'pending' && (
                        <Badge variant="info" className="gap-1 text-[10px]">
                          <PenTool size={10} />
                          <span>{tr('Menunggu TTD', 'Awaiting Sign')}</span>
                        </Badge>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {[inv.job_title, inv.email, `${tr('s/d', 'until')} ${inv.expires_at}`].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {(inv.sign_request?.status === 'signed' || inv.sign_request?.status === 'partially_signed') && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => downloadSignedPdf(inv.sign_request!.id, inv.full_name)}
                        title={tr('Unduh PDF Bertanda Tangan', 'Download Signed PDF')}
                      >
                        <FileDown size={13} />
                        <span>{tr('PDF TTD', 'Signed PDF')}</span>
                      </Button>
                    )}
                    {inv.sign_request && inv.sign_request.status !== 'signed' && inv.sign_request.company_link && !inv.sign_request.company_signed_at && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          navigator.clipboard?.writeText(inv.sign_request!.company_link!);
                          toast.success(tr('Link TTD Direktur/Manajer disalin.', 'Director/Manager signing link copied.'));
                        }}
                        title={tr('Salin link TTD Direktur/Manajer', 'Copy Director/Manager signing link')}
                      >
                        <PenTool size={13} />
                        <span>{tr('Link Direktur', 'Director Link')}</span>
                      </Button>
                    )}
                    {inv.sign_request && inv.sign_request.status !== 'signed' && !inv.sign_request.signed_at && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          navigator.clipboard?.writeText(inv.sign_request!.link);
                          toast.success(tr('Link TTD Kandidat disalin.', 'Candidate signing link copied.'));
                        }}
                        title={tr('Salin link TTD Kandidat', 'Copy Candidate signing link')}
                      >
                        <Copy size={13} />
                        <span>{tr('Link Kandidat', 'Candidate Link')}</span>
                      </Button>
                    )}
                    {inv.status === 'submitted' && !inv.expired && (
                      <Button type="button" size="sm" onClick={() => openReview(inv)}>
                        <UserCheck size={13} />
                        <span>{tr('Tinjau', 'Review')}</span>
                      </Button>
                    )}
                    {(inv.status === 'pending' || inv.status === 'submitted') && (
                      <>
                        <Button type="button" size="sm" variant="outline" onClick={() => copyLink(inv)} title={tr('Salin tautan', 'Copy link')}>
                          <Copy size={13} />
                        </Button>
                        {inv.email && (
                          <Button type="button" size="sm" variant="outline" onClick={() => handleResend(inv)} title={tr('Kirim ulang email', 'Resend email')}>
                            <Mail size={13} />
                          </Button>
                        )}
                        <Button type="button" size="sm" variant="outline" onClick={() => handleCancel(inv)} title={tr('Batalkan', 'Cancel')}>
                          <X size={13} />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              {showHistory
                ? tr('Sembunyikan riwayat', 'Hide history')
                : tr(`Tampilkan riwayat (${history.length})`, `Show history (${history.length})`)}
            </button>
          )}
        </CardContent>
      </Card>

      {/* Create */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleCreate} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{tr('Kirim Formulir Data', 'Send Details Form')}</DialogTitle>
              <DialogDescription>
                {tr(
                  'Karyawan baru akan menerima tautan pribadi untuk mengisi data diri dan mengunggah dokumen.',
                  'The new hire gets a private link to fill in their details and upload documents.'
                )}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 px-6">
              <div className="space-y-1.5">
                <Label>{tr('Nama', 'Name')} *</Label>
                <Input value={cName} onChange={(e) => setCName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>{tr('Posisi', 'Position')}</Label>
                <Input value={cTitle} onChange={(e) => setCTitle(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input type="email" value={cEmail} onChange={(e) => setCEmail(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>{tr('Telepon', 'Phone')}</Label>
                  <Input value={cPhone} onChange={(e) => setCPhone(e.target.value)} />
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                <span className="text-xs text-foreground">{tr('Kirim tautan lewat email', 'Email the link')}</span>
                <Switch checked={cSend && Boolean(cEmail.trim())} disabled={!cEmail.trim()} onCheckedChange={setCSend} />
              </div>
            </div>
            <DialogFooter className="px-6 pb-6">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit" disabled={creating || !cName.trim()}>
                {creating ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                <span>{tr('Buat Tautan', 'Create Link')}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Review & convert */}
      <Dialog open={Boolean(review)} onOpenChange={(o) => !o && setReview(null)}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
          {review && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle>{review.full_name}</DialogTitle>
                <DialogDescription>
                  {tr('Data yang diisi karyawan baru. Periksa, lalu buat karyawan.', 'Details submitted by the new hire. Review, then create the employee.')}
                </DialogDescription>
              </DialogHeader>

              <div className="px-6">
                <Tabs value={rTab} onValueChange={(v) => setRTab(v as 'details' | 'letter')}>
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="details" className="text-xs">
                      {tr('Data & Penempatan', 'Details & Employment')}
                    </TabsTrigger>
                    <TabsTrigger value="letter" className="text-xs">
                      {tr('Sesuaikan Offer Letter', 'Customize Offer Letter')}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {rTab === 'details' ? (
                <>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 px-6 sm:grid-cols-3">
                    {detail(tr('Nama Lengkap', 'Full Name'), d.full_name)}
                    {detail(tr('Kewarganegaraan', 'Nationality'), d.nationality)}
                    {detail(d.passport_number ? tr('No. Paspor', 'Passport No.') : tr('No. KTP', 'KTP No.'), d.ktp_number || d.passport_number)}
                    {detail('NPWP', d.npwp_number)}
                    {detail(tr('Tanggal Lahir', 'Date of Birth'), d.date_of_birth)}
                    {detail(tr('Tempat Lahir', 'Place of Birth'), d.place_of_birth)}
                    {detail(tr('Jenis Kelamin', 'Gender'), d.gender)}
                    {detail(tr('Status Pernikahan', 'Marital Status'), d.marital_status)}
                    {detail(tr('Tanggungan', 'Dependents'), d.dependents)}
                    {detail(tr('Telepon', 'Phone'), d.phone)}
                    {detail('Email', d.personal_email)}
                    {detail(tr('Bank', 'Bank'), [d.bank_name, d.bank_account_number].filter(Boolean).join(' · '))}
                    {detail(tr('Pemilik Rekening', 'Account Holder'), d.bank_account_holder)}
                    <div className="col-span-2 sm:col-span-3">{detail(tr('Alamat', 'Address'), d.address)}</div>
                  </div>

                  {review.files.length > 0 && (
                    <div className="flex flex-wrap gap-2 px-6">
                      {review.files.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => openFile(review, f)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/30 px-2.5 py-1 text-xs hover:bg-muted"
                        >
                          <FileText size={12} />
                          <span className="uppercase text-muted-foreground">{f.doc_type}</span>
                          <span className="max-w-[140px] truncate">{f.file_name}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="space-y-3 border-t border-border px-6 pt-4">
                    <p className="text-xs font-semibold text-foreground">{tr('Detail Pekerjaan & Surat Penawaran', 'Employment Details & Offer Letter')}</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>{tr('Posisi', 'Position')} *</Label>
                        <Input
                          value={rTitle}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRTitle(v);
                            syncReviewLetter({ jobTitle: v });
                          }}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>{tr('Status Kepegawaian', 'Employment Status')}</Label>
                        <Select value={rStatus} onValueChange={setRStatus}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="probation">Probation</SelectItem>
                            <SelectItem value="PKWT">PKWT</SelectItem>
                            <SelectItem value="PKWTT">PKWTT</SelectItem>
                            <SelectItem value="intern">{tr('Magang', 'Intern')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>{tr('Departemen', 'Department')}</Label>
                        <Select value={rDept} onValueChange={setRDept}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">{tr('Default', 'Default')}</SelectItem>
                            {departments.map((x) => (
                              <SelectItem key={x.id} value={x.id}>
                                {x.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>{tr('Cabang', 'Branch')}</Label>
                        <Select value={rBranch} onValueChange={setRBranch}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">{tr('Default', 'Default')}</SelectItem>
                            {branches.map((x) => (
                              <SelectItem key={x.id} value={x.id}>
                                {x.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>{tr('Tanggal Mulai', 'Start Date')}</Label>
                        <DatePicker
                          value={rJoin}
                          onChange={(v) => {
                            setRJoin(v);
                            syncReviewLetter({ startDate: v });
                          }}
                          placeholder={tr('Pilih tanggal', 'Pick date')}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>{tr('Gaji Pokok / bulan (Rp)', 'Monthly Base Salary (IDR)')}</Label>
                        <Input
                          type="number"
                          min={0}
                          value={rSalary}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRSalary(v);
                            syncReviewLetter({ monthlySalary: Number(v || 0) || 0 });
                          }}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>{tr('No. Perjanjian (Surat)', 'Agreement No. (Letter)')}</Label>
                        <Input
                          value={rAgreementNo}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRAgreementNo(v);
                            syncReviewLetter({ agreementNo: v });
                          }}
                          className="font-mono"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>{tr('Jam Kerja Resmi', 'Official Working Hours')}</Label>
                        <Input
                          value={rHours}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRHours(v);
                            syncReviewLetter({ workingHours: v });
                          }}
                        />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label>{tr('Tanggung Jawab Pekerjaan (satu per baris)', 'Job Responsibilities (one per line)')}</Label>
                        <Textarea
                          rows={2}
                          value={rScope}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRScope(v);
                            syncReviewLetter({
                              jobScope: v
                                .split(/\r?\n/)
                                .map((s) => s.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '').trim())
                                .filter(Boolean),
                            });
                          }}
                          placeholder={tr('Kosongkan untuk standar posisi, atau isi satu per baris...', 'Leave blank for default role scope, or enter one per line...')}
                        />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label>{tr('Ketentuan / Tunjangan Tambahan', 'Additional Terms / Benefits')}</Label>
                        <Textarea
                          rows={2}
                          value={rNotes}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRNotes(v);
                            syncReviewLetter({ extraNotes: v.trim() || undefined });
                          }}
                          placeholder={tr('Opsional: tunjangan, bonus, atau ketentuan khusus...', 'Optional: allowances, bonus, or special terms...')}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2">
                      <Label htmlFor="save-offer-to-emp" className="cursor-pointer text-xs font-normal text-foreground">
                        {tr('Simpan Offer Letter PDF ke dokumen karyawan', 'Save Offer Letter PDF to employee documents')}
                      </Label>
                      <Switch id="save-offer-to-emp" checked={rSaveLetter} onCheckedChange={setRSaveLetter} />
                    </div>

                    {review.sign_request && (
                      <div className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground">
                            {tr('Status Tanda Tangan Elektronik', 'Electronic Signature Status')}
                          </span>
                          {review.sign_request.status === 'signed' ? (
                            <Badge variant="success" className="text-[10px]">{tr('Lengkap', 'Fully Signed')}</Badge>
                          ) : review.sign_request.status === 'partially_signed' ? (
                            <Badge variant="warning" className="text-[10px]">{tr('1/2 Ditandatangani', '1/2 Signed')}</Badge>
                          ) : (
                            <Badge variant="info" className="text-[10px]">{tr('Menunggu TTD', 'Pending')}</Badge>
                          )}
                        </div>

                        {review.sign_request.company_link && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
                            <div className="min-w-0">
                              <div className="font-medium text-foreground">
                                {review.sign_request.company_signer_name || tr('Direktur / Manajer', 'Director / Manager')}{' '}
                                <span className="text-muted-foreground">({review.sign_request.company_signer_title || 'Director'})</span>
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {review.sign_request.company_signed_at
                                  ? `${tr('Sudah TTD', 'Signed')} · ${new Date(review.sign_request.company_signed_at).toLocaleString()}`
                                  : tr('Belum ditandatangani', 'Awaiting signature')}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {!review.sign_request.company_signed_at && (
                                <>
                                  <Button asChild type="button" size="sm" variant="outline" className="h-7 px-2 text-xs">
                                    <a href={review.sign_request.company_link} target="_blank" rel="noopener noreferrer">
                                      <ExternalLink size={12} />
                                      <span>{tr('TTD Sekarang', 'Sign Now')}</span>
                                    </a>
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(review.sign_request!.company_link!);
                                      toast.success(tr('Link Direktur disalin.', 'Director link copied.'));
                                    }}
                                  >
                                    <Copy size={12} />
                                  </Button>
                                  {review.sign_request.company_signer_email && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      className="h-7 px-2 text-xs"
                                      disabled={resendingSign}
                                      onClick={() => resendSignEmail(review.sign_request!.id, 'company')}
                                      title={tr('Kirim ulang email ke Direktur', 'Resend email to Director')}
                                    >
                                      <Mail size={12} />
                                    </Button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-medium text-foreground">
                              {review.sign_request.signer_name || review.full_name}{' '}
                              <span className="text-muted-foreground">({tr('Kandidat', 'New Hire')})</span>
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {review.sign_request.signed_at
                                ? `${tr('Sudah TTD', 'Signed')} · ${new Date(review.sign_request.signed_at).toLocaleString()}`
                                : tr('Belum ditandatangani', 'Awaiting signature')}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {!review.sign_request.signed_at && (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-xs"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(review.sign_request!.link);
                                    toast.success(tr('Link Kandidat disalin.', 'Candidate link copied.'));
                                  }}
                                >
                                  <Copy size={12} />
                                  <span>{tr('Salin Link', 'Copy Link')}</span>
                                </Button>
                                {review.sign_request.signer_email && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 px-2 text-xs"
                                    disabled={resendingSign}
                                    onClick={() => resendSignEmail(review.sign_request!.id, 'employee')}
                                    title={tr('Kirim ulang email ke Kandidat', 'Resend email to Candidate')}
                                  >
                                    <Mail size={12} />
                                  </Button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="px-6">
                  {rLetterDoc && (
                    <OfferLetterEditor
                      value={rLetterDoc}
                      onChange={setRLetterDoc}
                      onReset={() => setRLetterDoc(buildDefaultOfferLetter(buildReviewOfferData(review)))}
                      onSaveTemplate={handleSaveTemplate}
                      savingTemplate={savingTemplate}
                    />
                  )}
                </div>
              )}

              <DialogFooter className="flex-wrap gap-2 px-6 pb-6">
                <Button type="button" variant="outline" onClick={handleSaveDraft} disabled={savingDraft || converting}>
                  {savingDraft ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>{tr('Simpan', 'Save')}</span>
                </Button>
                <Button type="button" variant="outline" onClick={downloadOfferLetter} disabled={!rTitle.trim() || downloadingOffer}>
                  {downloadingOffer ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
                  <span>{tr('Unduh PDF', 'Download PDF')}</span>
                </Button>
                {review.sign_request?.status === 'signed' ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => downloadSignedPdf(review.sign_request!.id, review.full_name)}
                  >
                    <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400" />
                    <span>{tr('Unduh PDF Tertanda Tangan', 'Download Signed PDF')}</span>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={openSignModal}
                    disabled={!rTitle.trim() || sendingSign}
                  >
                    {sendingSign ? <Loader2 size={14} className="animate-spin" /> : <PenTool size={14} />}
                    <span>
                      {review.sign_request
                        ? tr('Buat Ulang Link TTD', 'New Sign Link')
                        : tr('Kirim untuk TTD', 'Send for Signature')}
                    </span>
                  </Button>
                )}
                <Button type="button" onClick={handleConvert} disabled={converting || !rTitle.trim()}>
                  {converting ? <Loader2 size={14} className="animate-spin" /> : <Link2 size={14} />}
                  <span>{tr('Buat Karyawan', 'Create Employee')}</span>
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Send for Signature Dialog (Director/Manager + New Hire, Email + Copyable Links) */}
      <Dialog open={signModalOpen} onOpenChange={setSignModalOpen}>
        <DialogContent className="max-w-lg p-0">
          <DialogHeader>
            <DialogTitle>{tr('Kirim Dokumen untuk Tanda Tangan', 'Send Document for Signature')}</DialogTitle>
            <DialogDescription>
              {tr(
                'Tautan tanda tangan publik akan dibuat untuk Direktur/Manajer dan Kandidat, serta dapat dikirim langsung via email.',
                'Unique public signing links will be created for both Director/Manager and New Hire, and sent via email.'
              )}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={sendForSignature} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* Company / Director Signer */}
              <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="include-director-sign" className="text-sm font-semibold cursor-pointer">
                    {tr('1. Tanda Tangan Direktur / Manajer', '1. Director / Manager Counter-Sign')}
                  </Label>
                  <Switch
                    id="include-director-sign"
                    checked={sIncludeDirector}
                    onCheckedChange={setSIncludeDirector}
                  />
                </div>
                {sIncludeDirector && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs">{tr('Nama Direktur / Manajer', 'Director / Manager Name')} *</Label>
                      <Input
                        value={sDirectorName}
                        onChange={(e) => setSDirectorName(e.target.value)}
                        placeholder={tr('Nama lengkap', 'Full name')}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">{tr('Jabatan', 'Title')}</Label>
                      <Input
                        value={sDirectorTitle}
                        onChange={(e) => setSDirectorTitle(e.target.value)}
                        placeholder="Director / HR Manager"
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-xs">{tr('Email Direktur / Manajer', 'Director / Manager Email')}</Label>
                      <Input
                        type="email"
                        value={sDirectorEmail}
                        onChange={(e) => setSDirectorEmail(e.target.value)}
                        placeholder="director@company.com"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Employee / New Hire Signer */}
              <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
                <p className="text-sm font-semibold text-foreground">
                  {tr('2. Tanda Tangan Karyawan Baru', '2. New Hire Signer')}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs">{tr('Nama Kandidat', 'New Hire Name')} *</Label>
                    <Input
                      value={sEmpName}
                      onChange={(e) => setSEmpName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">{tr('Email Kandidat', 'New Hire Email')}</Label>
                    <Input
                      type="email"
                      value={sEmpEmail}
                      onChange={(e) => setSEmpEmail(e.target.value)}
                      placeholder="candidate@email.com"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3.5 py-2.5">
                <Label htmlFor="send-sign-email" className="cursor-pointer text-xs font-normal text-foreground">
                  {tr('Kirim tautan tanda tangan via email otomatis', 'Send signing links via email automatically')}
                </Label>
                <Switch id="send-sign-email" checked={sSendEmail} onCheckedChange={setSSendEmail} />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSignModalOpen(false)} disabled={sendingSign}>
                {tr('Batal', 'Cancel')}
              </Button>
              <Button type="submit" disabled={sendingSign}>
                {sendingSign ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                <span>{sendingSign ? tr('Mengirim...', 'Sending...') : tr('Buat & Kirim Tautan TTD', 'Create & Send Links')}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};
