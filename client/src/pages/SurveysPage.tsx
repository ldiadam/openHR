import React, { useEffect, useState } from 'react';
import { BarChart3, Plus, CheckCircle2, Lock, X, Trash2 } from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { EssSubpageShell } from '../components/EssSubpageShell';
import { PageSkeleton } from '../components/Skeleton';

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
      setShowCreate(false);
      setTitle('');
      setDescription('');
      await loadSurveys();
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (s: any) => {
    await apiFetch(`/surveys/${s.id}/respond`, {
      method: 'POST',
      body: JSON.stringify({
        selected_option: s.survey_type === 'poll' ? selectedOption[s.id] : undefined,
        rating_score: s.survey_type !== 'poll' ? ratingScore[s.id] : undefined,
        comment: comments[s.id] || undefined,
      }),
    });
    await loadSurveys();
  };

  const toggleStatus = async (s: any) => {
    await apiFetch(`/surveys/${s.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: s.status === 'active' ? 'closed' : 'active' }),
    });
    await loadSurveys();
  };

  const deleteSurvey = async (id: string) => {
    await apiFetch(`/surveys/${id}`, { method: 'DELETE' });
    await loadSurveys();
  };

  return (
    <EssSubpageShell
      title={tr('Survei & Polling', 'Surveys & Polls')}
    >
    {loading && surveys.length === 0 ? (
      <PageSkeleton />
    ) : (
    <div className="max-w-4xl mx-auto space-y-6 pb-20 md:pb-8">
      {!window.location.pathname.startsWith('/app/') && (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="text-indigo-600" size={24} />
            {tr('Survei Pulse & eNPS', 'Pulse Surveys & Polls')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {tr(
              'Kumpulkan masukan karyawan secara anonim lewat Polling cepat, Pulse rating, dan skor eNPS.',
              'Collect anonymous team feedback via quick Polls, Pulse ratings, and eNPS.'
            )}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus size={15} />
            {tr('Buat Survei / Polling', 'New Survey / Poll')}
          </button>
        )}
      </div>
      )}

      <div className="space-y-4">
        {surveys.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            {tr('Belum ada survei aktif saat ini.', 'No surveys yet.')}
          </div>
        ) : (
          surveys.map((s) => {
            const canVote = s.status === 'active' && !s.has_responded;
            const maxScale = s.survey_type === 'enps' ? 10 : 5;
            const minScale = s.survey_type === 'enps' ? 0 : 1;
            const scores = Array.from({ length: maxScale - minScale + 1 }, (_, i) => minScale + i);

            return (
              <div key={s.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                        {s.survey_type}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          s.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {s.status === 'active' ? tr('Aktif', 'Active') : tr('Ditutup', 'Closed')}
                      </span>
                      {s.is_anonymous === 1 && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <Lock size={11} /> {tr('Anonim', 'Anonymous')}
                        </span>
                      )}
                    </div>
                    <h2 className="text-base font-bold text-slate-900 mt-1.5">{s.title}</h2>
                    {s.description && <p className="text-xs text-slate-600 mt-0.5">{s.description}</p>}
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleStatus(s)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        {s.status === 'active' ? tr('Tutup', 'Close') : tr('Buka Lagi', 'Reopen')}
                      </button>
                      {isOwnerAdmin && (
                        <button
                          type="button"
                          onClick={() => deleteSurvey(s.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Voting Area */}
                {canVote && (
                  <div className="space-y-3 rounded-xl bg-slate-50 p-4 border border-slate-200/70">
                    {s.survey_type === 'poll' ? (
                      <div className="space-y-2">
                        {(s.options || []).map((opt: string) => (
                          <label
                            key={opt}
                            className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm cursor-pointer transition ${
                              selectedOption[s.id] === opt
                                ? 'border-indigo-600 bg-indigo-50/70 font-semibold text-indigo-950'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`poll-${s.id}`}
                              checked={selectedOption[s.id] === opt}
                              onChange={() => setSelectedOption((prev) => ({ ...prev, [s.id]: opt }))}
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <div>
                        <p className="text-xs font-semibold text-slate-700 mb-2">
                          {s.survey_type === 'enps'
                            ? tr('Seberapa besar kemungkinan Anda merekomendasikan perusahaan ini? (0–10)', 'How likely are you to recommend working here? (0–10)')
                            : tr('Beri skor kepuasan Anda (1–5)', 'Rate your experience (1–5)')}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {scores.map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => setRatingScore((prev) => ({ ...prev, [s.id]: num }))}
                              className={`w-9 h-9 rounded-lg text-xs font-bold border transition cursor-pointer ${
                                ratingScore[s.id] === num
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-400'
                              }`}
                            >
                              {num}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <input
                      type="text"
                      value={comments[s.id] || ''}
                      onChange={(e) => setComments((prev) => ({ ...prev, [s.id]: e.target.value }))}
                      placeholder={tr('Tambahkan komentar atau saran (opsional)...', 'Optional comment or feedback...')}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />

                    <button
                      type="button"
                      disabled={
                        s.survey_type === 'poll' ? !selectedOption[s.id] : ratingScore[s.id] === undefined
                      }
                      onClick={() => handleVote(s)}
                      className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                    >
                      {tr('Kirim Jawaban', 'Submit Response')}
                    </button>
                  </div>
                )}

                {s.has_responded && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg">
                    <CheckCircle2 size={14} />
                    {tr('Anda telah mengisi survei ini.', 'You have already responded to this survey.')}
                  </div>
                )}

                {/* Aggregate Results */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center justify-between text-xs text-slate-500">
                    <span>
                      {tr('Total Tanggapan:', 'Total Responses:')} <strong className="text-slate-900">{s.total_responses}</strong>
                    </span>
                    {s.avg_score !== null && (
                      <span>
                        {tr('Rata-rata:', 'Average:')}{' '}
                        <strong className="text-indigo-700">{s.avg_score}</strong>
                        {s.enps_score !== null && (
                          <span className="ml-3">
                            eNPS: <strong className="text-emerald-700">{s.enps_score}</strong>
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
                              <span className="font-medium text-slate-700">{opt}</span>
                              <span className="text-slate-500">{cnt} ({pct}%)</span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                              <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {canManage && Array.isArray(s.recent_comments) && s.recent_comments.length > 0 && (
                    <div className="pt-2 space-y-1">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                        {tr('Masukan Terbaru', 'Recent Comments')}
                      </p>
                      {s.recent_comments.map((c: string, i: number) => (
                        <div key={i} className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
                          “{c}”
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden rounded-3xl shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
              <h3 className="font-bold text-slate-900">{tr('Buat Survei / Polling Baru', 'Create Survey / Poll')}</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Jenis Survei', 'Type')}</label>
                <select
                  value={surveyType}
                  onChange={(e) => setSurveyType(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="poll">{tr('Polling Pilihan Ganda', 'Multiple-Choice Poll')}</option>
                  <option value="pulse">{tr('Survei Pulse (Skor 1–5)', 'Pulse Survey (1–5 Scale)')}</option>
                  <option value="enps">{tr('eNPS Karyawan (Skor 0–10)', 'Employee eNPS (0–10 Scale)')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Pertanyaan / Judul', 'Title / Question')}</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('Deskripsi (Opsional)', 'Description')}</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              {surveyType === 'poll' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {tr('Pilihan Jawaban (1 per baris)', 'Options (one per line)')}
                  </label>
                  <textarea
                    rows={4}
                    value={optionsText}
                    onChange={(e) => setOptionsText(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                />
                {tr('Sembunyikan identitas pengisi (Anonim)', 'Keep responses anonymous')}
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  {tr('Batal', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? tr('Menyimpan...', 'Saving...') : tr('Terbitkan Survei', 'Publish Survey')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    )}
    </EssSubpageShell>
  );
};
