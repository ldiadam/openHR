import React, { useEffect, useState } from 'react';
import {
  FileText,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Briefcase,
  GraduationCap,
  Mail,
  Phone,
  Globe,
  Sparkles,
} from 'lucide-react';
import { API_BASE, apiFetch, getToken } from '../api';
import { toast } from 'sonner';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface AtsCvReviewDialogProps {
  candidate: any | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStageChange: (candId: string, stage: string) => Promise<void>;
  onRescored: () => Promise<void>;
}

export function atsScoreBadgeClass(score: number | null | undefined, status?: string): string {
  if (status === 'unreadable' || status === 'failed') {
    return 'bg-muted text-muted-foreground border-border';
  }
  if (score === null || score === undefined) {
    return 'bg-muted text-muted-foreground border-border';
  }
  if (score >= 80) {
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  }
  if (score >= 50) {
    return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
  }
  return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
}

export const AtsCvReviewDialog: React.FC<AtsCvReviewDialogProps> = ({
  candidate,
  open,
  onOpenChange,
  onStageChange,
  onRescored,
}) => {
  const { tr } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [reparsing, setReparsing] = useState(false);
  const [atsData, setAtsData] = useState<any | null>(null);
  const [leftView, setLeftView] = useState<'preview' | 'text'>('preview');
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  const isPdf = Boolean(candidate?.resume_name && /\.pdf$/i.test(String(candidate.resume_name)));

  const loadAts = async (candId: string) => {
    setLoading(true);
    try {
      const data = await apiFetch(`/recruitment/candidates/${candId}/ats`);
      setAtsData(data);
    } catch (err: any) {
      toast.error(err.message || tr('Gagal memuat analisis ATS.', 'Failed to load ATS analysis.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open || !candidate?.id) {
      setAtsData(null);
      return;
    }

    setLeftView(isPdf ? 'preview' : 'text');
    loadAts(candidate.id);

    let active = true;
    let createdUrl: string | null = null;

    if (candidate.resume_name && isPdf) {
      const token = getToken();
      fetch(`${API_BASE}/recruitment/candidates/${candidate.id}/resume`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
        .then((res) => (res.ok ? res.blob() : null))
        .then((blob) => {
          if (!active || !blob) return;
          createdUrl = URL.createObjectURL(blob);
          setPdfUrl(createdUrl);
        })
        .catch(() => {});
    } else {
      setPdfUrl(null);
    }

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
      setPdfUrl(null);
    };
  }, [open, candidate?.id]);

  const handleReparse = async () => {
    if (!candidate?.id) return;
    setReparsing(true);
    try {
      const res = await apiFetch(`/recruitment/candidates/${candidate.id}/parse-cv`, { method: 'POST' });
      setAtsData((prev: any) => ({
        ...(prev || {}),
        ats_score: res.ats_score,
        ats_status: res.ats_status,
        cv_text: res.cv_text,
        cv_parsed: res.cv_parsed,
        ats_breakdown: res.ats_breakdown,
      }));
      toast.success(tr('Analisis ATS CV diperbarui.', 'ATS CV analysis updated.'));
      await onRescored();
    } catch (err: any) {
      toast.error(err.message || tr('Gagal menganalisis ulang CV.', 'Failed to re-analyze CV.'));
    } finally {
      setReparsing(false);
    }
  };

  const openRawFile = async () => {
    if (!candidate?.id) return;
    if (pdfUrl) {
      window.open(pdfUrl, '_blank');
      return;
    }
    try {
      const token = getToken();
      const res = await fetch(`${API_BASE}/recruitment/candidates/${candidate.id}/resume`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(tr('CV tidak ditemukan.', 'Resume not found.'));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const breakdown = atsData?.ats_breakdown;
  const parsed = atsData?.cv_parsed;
  const score: number | null = atsData?.ats_score ?? candidate?.ats_score ?? null;
  const status: string = atsData?.ats_status ?? candidate?.ats_status ?? 'none';

  const scoreBars = [
    {
      label: tr('Keahlian Utama', 'Required Skills'),
      value: breakdown?.required_skills_score ?? 0,
      max: 50,
    },
    {
      label: tr('Keahlian Tambahan / JD Fit', 'Preferred / JD Fit'),
      value: breakdown?.preferred_skills_score ?? 0,
      max: 20,
    },
    {
      label: tr('Kesesuaian Pengalaman', 'Experience Fit'),
      value: breakdown?.experience_score ?? 0,
      max: 20,
    },
    {
      label: tr('Keterbacaan ATS', 'ATS Readability'),
      value: breakdown?.readability_score ?? 0,
      max: 10,
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl w-[96vw] h-[88vh] p-0 flex flex-col overflow-hidden">
        <DialogHeader className="px-6 py-4 border-b border-border shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
            <div className="min-w-0">
              <DialogTitle className="flex items-center gap-2 text-base">
                <Sparkles size={16} className="text-primary shrink-0" />
                <span className="truncate">{candidate?.full_name}</span>
                <Badge variant="outline" className={`font-mono text-xs ${atsScoreBadgeClass(score, status)}`}>
                  {status === 'unreadable'
                    ? tr('Tidak Terbaca', 'Unreadable')
                    : score !== null
                      ? `ATS ${score}%`
                      : status === 'pending'
                        ? tr('Memproses...', 'Pending')
                        : 'No Score'}
                </Badge>
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-xs">
                {candidate?.job_title}
                {candidate?.resume_name ? ` · ${candidate.resume_name}` : ''}
              </DialogDescription>
            </div>

            <div className="flex items-center gap-2">
              {candidate?.resume_name && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    disabled={reparsing}
                    onClick={handleReparse}
                  >
                    <RefreshCw size={13} className={reparsing ? 'animate-spin' : ''} />
                    <span>{reparsing ? tr('Menganalisis...', 'Analyzing...') : tr('Analisis Ulang', 'Re-analyze')}</span>
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={openRawFile}>
                    <ExternalLink size={13} />
                    <span>{tr('Buka File', 'Open File')}</span>
                  </Button>
                </>
              )}
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
          {/* Left Pane: CV Preview / Extracted Text */}
          <div className="lg:col-span-7 flex flex-col border-b lg:border-b-0 lg:border-r border-border min-h-0 bg-muted/20">
            <div className="px-4 py-2.5 border-b border-border flex items-center justify-between gap-2 bg-background/60 shrink-0">
              <Tabs value={leftView} onValueChange={(v) => setLeftView(v as 'preview' | 'text')}>
                <TabsList className="h-8">
                  <TabsTrigger value="preview" className="text-xs px-2.5" disabled={!isPdf}>
                    <FileText size={12} className="mr-1" />
                    {tr('Pratinjau PDF', 'PDF Preview')}
                  </TabsTrigger>
                  <TabsTrigger value="text" className="text-xs px-2.5">
                    {tr('Teks Ekstraksi ATS', 'ATS Extracted Text')}
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              {parsed?.word_count ? (
                <span className="text-[11px] font-mono text-muted-foreground">
                  {parsed.word_count} {tr('kata', 'words')}
                  {parsed.page_count ? ` · ${parsed.page_count} ${tr('hal', 'pg')}` : ''}
                </span>
              ) : null}
            </div>

            <div className="flex-1 min-h-0 overflow-auto">
              {leftView === 'preview' && isPdf && pdfUrl ? (
                <iframe
                  src={pdfUrl}
                  title={candidate?.resume_name || 'CV Preview'}
                  className="w-full h-full min-h-[420px] border-0 bg-white"
                />
              ) : loading ? (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  {tr('Memuat teks CV...', 'Loading CV text...')}
                </div>
              ) : atsData?.cv_text ? (
                <pre className="p-5 text-xs leading-relaxed whitespace-pre-wrap font-sans text-foreground/90">
                  {atsData.cv_text}
                </pre>
              ) : (
                <div className="p-8 text-center text-xs text-muted-foreground space-y-2">
                  <FileText size={24} className="mx-auto opacity-40" />
                  <p>
                    {candidate?.resume_name
                      ? tr(
                          'Teks tidak dapat diekstrak dari file ini (kemungkinan PDF hasil scan gambar). Klik "Buka File" untuk melihat CV asli.',
                          'Text could not be extracted from this file (likely a scanned image PDF). Click "Open File" to view the original CV.'
                        )
                      : tr('Kandidat belum mengunggah file CV.', 'Candidate has not uploaded a CV file yet.')}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right Pane: ATS Score Breakdown & Parsed Profile */}
          <div className="lg:col-span-5 flex flex-col min-h-0 overflow-hidden bg-background">
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {loading ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  {tr('Memuat hasil ATS...', 'Loading ATS report...')}
                </div>
              ) : !breakdown ? (
                <div className="rounded-lg border border-dashed border-border p-6 text-center space-y-3">
                  <p className="text-xs text-muted-foreground">
                    {candidate?.resume_name
                      ? tr('CV ini belum dianalisis oleh ATS.', 'This CV has not been analyzed by ATS yet.')
                      : tr('Unggah CV kandidat terlebih dahulu untuk melihat skor ATS.', 'Upload a candidate CV first to generate an ATS score.')}
                  </p>
                  {candidate?.resume_name && (
                    <Button type="button" size="sm" onClick={handleReparse} disabled={reparsing}>
                      <Sparkles size={13} />
                      <span>{tr('Analisis CV Sekarang', 'Analyze CV Now')}</span>
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  {/* Score Summary Card */}
                  <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                          {tr('Skor Kecocokan ATS', 'ATS Match Score')}
                        </div>
                        <p className="mt-1 text-xs text-foreground/85">{breakdown.summary}</p>
                      </div>
                      <div
                        className={`shrink-0 flex flex-col items-center justify-center w-16 h-16 rounded-xl border font-mono ${atsScoreBadgeClass(
                          score,
                          status
                        )}`}
                      >
                        <span className="text-xl font-bold leading-none">{score !== null ? score : '—'}</span>
                        <span className="text-[10px] opacity-80">/ 100</span>
                      </div>
                    </div>

                    {/* Score Bars */}
                    <div className="space-y-2 pt-1">
                      {scoreBars.map((bar) => {
                        const pct = Math.min(100, Math.round((bar.value / bar.max) * 100));
                        return (
                          <div key={bar.label} className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-muted-foreground">{bar.label}</span>
                              <span className="font-mono font-semibold text-foreground">
                                {bar.value}/{bar.max}
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                              <div
                                className="h-full rounded-full bg-primary transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Warnings */}
                  {Array.isArray(breakdown.warnings) && breakdown.warnings.length > 0 && (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                        <AlertTriangle size={13} />
                        <span>{tr('Catatan ATS', 'ATS Notes')}</span>
                      </div>
                      <ul className="space-y-1 text-[11px] text-amber-800 dark:text-amber-200 list-disc pl-4">
                        {breakdown.warnings.map((w: string, i: number) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Required Skills */}
                  {(breakdown.matched_required?.length > 0 || breakdown.missing_required?.length > 0) && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-foreground">
                        {tr('Keahlian Utama (Required)', 'Required Skills')}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(breakdown.matched_required || []).map((s: string) => (
                          <Badge
                            key={`mr-${s}`}
                            variant="outline"
                            className="text-[11px] gap-1 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                          >
                            <CheckCircle2 size={11} />
                            {s}
                          </Badge>
                        ))}
                        {(breakdown.missing_required || []).map((s: string) => (
                          <Badge
                            key={`xr-${s}`}
                            variant="outline"
                            className="text-[11px] gap-1 bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30"
                          >
                            <XCircle size={11} />
                            {s}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Preferred Skills */}
                  {(breakdown.matched_preferred?.length > 0 || breakdown.missing_preferred?.length > 0) && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-foreground">
                        {tr('Keahlian Tambahan (Preferred)', 'Preferred Skills')}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(breakdown.matched_preferred || []).map((s: string) => (
                          <Badge key={`mp-${s}`} variant="info" className="text-[11px] gap-1">
                            <CheckCircle2 size={11} />
                            {s}
                          </Badge>
                        ))}
                        {(breakdown.missing_preferred || []).map((s: string) => (
                          <Badge key={`xp-${s}`} variant="outline" className="text-[11px] text-muted-foreground">
                            {s}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Parsed Profile */}
                  {parsed && (
                    <div className="space-y-2.5 pt-1 border-t border-border">
                      <div className="text-xs font-semibold text-foreground">
                        {tr('Profil Terdeteksi dari CV', 'Detected CV Profile')}
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-lg border border-border p-2.5">
                          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            <Briefcase size={11} /> {tr('Pengalaman', 'Experience')}
                          </div>
                          <div className="mt-0.5 font-semibold text-foreground">
                            {parsed.estimated_years !== null
                              ? `~${parsed.estimated_years} ${tr('tahun', 'years')}`
                              : tr('Tidak terdeteksi', 'Not detected')}
                          </div>
                        </div>
                        <div className="rounded-lg border border-border p-2.5">
                          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            <GraduationCap size={11} /> {tr('Pendidikan', 'Education')}
                          </div>
                          <div className="mt-0.5 font-semibold text-foreground">
                            {parsed.education_summary || tr('Tidak terdeteksi', 'Not detected')}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5 text-xs text-muted-foreground">
                        {parsed.email && (
                          <div className="flex items-center gap-2">
                            <Mail size={12} className="shrink-0" />
                            <span className="truncate text-foreground">{parsed.email}</span>
                          </div>
                        )}
                        {parsed.phone && (
                          <div className="flex items-center gap-2">
                            <Phone size={12} className="shrink-0" />
                            <span className="truncate text-foreground">{parsed.phone}</span>
                          </div>
                        )}
                        {(parsed.links?.linkedin || parsed.links?.github || parsed.links?.portfolio) && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {parsed.links.linkedin && (
                              <a
                                href={parsed.links.linkedin}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                              >
                                <Globe size={11} /> LinkedIn
                              </a>
                            )}
                            {parsed.links.github && (
                              <a
                                href={parsed.links.github}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                              >
                                <Globe size={11} /> GitHub
                              </a>
                            )}
                            {parsed.links.portfolio && (
                              <a
                                href={parsed.links.portfolio}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                              >
                                <Globe size={11} /> Portfolio
                              </a>
                            )}
                          </div>
                        )}
                      </div>

                      {parsed.skills?.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <div className="text-[11px] text-muted-foreground">
                            {tr('Semua Keahlian Terdeteksi', 'All Detected Skills')} ({parsed.skills.length})
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {parsed.skills.slice(0, 18).map((s: string) => (
                              <Badge key={`all-${s}`} variant="secondary" className="text-[10px]">
                                {s}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Quick Stage Actions */}
            {candidate && candidate.stage !== 'hired' && (
              <div className="px-5 py-3 border-t border-border bg-muted/30 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <span className="text-[11px] text-muted-foreground">
                  {tr('Tahap saat ini:', 'Current stage:')}{' '}
                  <strong className="uppercase text-foreground">{candidate.stage}</strong>
                </span>
                <div className="flex items-center gap-1.5">
                  {candidate.stage !== 'screening' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={async () => {
                        await onStageChange(candidate.id, 'screening');
                        onOpenChange(false);
                      }}
                    >
                      Screening
                    </Button>
                  )}
                  {candidate.stage !== 'interview' && (
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={async () => {
                        onOpenChange(false);
                        await onStageChange(candidate.id, 'interview');
                      }}
                    >
                      Interview
                    </Button>
                  )}
                  {candidate.stage !== 'rejected' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      className="h-7 text-xs"
                      onClick={async () => {
                        await onStageChange(candidate.id, 'rejected');
                        onOpenChange(false);
                      }}
                    >
                      {tr('Tolak', 'Reject')}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
