import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { BarChart3, Plus, CheckCircle2, Lock, Trash2 } from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { PageSkeleton } from '../components/Skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export const SurveysPage: React.FC = () => {
  const { isOwnerAdmin: rawOwnerAdmin, isManager } = useAuth();
  const { tr } = useLanguage();
  const isEss = window.location.pathname.startsWith('/app/');
  const isOwnerAdmin = !isEss && rawOwnerAdmin;
  const canManage = !isEss && (rawOwnerAdmin || isManager);

  const [surveys, setSurveys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  // Create form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [surveyType, setSurveyType] = useState<'poll' | 'enps' | 'pulse'>('poll');
  const [optionsText, setOptionsText] = useState('Sangat Setuju\nSetuju\nCukup\nPerlu Perbaikan');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Response draft per survey
  const [selectedOption, setSelectedOption] = useState<Record<string, string>>({});
  const [ratingScore, setRatingScore] = useState<Record<string, number>>({});
  const [comments, setComments] = useState<Record<string, string>>({});

  const loadSurveys = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/surveys');
      setSurveys(res.surveys || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSurveys();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const options =
        surveyType === 'poll'
          ? optionsText
              .split('\n')
              .map((o) => o.trim())
              .filter(Boolean)
          : [];
      await apiFetch('/surveys', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          survey_type: surveyType,
          options,
          is_anonymous: isAnonymous,
        }),
      });
      toast.success(tr('Survei berhasil diterbitkan.', 'Survey published.'));
      setShowCreate(false);
      setTitle('');
      setDescription('');
      await loadSurveys();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (s: any) => {
    try {
      await apiFetch(`/surveys/${s.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({
          selected_option: s.survey_type === 'poll' ? selectedOption[s.id] : undefined,
          rating_score: s.survey_type !== 'poll' ? ratingScore[s.id] : undefined,
          comment: comments[s.id] || undefined,
        }),
      });
      toast.success(tr('Terima kasih, tanggapan Anda tercatat.', 'Thank you, your response was recorded.'));
      await loadSurveys();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const toggleStatus = async (s: any) => {
    try {
      await apiFetch(`/surveys/${s.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: s.status === 'active' ? 'closed' : 'active' }),
      });
      toast.success(tr('Status survei diperbarui.', 'Survey status updated.'));
      await loadSurveys();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deleteSurvey = async (id: string) => {
    try {
      await apiFetch(`/surveys/${id}`, { method: 'DELETE' });
      toast.success(tr('Survei dihapus.', 'Survey deleted.'));
      await loadSurveys();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <EssSubpageShell title={tr('Survei & Polling', 'Surveys & Polls')}>
      {loading && surveys.length === 0 ? (
        <PageSkeleton />
      ) : (
        <div className="max-w-4xl mx-auto space-y-6 pb-20 md:pb-8">
          {!window.location.pathname.startsWith('/app/') && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                  <BarChart3 className="text-primary" size={24} />
                  {tr('Survei Pulse & eNPS', 'Pulse Surveys & Polls')}
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                  {tr(
                    'Kumpulkan masukan karyawan secara anonim lewat Polling cepat, Pulse rating, dan skor eNPS.',
                    'Collect anonymous team feedback via quick Polls, Pulse ratings, and eNPS.'
                  )}
                </p>
              </div>
              {canManage && (
                <Button type="button" onClick={() => setShowCreate(true)}>
                  <Plus size={15} />
                  {tr('Buat Survei / Polling', 'New Survey / Poll')}
                </Button>
              )}
            </div>
          )}

          <div className="space-y-4">
            {surveys.length === 0 ? (
              <Card>
                <CardContent className="p-10 text-center text-sm text-muted-foreground">
                  {tr('Belum ada survei aktif saat ini.', 'No surveys yet.')}
                </CardContent>
              </Card>
            ) : (
              surveys.map((s) => {
                const canVote = s.status === 'active' && !s.has_responded;
                const maxScale = s.survey_type === 'enps' ? 10 : 5;
                const minScale = s.survey_type === 'enps' ? 0 : 1;
                const scores = Array.from({ length: maxScale - minScale + 1 }, (_, i) => minScale + i);

                return (
                  <Card key={s.id}>
                    <CardContent className="p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant="info" className="text-[10px] uppercase">
                              {s.survey_type}
                            </Badge>
                            <Badge variant={s.status === 'active' ? 'success' : 'secondary'} className="text-[10px] uppercase">
                              {s.status === 'active' ? tr('Aktif', 'Active') : tr('Ditutup', 'Closed')}
                            </Badge>
                            {s.is_anonymous === 1 && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                <Lock size={11} /> {tr('Anonim', 'Anonymous')}
                              </span>
                            )}
                          </div>
                          <h2 className="text-base font-bold text-foreground mt-1.5">{s.title}</h2>
                          {s.description && <p className="text-xs text-muted-foreground mt-0.5">{s.description}</p>}
                        </div>

                        {canManage && (
                          <div className="flex items-center gap-2">
                            <Button type="button" variant="outline" size="sm" onClick={() => toggleStatus(s)}>
                              {s.status === 'active' ? tr('Tutup', 'Close') : tr('Buka Lagi', 'Reopen')}
                            </Button>
                            {isOwnerAdmin && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => deleteSurvey(s.id)}
                                className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                              >
                                <Trash2 size={15} />
                              </Button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Voting Area */}
                      {canVote && (
                        <div className="space-y-3 rounded-xl bg-muted/30 p-4 border border-border">
                          {s.survey_type === 'poll' ? (
                            <div className="space-y-2" role="radiogroup">
                              {(s.options || []).map((opt: string) => {
                                const isSelected = selectedOption[s.id] === opt;
                                return (
                                  <Button
                                    key={opt}
                                    type="button"
                                    role="radio"
                                    aria-checked={isSelected}
                                    variant={isSelected ? 'secondary' : 'outline'}
                                    onClick={() => setSelectedOption((prev) => ({ ...prev, [s.id]: opt }))}
                                    className={`w-full justify-start h-auto py-2.5 px-3.5 text-sm font-normal ${
                                      isSelected ? 'border-primary ring-1 ring-primary font-semibold' : ''
                                    }`}
                                  >
                                    <span
                                      className={`h-4 w-4 shrink-0 rounded-full border flex items-center justify-center ${
                                        isSelected ? 'border-primary' : 'border-muted-foreground/50'
                                      }`}
                                    >
                                      {isSelected && <span className="h-2 w-2 rounded-full bg-primary" />}
                                    </span>
                                    <span>{opt}</span>
                                  </Button>
                                );
                              })}
                            </div>
                          ) : (
                            <div>
                              <p className="text-xs font-semibold text-foreground mb-2">
                                {s.survey_type === 'enps'
                                  ? tr('Seberapa besar kemungkinan Anda merekomendasikan perusahaan ini? (0–10)', 'How likely are you to recommend working here? (0–10)')
                                  : tr('Beri skor kepuasan Anda (1–5)', 'Rate your experience (1–5)')}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {scores.map((num) => (
                                  <Button
                                    key={num}
                                    type="button"
                                    size="icon"
                                    variant={ratingScore[s.id] === num ? 'default' : 'outline'}
                                    onClick={() => setRatingScore((prev) => ({ ...prev, [s.id]: num }))}
                                    className="w-9 h-9 text-xs font-bold"
                                  >
                                    {num}
                                  </Button>
                                ))}
                              </div>
                            </div>
                          )}

                          <Input
                            type="text"
                            value={comments[s.id] || ''}
                            onChange={(e) => setComments((prev) => ({ ...prev, [s.id]: e.target.value }))}
                            placeholder={tr('Tambahkan komentar atau saran (opsional)...', 'Optional comment or feedback...')}
                            className="text-xs"
                          />

                          <Button
                            type="button"
                            disabled={
                              s.survey_type === 'poll' ? !selectedOption[s.id] : ratingScore[s.id] === undefined
                            }
                            onClick={() => handleVote(s)}
                          >
                            {tr('Kirim Jawaban', 'Submit Response')}
                          </Button>
                        </div>
                      )}

                      {s.has_responded && (
                        <Badge variant="success" className="gap-1.5 px-3 py-1.5 text-xs">
                          <CheckCircle2 size={14} />
                          {tr('Anda telah mengisi survei ini.', 'You have already responded to this survey.')}
                        </Badge>
                      )}

                      {/* Aggregate Results */}
                      <div className="space-y-2 pt-2 border-t border-border">
                        <div className="flex flex-wrap items-center justify-between text-xs text-muted-foreground">
                          <span>
                            {tr('Total Tanggapan:', 'Total Responses:')} <strong className="text-foreground">{s.total_responses}</strong>
                          </span>
                          {s.avg_score !== null && (
                            <span>
                              {tr('Rata-rata:', 'Average:')}{' '}
                              <strong className="text-primary">{s.avg_score}</strong>
                              {s.enps_score !== null && (
                                <span className="ml-3">
                                  eNPS: <strong className="text-emerald-600">{s.enps_score}</strong>
                                </span>
                              )}
                            </span>
                          )}
                        </div>

                        {s.survey_type === 'poll' && (s.options || []).length > 0 && (
                          <div className="space-y-1.5">
                            {(s.options || []).map((opt: string) => {
                              const cnt = s.option_counts?.[opt] || 0;
                              const pct = s.total_responses > 0 ? Math.round((cnt / s.total_responses) * 100) : 0;
                              return (
                                <div key={opt} className="space-y-1">
                                  <div className="flex justify-between text-xs">
                                    <span className="font-medium text-foreground">{opt}</span>
                                    <span className="text-muted-foreground">{cnt} ({pct}%)</span>
                                  </div>
                                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                                    <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {canManage && Array.isArray(s.recent_comments) && s.recent_comments.length > 0 && (
                          <div className="pt-2 space-y-1">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                              {tr('Masukan Terbaru', 'Recent Comments')}
                            </p>
                            {s.recent_comments.map((c: string, i: number) => (
                              <div key={i} className="rounded-lg bg-muted/40 px-3 py-1.5 text-xs text-foreground">
                                “{c}”
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>

          {/* Create Survey Dialog */}
          <Dialog open={showCreate} onOpenChange={setShowCreate}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{tr('Buat Survei / Polling Baru', 'Create Survey / Poll')}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="flex min-h-0 flex-1 flex-col">
                <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 space-y-4">
                  <div className="space-y-1">
                    <Label>{tr('Jenis Survei', 'Type')}</Label>
                    <Select value={surveyType} onValueChange={(v) => setSurveyType(v as any)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="poll">{tr('Polling Pilihan Ganda', 'Multiple-Choice Poll')}</SelectItem>
                        <SelectItem value="pulse">{tr('Survei Pulse (Skor 1–5)', 'Pulse Survey (1–5 Scale)')}</SelectItem>
                        <SelectItem value="enps">{tr('eNPS Karyawan (Skor 0–10)', 'Employee eNPS (0–10 Scale)')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label>{tr('Pertanyaan / Judul', 'Title / Question')}</Label>
                    <Input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label>{tr('Deskripsi (Opsional)', 'Description')}</Label>
                    <Textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>

                  {surveyType === 'poll' && (
                    <div className="space-y-1">
                      <Label>{tr('Pilihan Jawaban (1 per baris)', 'Options (one per line)')}</Label>
                      <Textarea
                        rows={4}
                        value={optionsText}
                        onChange={(e) => setOptionsText(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <Switch id="survey-anon" checked={isAnonymous} onCheckedChange={setIsAnonymous} />
                    <Label htmlFor="survey-anon" className="cursor-pointer">
                      {tr('Sembunyikan identitas pengisi (Anonim)', 'Keep responses anonymous')}
                    </Label>
                  </div>
                </div>

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                    {tr('Batal', 'Cancel')}
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? tr('Menyimpan...', 'Saving...') : tr('Terbitkan Survei', 'Publish Survey')}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </EssSubpageShell>
  );
};
