import React, { useRef, useState } from 'react';
import {
  Search,
  LayoutGrid,
  Table2,
  Sparkles,
  Clock,
  Star,
  FileText,
  MoreHorizontal,
  Calendar,
  Pencil,
  Trash2,
  CheckCircle2,
  RotateCcw,
  Banknote,
  X,
  Eye,
  EyeOff,
  UserPlus,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { atsScoreBadgeClass } from '@/components/AtsCvReviewDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Candidate,
  CandidateStage,
  JobOpening,
  STAGES,
  STAGE_META,
  formatCompactIdr,
  formatShortDateTime,
  getInitials,
  parseJsonSafe,
  stageDotClass,
} from './types';

interface PipelineViewProps {
  jobs: JobOpening[];
  candidates: Candidate[];
  search: string;
  onSearchChange: (val: string) => void;
  jobFilter: string;
  onJobFilterChange: (val: string) => void;
  atsMinScore: 'all' | '60' | '80';
  onAtsMinScoreChange: (val: 'all' | '60' | '80') => void;
  sortBy: 'updated' | 'ats_desc';
  onSortByChange: (val: 'updated' | 'ats_desc') => void;
  viewMode: 'board' | 'table';
  onViewModeChange: (val: 'board' | 'table') => void;
  onSelectCandidate: (cand: Candidate) => void;
  onMoveStage: (candId: string, stage: string) => void;
  onOpenAts: (cand: Candidate) => void;
  onOpenInterview: (cand: Candidate) => void;
  onOpenOffer: (cand: Candidate) => void;
  onViewOfferLetter: (cand: Candidate) => void;
  onEditCandidate: (cand: Candidate) => void;
  onHireCandidate: (cand: Candidate) => void;
  onCancelHire: (cand: Candidate) => void;
  onDeleteCandidate: (cand: Candidate) => void;
  onAddCandidate: () => void;
}

export const PipelineView: React.FC<PipelineViewProps> = ({
  jobs,
  candidates,
  search,
  onSearchChange,
  jobFilter,
  onJobFilterChange,
  atsMinScore,
  onAtsMinScoreChange,
  sortBy,
  onSortByChange,
  viewMode,
  onViewModeChange,
  onSelectCandidate,
  onMoveStage,
  onOpenAts,
  onOpenInterview,
  onOpenOffer,
  onViewOfferLetter,
  onEditCandidate,
  onHireCandidate,
  onCancelHire,
  onDeleteCandidate,
  onAddCandidate,
}) => {
  const { tr } = useLanguage();
  const [showRejected, setShowRejected] = useState(false);
  const [draggedCandId, setDraggedCandId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const draggedCandRef = useRef<string | null>(null);
  const didDragRef = useRef(false);

  const rejectedCount = candidates.filter((c) => c.stage === 'rejected').length;
  const visibleStages: readonly CandidateStage[] = showRejected
    ? STAGES
    : STAGES.filter((s) => s !== 'rejected');

  const hasActiveFilters = Boolean(search.trim() || jobFilter !== 'all' || atsMinScore !== 'all' || sortBy !== 'updated');

  const clearFilters = () => {
    onSearchChange('');
    onJobFilterChange('all');
    onAtsMinScoreChange('all');
    onSortByChange('updated');
  };

  const handleDropOnStage = (targetStage: string, droppedId?: string | null) => {
    setDragOverStage(null);
    const id = droppedId || draggedCandRef.current || draggedCandId;
    draggedCandRef.current = null;
    setDraggedCandId(null);
    if (!id) return;
    const cand = candidates.find((c) => c.id === id);
    if (!cand || cand.stage === targetStage || cand.stage === 'hired') return;
    if (targetStage === 'hired') {
      onHireCandidate(cand);
      return;
    }
    onMoveStage(cand.id, targetStage);
  };

  const startPointerDrag = (e: React.PointerEvent, cand: Candidate) => {
    if (cand.stage === 'hired' || e.button !== 0) return;
    const targetEl = e.target as HTMLElement;
    if (targetEl.closest('button, select, input, a, textarea, [role="combobox"], [role="menuitem"]')) return;

    const startX = e.clientX;
    const startY = e.clientY;
    let active = false;
    didDragRef.current = false;

    const onMove = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (!active && dist > 6) {
        active = true;
        didDragRef.current = true;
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
        setTimeout(() => {
          didDragRef.current = false;
        }, 50);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const renderQuickMenu = (c: Candidate) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground hover:text-foreground"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal size={14} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onClick={() => onSelectCandidate(c)}>
          <Eye size={13} />
          <span>{tr('Lihat Detail', 'View Details')}</span>
        </DropdownMenuItem>
        {c.resume_name && (
          <DropdownMenuItem onClick={() => onOpenAts(c)}>
            <Sparkles size={13} />
            <span>{tr('Review CV & ATS', 'Review CV & ATS')}</span>
          </DropdownMenuItem>
        )}
        {c.stage !== 'hired' && (
          <>
            <DropdownMenuItem onClick={() => onOpenInterview(c)}>
              <Calendar size={13} />
              <span>{c.interview_at ? tr('Ubah Jadwal Interview', 'Reschedule Interview') : tr('Jadwalkan Interview', 'Schedule Interview')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onOpenOffer(c)}>
              <FileText size={13} />
              <span>{c.offer_letter_name ? tr('Ubah Offer Letter', 'Update Offer Letter') : tr('Buat Offer Letter', 'Create Offer Letter')}</span>
            </DropdownMenuItem>
          </>
        )}
        {c.offer_letter_name && (
          <DropdownMenuItem onClick={() => onViewOfferLetter(c)}>
            <Banknote size={13} />
            <span>{tr('Lihat Offer PDF', 'View Offer PDF')}</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onEditCandidate(c)}>
          <Pencil size={13} />
          <span>{tr('Ubah Data', 'Edit Candidate')}</span>
        </DropdownMenuItem>
        {c.stage !== 'hired' && c.stage !== 'rejected' && (
          <DropdownMenuItem onClick={() => onHireCandidate(c)} className="text-emerald-600 focus:text-emerald-600">
            <CheckCircle2 size={13} />
            <span>{tr('Rekrut Karyawan', 'Hire Candidate')}</span>
          </DropdownMenuItem>
        )}
        {c.stage === 'hired' && (
          <DropdownMenuItem onClick={() => onCancelHire(c)} className="text-destructive focus:text-destructive">
            <RotateCcw size={13} />
            <span>{tr('Batalkan Rekrut', 'Cancel Hire')}</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onDeleteCandidate(c)} className="text-destructive focus:text-destructive">
          <Trash2 size={13} />
          <span>{tr('Hapus', 'Delete')}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="space-y-4">
      {/* Slim Toolbar */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-60">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={tr('Cari nama, email, skill...', 'Search name, email, skill...')}
              className="h-9 pl-9 text-xs"
            />
          </div>

          <Select value={jobFilter} onValueChange={onJobFilterChange}>
            <SelectTrigger className="h-9 w-[180px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tr('Semua Lowongan', 'All Positions')}</SelectItem>
              {jobs.map((j) => (
                <SelectItem key={j.id} value={j.id}>
                  {j.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={atsMinScore} onValueChange={(v) => onAtsMinScoreChange(v as 'all' | '60' | '80')}>
            <SelectTrigger className="h-9 w-[124px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tr('Semua ATS', 'Any ATS')}</SelectItem>
              <SelectItem value="60">ATS ≥ 60%</SelectItem>
              <SelectItem value="80">ATS ≥ 80%</SelectItem>
            </SelectContent>
          </Select>

          <Select value={sortBy} onValueChange={(v) => onSortByChange(v as 'updated' | 'ats_desc')}>
            <SelectTrigger className="h-9 w-[136px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="updated">{tr('Terbaru', 'Latest')}</SelectItem>
              <SelectItem value="ats_desc">{tr('Skor ATS', 'ATS Score')}</SelectItem>
            </SelectContent>
          </Select>

          {hasActiveFilters && (
            <Button type="button" variant="ghost" size="sm" className="h-9 px-2.5 text-xs text-muted-foreground" onClick={clearFilters}>
              <X size={13} />
              <span>{tr('Reset', 'Clear')}</span>
            </Button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          {viewMode === 'board' && (
            <Button
              type="button"
              variant={showRejected ? 'secondary' : 'outline'}
              size="sm"
              className="h-9 text-xs gap-1.5"
              onClick={() => setShowRejected((v) => !v)}
            >
              {showRejected ? <EyeOff size={13} /> : <Eye size={13} />}
              <span>
                {tr('Ditolak', 'Rejected')} ({rejectedCount})
              </span>
            </Button>
          )}

          <Tabs value={viewMode} onValueChange={(v) => onViewModeChange(v as 'board' | 'table')}>
            <TabsList className="h-9">
              <TabsTrigger value="board" className="gap-1.5 px-2.5 text-xs">
                <LayoutGrid size={13} /> {tr('Papan', 'Board')}
              </TabsTrigger>
              <TabsTrigger value="table" className="gap-1.5 px-2.5 text-xs">
                <Table2 size={13} /> {tr('Tabel', 'Table')}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {/* Empty State when no jobs exist */}
      {jobs.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center space-y-2">
            <p className="text-sm font-semibold text-foreground">
              {tr('Belum ada lowongan aktif', 'No job openings yet')}
            </p>
            <p className="text-xs text-muted-foreground">
              {tr(
                'Buat lowongan terlebih dahulu untuk mulai menerima dan mengelola kandidat.',
                'Create a job opening first to start receiving and tracking candidates.'
              )}
            </p>
          </CardContent>
        </Card>
      ) : viewMode === 'board' ? (
        /* Spacious Horizontal Kanban Board */
        <div className={`flex gap-3 overflow-x-auto pb-3 -mx-1 px-1 ${draggedCandId ? 'select-none' : ''}`}>
          {visibleStages.map((stage) => {
            const items = candidates.filter((c) => c.stage === stage);
            const isDropTarget = dragOverStage === stage && Boolean(draggedCandId);
            const meta = STAGE_META[stage];

            return (
              <div
                key={stage}
                data-stage-col={stage}
                className={`flex w-[272px] shrink-0 flex-col rounded-xl border transition-colors ${
                  isDropTarget
                    ? 'border-primary bg-primary/5 ring-2 ring-primary/15'
                    : 'border-border bg-muted/30'
                }`}
              >
                {/* Calm Column Header */}
                <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-border/60">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                    <span className="text-xs font-semibold text-foreground">
                      {tr(meta.labelId, meta.labelEn)}
                    </span>
                  </div>
                  <span className="rounded-md bg-background/80 border border-border px-1.5 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
                    {items.length}
                  </span>
                </div>

                {/* Column Cards */}
                <div className="flex-1 space-y-2 p-2.5 min-h-[140px]">
                  {items.length === 0 ? (
                    <div
                      className={`flex h-20 items-center justify-center rounded-lg border border-dashed text-[11px] transition-colors ${
                        isDropTarget
                          ? 'border-primary/50 text-primary font-medium'
                          : 'border-border/70 text-muted-foreground/70'
                      }`}
                    >
                      {isDropTarget ? tr('Lepas di sini', 'Drop here') : tr('Kosong', 'Empty')}
                    </div>
                  ) : (
                    items.map((c) => {
                      const bd = parseJsonSafe<any>(c.ats_breakdown_json);
                      const matched: string[] = bd?.matched_required || [];
                      const isInterviewCtx = c.stage === 'interview' && c.interview_at;
                      const isOfferCtx = (c.stage === 'offer' || c.stage === 'hired') && Number(c.offered_salary || 0) > 0;

                      return (
                        <div
                          key={c.id}
                          onPointerDown={(e) => startPointerDrag(e, c)}
                          onClick={() => {
                            if (didDragRef.current) return;
                            onSelectCandidate(c);
                          }}
                          className={`group rounded-lg border border-border bg-card p-3 transition-all ${
                            c.stage !== 'hired'
                              ? 'cursor-pointer hover:border-foreground/25 hover:shadow-xs'
                              : 'cursor-pointer hover:border-foreground/25'
                          } ${draggedCandId === c.id ? 'opacity-40 ring-2 ring-primary/30' : ''}`}
                        >
                          {/* Row 1: Name & Subtle Menu */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate text-[13px] font-semibold text-foreground leading-snug">
                                {c.full_name}
                              </div>
                              <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                {c.job_title}
                              </div>
                            </div>
                            <div className="-mr-1.5 -mt-1 opacity-70 group-hover:opacity-100 transition-opacity shrink-0">
                              {renderQuickMenu(c)}
                            </div>
                          </div>

                          {/* Row 2: Contextual Highlight (max 1 line) */}
                          {isInterviewCtx ? (
                            <div className="mt-2.5 flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-600">
                              <Clock size={11} className="shrink-0" />
                              <span className="truncate font-mono">{formatShortDateTime(c.interview_at)}</span>
                            </div>
                          ) : isOfferCtx ? (
                            <div className="mt-2.5 flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-600">
                              <Banknote size={11} className="shrink-0" />
                              <span className="truncate font-mono">{formatCompactIdr(c.offered_salary)}</span>
                            </div>
                          ) : matched.length > 0 ? (
                            <div className="mt-2.5 flex flex-wrap gap-1">
                              {matched.slice(0, 2).map((sk) => (
                                <span
                                  key={sk}
                                  className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground truncate max-w-[104px]"
                                >
                                  {sk}
                                </span>
                              ))}
                              {matched.length > 2 && (
                                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                  +{matched.length - 2}
                                </span>
                              )}
                            </div>
                          ) : null}

                          {/* Row 3: Compact Footer Metadata */}
                          <div className="mt-2.5 flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                            <div>
                              {c.resume_name || typeof c.ats_score === 'number' ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenAts(c);
                                  }}
                                  className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold font-mono transition-opacity hover:opacity-80 cursor-pointer ${atsScoreBadgeClass(
                                    c.ats_score,
                                    c.ats_status ?? undefined
                                  )}`}
                                  title={tr('Buka analisis ATS CV', 'Open ATS CV analysis')}
                                >
                                  <Sparkles size={9} />
                                  {c.ats_status === 'unreadable'
                                    ? tr('Scan', 'Scan')
                                    : typeof c.ats_score === 'number'
                                      ? `${c.ats_score}%`
                                      : 'CV'}
                                </button>
                              ) : (
                                <span className="text-[10px] text-muted-foreground/70">
                                  {tr('Tanpa CV', 'No CV')}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                              {c.offer_letter_name && (
                                <span title={tr('Offer Letter tersedia', 'Offer Letter attached')} className="text-foreground/75">
                                  <FileText size={11} />
                                </span>
                              )}
                              {Number(c.rating || 0) > 0 && (
                                <span className="inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold text-foreground">
                                  <Star size={10} className="fill-amber-400 text-amber-400" />
                                  {c.rating}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Clean Pipeline Table */
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-4">{tr('Kandidat', 'Candidate')}</TableHead>
                  <TableHead className="px-4">{tr('Posisi', 'Position')}</TableHead>
                  <TableHead className="px-4">ATS</TableHead>
                  <TableHead className="px-4">{tr('Jadwal / Offer', 'Schedule / Offer')}</TableHead>
                  <TableHead className="px-4">{tr('Tahap', 'Stage')}</TableHead>
                  <TableHead className="px-4 text-right">{tr('Aksi', 'Action')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {candidates.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-12 text-center">
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">
                          {hasActiveFilters
                            ? tr('Tidak ada kandidat yang cocok dengan filter.', 'No candidates match your current filters.')
                            : tr('Belum ada kandidat di pipeline.', 'No candidates in the pipeline yet.')}
                        </p>
                        {!hasActiveFilters && (
                          <Button type="button" variant="outline" size="sm" onClick={onAddCandidate}>
                            <UserPlus size={13} />
                            <span>{tr('Tambah Kandidat', 'Add Candidate')}</span>
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  candidates.map((c) => {
                    const bd = parseJsonSafe<any>(c.ats_breakdown_json);
                    return (
                      <TableRow
                        key={c.id}
                        className="cursor-pointer hover:bg-muted/40"
                        onClick={() => onSelectCandidate(c)}
                      >
                        <TableCell className="px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-[11px] font-semibold text-foreground">
                              {getInitials(c.full_name)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate font-semibold text-foreground text-xs">{c.full_name}</span>
                                {Number(c.rating || 0) > 0 && (
                                  <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-muted-foreground">
                                    <Star size={10} className="fill-amber-400 text-amber-400" />
                                    {c.rating}
                                  </span>
                                )}
                              </div>
                              <div className="truncate text-[11px] text-muted-foreground">
                                {[c.email, c.phone].filter(Boolean).join(' · ') || '-'}
                              </div>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="px-4 text-xs text-foreground/85">{c.job_title}</TableCell>

                        <TableCell className="px-4" onClick={(e) => e.stopPropagation()}>
                          {c.resume_name || typeof c.ats_score === 'number' ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onOpenAts(c)}
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold font-mono hover:opacity-80 cursor-pointer ${atsScoreBadgeClass(
                                  c.ats_score,
                                  c.ats_status ?? undefined
                                )}`}
                              >
                                <Sparkles size={10} />
                                {c.ats_status === 'unreadable'
                                  ? tr('Scan', 'Scan')
                                  : typeof c.ats_score === 'number'
                                    ? `${c.ats_score}%`
                                    : tr('Review', 'Review')}
                              </button>
                              {bd?.matched_required?.length > 0 && (
                                <span className="text-[10px] text-muted-foreground font-mono">
                                  {bd.matched_required.length}/{bd.matched_required.length + (bd.missing_required?.length || 0)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">-</span>
                          )}
                        </TableCell>

                        <TableCell className="px-4 text-xs">
                          {c.stage === 'interview' && c.interview_at ? (
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-amber-600">
                              <Clock size={11} />
                              {formatShortDateTime(c.interview_at)}
                            </span>
                          ) : Number(c.offered_salary || 0) > 0 ? (
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-600">
                              <Banknote size={11} />
                              {formatCompactIdr(c.offered_salary)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>

                        <TableCell className="px-4" onClick={(e) => e.stopPropagation()}>
                          <Select
                            disabled={c.stage === 'hired'}
                            value={c.stage}
                            onValueChange={(v) => {
                              if (v === 'hired') onHireCandidate(c);
                              else onMoveStage(c.id, v);
                            }}
                          >
                            <SelectTrigger className="h-8 w-[132px] text-xs font-medium">
                              <div className="flex items-center gap-1.5">
                                <span className={`h-1.5 w-1.5 rounded-full ${stageDotClass(c.stage)}`} />
                                <SelectValue />
                              </div>
                            </SelectTrigger>
                            <SelectContent>
                              {STAGES.map((s) => (
                                <SelectItem key={s} value={s} className="text-xs">
                                  <span className="inline-flex items-center gap-2">
                                    <span className={`h-1.5 w-1.5 rounded-full ${stageDotClass(s)}`} />
                                    {tr(STAGE_META[s].labelId, STAGE_META[s].labelEn)}
                                  </span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>

                        <TableCell className="px-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            {c.resume_name && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-[11px]"
                                onClick={() => onOpenAts(c)}
                              >
                                <FileText size={12} />
                                <span>CV</span>
                              </Button>
                            )}
                            {renderQuickMenu(c)}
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

      {/* Drag Ghost */}
      {draggedCandId && dragPos && (
        <div
          style={{ left: dragPos.x + 14, top: dragPos.y + 14 }}
          className="pointer-events-none fixed z-50 rounded-lg border border-primary bg-card px-3 py-2 text-xs font-semibold text-foreground shadow-lg"
        >
          {candidates.find((c) => c.id === draggedCandId)?.full_name}
        </div>
      )}
    </div>
  );
};
