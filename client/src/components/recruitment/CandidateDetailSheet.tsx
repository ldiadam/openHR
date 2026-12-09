import React from 'react';
import {
  Mail,
  Phone,
  FileText,
  Sparkles,
  Calendar,
  Clock,
  MapPin,
  Video,
  UserCheck,
  Star,
  Pencil,
  Trash2,
  RotateCcw,
  Copy,
  CheckCircle2,
  ExternalLink,
  Briefcase,
  Banknote,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '@/context/LanguageContext';
import { atsScoreBadgeClass } from '@/components/AtsCvReviewDialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Candidate,
  STAGES,
  STAGE_META,
  formatShortDateTime,
  getInitials,
  parseJsonSafe,
  stageBadgeVariant,
  stageDotClass,
} from './types';

interface CandidateDetailSheetProps {
  candidate: Candidate | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMoveStage: (candId: string, stage: string) => void;
  onRate: (candId: string, rating: number) => void;
  onOpenAts: (cand: Candidate) => void;
  onOpenInterview: (cand: Candidate) => void;
  onOpenOffer: (cand: Candidate) => void;
  onViewOfferLetter: (cand: Candidate) => void;
  onEdit: (cand: Candidate) => void;
  onHire: (cand: Candidate) => void;
  onCancelHire: (cand: Candidate) => void;
  onDelete: (cand: Candidate) => void;
}

export const CandidateDetailSheet: React.FC<CandidateDetailSheetProps> = ({
  candidate,
  open,
  onOpenChange,
  onMoveStage,
  onRate,
  onOpenAts,
  onOpenInterview,
  onOpenOffer,
  onViewOfferLetter,
  onEdit,
  onHire,
  onCancelHire,
  onDelete,
}) => {
  const { tr } = useLanguage();

  if (!candidate) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-lg p-0" />
      </Sheet>
    );
  }

  const breakdown = parseJsonSafe<any>(candidate.ats_breakdown_json);
  const matchedSkills: string[] = breakdown?.matched_required || [];
  const missingSkills: string[] = breakdown?.missing_required || [];
  const isHired = candidate.stage === 'hired';
  const isRejected = candidate.stage === 'rejected';
  const currentRating = Number(candidate.rating || 0);
  const isMeetingUrl = Boolean(candidate.interview_location && /^https?:\/\//i.test(candidate.interview_location));

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    toast.success(label);
  };

  const renderPrimaryFooterAction = () => {
    if (isHired) {
      return (
        <Button
          type="button"
          variant="destructive"
          size="sm"
          onClick={() => onCancelHire(candidate)}
        >
          <RotateCcw size={14} />
          <span>{tr('Batalkan Rekrut', 'Cancel Hire')}</span>
        </Button>
      );
    }

    if (candidate.stage === 'applied') {
      return (
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => onMoveStage(candidate.id, 'screening')}>
            {tr('Pindah ke Screening', 'Move to Screening')}
          </Button>
          <Button type="button" size="sm" onClick={() => onOpenInterview(candidate)}>
            <Calendar size={14} />
            <span>{tr('Jadwalkan Interview', 'Schedule Interview')}</span>
          </Button>
        </div>
      );
    }

    if (candidate.stage === 'screening') {
      return (
        <Button type="button" size="sm" onClick={() => onOpenInterview(candidate)}>
          <Calendar size={14} />
          <span>{tr('Jadwalkan Interview', 'Schedule Interview')}</span>
        </Button>
      );
    }

    if (candidate.stage === 'interview') {
      return (
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenOffer(candidate)}>
            <FileText size={14} />
            <span>{tr('Buat Offer', 'Create Offer')}</span>
          </Button>
          <Button type="button" size="sm" onClick={() => onHire(candidate)}>
            <CheckCircle2 size={14} />
            <span>{tr('Rekrut', 'Hire')}</span>
          </Button>
        </div>
      );
    }

    if (candidate.stage === 'offer') {
      return (
        <Button type="button" size="sm" onClick={() => onHire(candidate)}>
          <CheckCircle2 size={14} />
          <span>{tr('Rekrut Karyawan', 'Hire Candidate')}</span>
        </Button>
      );
    }

    return (
      <Button type="button" variant="outline" size="sm" onClick={() => onMoveStage(candidate.id, 'screening')}>
        {tr('Aktifkan Kembali', 'Reconsider')}
      </Button>
    );
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg p-0 flex flex-col">
        {/* Header */}
        <SheetHeader className="px-6 py-4 pr-12 space-y-3 shrink-0">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-xs font-bold text-foreground">
              {getInitials(candidate.full_name)}
            </div>
            <div className="min-w-0 flex-1">
              <SheetTitle className="truncate text-base leading-tight">{candidate.full_name}</SheetTitle>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <Briefcase size={12} className="shrink-0" />
                <span className="truncate">{candidate.job_title}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <Select
                disabled={isHired}
                value={candidate.stage}
                onValueChange={(v) => {
                  if (v === 'hired') {
                    onHire(candidate);
                  } else {
                    onMoveStage(candidate.id, v);
                  }
                }}
              >
                <SelectTrigger className="h-8 w-[148px] text-xs font-semibold">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${stageDotClass(candidate.stage)}`} />
                    <SelectValue />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {STAGES.map((s) => (
                    <SelectItem key={s} value={s} className="text-xs">
                      <span className="inline-flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${stageDotClass(s)}`} />
                        {tr(STAGE_META[s].labelId, STAGE_META[s].labelEn)}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {isHired && (
                <Badge variant={stageBadgeVariant('hired')} className="text-[10px]">
                  {tr('Karyawan Aktif', 'Hired')}
                </Badge>
              )}
              {isRejected && (
                <Badge variant={stageBadgeVariant('rejected')} className="text-[10px]">
                  {tr('Ditolak', 'Rejected')}
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => onEdit(candidate)}
                title={tr('Ubah Data', 'Edit Candidate')}
              >
                <Pencil size={14} />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={() => onDelete(candidate)}
                title={tr('Hapus Kandidat', 'Delete Candidate')}
              >
                <Trash2 size={14} />
              </Button>
            </div>
          </div>
        </SheetHeader>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Contact & Tracking */}
          <section className="space-y-2.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tr('Kontak & Info', 'Contact & Details')}
            </h4>
            <div className="rounded-lg border border-border bg-muted/20 divide-y divide-border text-xs">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <div className="flex items-center gap-2 min-w-0 text-muted-foreground">
                  <Mail size={13} className="shrink-0" />
                  <span className="truncate text-foreground">{candidate.email || '-'}</span>
                </div>
                {candidate.email && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 shrink-0"
                    onClick={() => copyText(candidate.email!, tr('Email disalin.', 'Email copied.'))}
                  >
                    <Copy size={12} />
                  </Button>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <div className="flex items-center gap-2 min-w-0 text-muted-foreground">
                  <Phone size={13} className="shrink-0" />
                  <span className="truncate text-foreground">{candidate.phone || '-'}</span>
                </div>
                {candidate.phone && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 shrink-0"
                    onClick={() => copyText(candidate.phone!, tr('No. HP disalin.', 'Phone copied.'))}
                  >
                    <Copy size={12} />
                  </Button>
                )}
              </div>
              {candidate.tracking_code && (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <span className="text-muted-foreground">{tr('Kode Tracking', 'Tracking Code')}</span>
                  <button
                    type="button"
                    onClick={() => copyText(candidate.tracking_code!, tr('Kode tracking disalin.', 'Tracking code copied.'))}
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-foreground hover:text-primary cursor-pointer"
                  >
                    {candidate.tracking_code}
                    <Copy size={11} />
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* CV & ATS Analysis */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {tr('CV & Penilaian ATS', 'CV & ATS Review')}
              </h4>
              {candidate.resume_name && (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-xs"
                  onClick={() => onOpenAts(candidate)}
                >
                  {tr('Buka Review Lengkap', 'Open Full Review')}
                </Button>
              )}
            </div>

            {candidate.resume_name || typeof candidate.ats_score === 'number' ? (
              <div className="rounded-lg border border-border bg-card p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                      <FileText size={15} />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-foreground">
                        {candidate.resume_name || tr('Resume Terlampir', 'Attached Resume')}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {breakdown?.summary
                          ? breakdown.summary
                          : tr('Klik untuk melihat PDF & skor detail', 'Click to view PDF & detailed score')}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAts(candidate)}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold font-mono cursor-pointer hover:opacity-85 ${atsScoreBadgeClass(
                      candidate.ats_score,
                      candidate.ats_status ?? undefined
                    )}`}
                  >
                    <Sparkles size={11} />
                    {candidate.ats_status === 'unreadable'
                      ? tr('Unreadable', 'Unreadable')
                      : typeof candidate.ats_score === 'number'
                        ? `${candidate.ats_score}%`
                        : tr('Analisis', 'Analyze')}
                  </button>
                </div>

                {(matchedSkills.length > 0 || missingSkills.length > 0) && (
                  <div className="flex flex-wrap gap-1 pt-1 border-t border-border">
                    {matchedSkills.slice(0, 5).map((sk) => (
                      <span
                        key={`m-${sk}`}
                        className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600"
                      >
                        {sk}
                      </span>
                    ))}
                    {missingSkills.slice(0, 3).map((sk) => (
                      <span
                        key={`x-${sk}`}
                        className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground line-through"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-lg border border-dashed border-border px-3.5 py-3 text-xs text-muted-foreground">
                <span>{tr('Belum ada file CV yang diunggah.', 'No CV file uploaded yet.')}</span>
                <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => onEdit(candidate)}>
                  {tr('Unggah CV', 'Upload CV')}
                </Button>
              </div>
            )}
          </section>

          {/* Interview Schedule */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {tr('Jadwal Interview', 'Interview')}
              </h4>
              {!isHired && (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-xs"
                  onClick={() => onOpenInterview(candidate)}
                >
                  {candidate.interview_at ? tr('Ubah Jadwal', 'Reschedule') : tr('Jadwalkan', 'Schedule')}
                </Button>
              )}
            </div>

            {candidate.interview_at ? (
              <div className="rounded-lg border border-border bg-card p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono font-semibold text-foreground">
                    <Clock size={13} className="text-amber-500" />
                    <span>{formatShortDateTime(candidate.interview_at)}</span>
                  </div>
                  <Badge variant="warning" className="text-[10px] uppercase">
                    {candidate.interview_type === 'onsite' ? 'On-site' : 'Online'}
                  </Badge>
                </div>
                {candidate.interview_location && (
                  <div className="flex items-center justify-between gap-2 text-muted-foreground">
                    <div className="flex items-center gap-2 min-w-0">
                      {candidate.interview_type === 'onsite' ? (
                        <MapPin size={12} className="shrink-0" />
                      ) : (
                        <Video size={12} className="shrink-0" />
                      )}
                      <span className="truncate">{candidate.interview_location}</span>
                    </div>
                    {isMeetingUrl && (
                      <a
                        href={candidate.interview_location}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline shrink-0"
                      >
                        <ExternalLink size={11} />
                        {tr('Buka', 'Join')}
                      </a>
                    )}
                  </div>
                )}
                {candidate.interviewer_name && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <UserCheck size={12} className="shrink-0" />
                    <span>{candidate.interviewer_name}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border px-3.5 py-3 text-xs text-muted-foreground">
                {tr('Belum dijadwalkan.', 'No interview scheduled yet.')}
              </div>
            )}
          </section>

          {/* Offer Details */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {tr('Penawaran Kerja (Offer)', 'Job Offer')}
              </h4>
              {!isHired && (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-xs"
                  onClick={() => onOpenOffer(candidate)}
                >
                  {candidate.offer_letter_name || Number(candidate.offered_salary || 0) > 0
                    ? tr('Ubah Offer', 'Update Offer')
                    : tr('Buat Offer', 'Create Offer')}
                </Button>
              )}
            </div>

            {Number(candidate.offered_salary || 0) > 0 || candidate.offer_letter_name ? (
              <div className="rounded-lg border border-border bg-card p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono font-semibold text-foreground">
                    <Banknote size={14} className="text-emerald-600" />
                    <span>
                      {Number(candidate.offered_salary || 0) > 0
                        ? `Rp ${Number(candidate.offered_salary).toLocaleString('id-ID')} / ${tr('bln', 'mo')}`
                        : tr('Belum ditentukan', 'Not set')}
                    </span>
                  </div>
                  {candidate.offer_agreement_no && (
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {candidate.offer_agreement_no}
                    </span>
                  )}
                </div>

                {(candidate.offer_start_date || candidate.offer_expires_at) && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                    {candidate.offer_start_date && (
                      <span>
                        {tr('Mulai:', 'Start:')} <strong className="text-foreground">{candidate.offer_start_date}</strong>
                      </span>
                    )}
                    {candidate.offer_expires_at && (
                      <span>
                        {tr('Berlaku s/d:', 'Valid until:')} <strong className="text-foreground">{candidate.offer_expires_at}</strong>
                      </span>
                    )}
                  </div>
                )}

                {candidate.offer_notes && (
                  <p className="text-[11px] text-muted-foreground leading-relaxed">{candidate.offer_notes}</p>
                )}

                {candidate.offer_letter_name && (
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => onViewOfferLetter(candidate)}
                    >
                      <FileText size={12} />
                      <span>{tr('Lihat Offer Letter PDF', 'View Offer Letter PDF')}</span>
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border px-3.5 py-3 text-xs text-muted-foreground">
                {tr('Belum ada penawaran kerja.', 'No offer created yet.')}
              </div>
            )}
          </section>

          {/* Rating & Notes */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {tr('Penilaian & Catatan', 'Rating & Notes')}
              </h4>
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => onRate(candidate.id, currentRating === star ? 0 : star)}
                    className="p-0.5 rounded hover:bg-muted cursor-pointer transition-colors"
                    title={`${star}/5`}
                  >
                    <Star
                      size={14}
                      className={
                        star <= currentRating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-muted-foreground/40 hover:text-amber-400'
                      }
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-muted/20 p-3.5 text-xs text-foreground/90 whitespace-pre-wrap leading-relaxed min-h-[64px]">
              {candidate.interview_notes ? (
                candidate.interview_notes
              ) : (
                <span className="text-muted-foreground">
                  {tr('Belum ada catatan. Klik ikon pensil di atas untuk menambahkan catatan.', 'No notes yet. Click edit above to add notes.')}
                </span>
              )}
            </div>
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/30 px-6 py-3.5 shrink-0">
          {!isHired && !isRejected ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
              onClick={() => onMoveStage(candidate.id, 'rejected')}
            >
              {tr('Tolak', 'Reject')}
            </Button>
          ) : (
            <div />
          )}
          {renderPrimaryFooterAction()}
        </div>
      </SheetContent>
    </Sheet>
  );
};
