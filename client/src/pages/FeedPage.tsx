import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Heart,
  ThumbsUp,
  PartyPopper,
  Award,
  MessageCircle,
  Send,
  Image as ImageIcon,
  Pin,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch, getToken } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { PageSkeleton } from '../components/Skeleton';
import { EssSubpageShell, EssFab } from '../components/EssSubpageShell';

const BADGES = [
  { id: 'team_player', idLabel: 'Team Player', enLabel: 'Team Player' },
  { id: 'problem_solver', idLabel: 'Problem Solver', enLabel: 'Problem Solver' },
  { id: 'customer_hero', idLabel: 'Customer Hero', enLabel: 'Customer Hero' },
  { id: 'mentor', idLabel: 'Best Mentor', enLabel: 'Best Mentor' },
  { id: 'innovator', idLabel: 'Innovator', enLabel: 'Innovator' },
];

const REACTIONS = [
  { id: 'like', label: 'Suka', enLabel: 'Like', icon: ThumbsUp },
  { id: 'celebrate', label: 'Rayakan', enLabel: 'Celebrate', icon: PartyPopper },
  { id: 'love', label: 'Apresiasi', enLabel: 'Love', icon: Heart },
  { id: 'clap', label: 'Salut', enLabel: 'Clap', icon: Sparkles },
];

export const FeedPage: React.FC = () => {
  const { user, isOwnerAdmin } = useAuth();
  const { tr } = useLanguage();
  const [posts, setPosts] = useState<any[]>([]);
  const [directory, setDirectory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [postType, setPostType] = useState<'post' | 'kudos'>('post');
  const [content, setContent] = useState('');
  const [kudosRecipientId, setKudosRecipientId] = useState('');
  const [kudosBadge, setKudosBadge] = useState('team_player');
  const [isPinned, setIsPinned] = useState(false);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showComposer, setShowComposer] = useState(false);
  const [reactorsModalPost, setReactorsModalPost] = useState<any>(null);
  const [commentText, setCommentText] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const token = getToken();

  const loadData = async () => {
    setLoading(true);
    try {
      const [feedRes, dirRes] = await Promise.all([
        apiFetch('/feed'),
        apiFetch('/employees/directory').catch(() => ({ directory: [] })),
      ]);
      setPosts(feedRes.posts || []);
      setDirectory((dirRes.directory || []).filter((e: any) => e.id !== user?.employeeId));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImageBase64(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch('/feed', {
        method: 'POST',
        body: JSON.stringify({
          post_type: postType,
          content,
          kudos_recipient_id: postType === 'kudos' ? kudosRecipientId : undefined,
          kudos_badge: postType === 'kudos' ? kudosBadge : undefined,
          is_pinned: isOwnerAdmin && isPinned,
          image_base64: imageBase64 || undefined,
        }),
      });
      setContent('');
      setKudosRecipientId('');
      setImageBase64(null);
      setIsPinned(false);
      setShowComposer(false);
      await loadData();
    } catch (err: any) {
      setError(err?.message || tr('Gagal mengirim postingan.', 'Failed to post.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReact = async (postId: string, reaction: string) => {
    await apiFetch(`/feed/${postId}/react`, {
      method: 'POST',
      body: JSON.stringify({ reaction }),
    });
    await loadData();
  };

  const handleComment = async (postId: string) => {
    const msg = (commentText[postId] || '').trim();
    if (!msg) return;
    await apiFetch(`/feed/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content: msg }),
    });
    setCommentText((prev) => ({ ...prev, [postId]: '' }));
    await loadData();
  };

  const handleDelete = async (postId: string) => {
    await apiFetch(`/feed/${postId}`, { method: 'DELETE' });
    await loadData();
  };

  const mediaUrl = (path?: string | null) => {
    if (!path) return null;
    if (!token) return path;
    return `${path}${path.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
  };

  return (
    <EssSubpageShell
      title={tr('Sosial Feed & Kudos', 'Feed & Kudos')}
    >
    {loading && posts.length === 0 ? (
      <PageSkeleton />
    ) : (
    <div className="max-w-3xl mx-auto space-y-6 pb-20 md:pb-8">
      {!window.location.pathname.startsWith('/app/') && (
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Sparkles className="text-blue-600" size={24} />
          {tr('Sosial Feed & Kudos', 'Social Feed & Kudos')}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {tr(
            'Bagikan pembaruan tim atau kirimkan apresiasi Kudos ke rekan kerja.',
            'Share team updates or send peer Kudos to recognize great work.'
          )}
        </p>
      </div>
      )}

      {/* Composer Modal */}
      {showComposer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowComposer(false);
          }}
        >
          <form
            onSubmit={handleCreatePost}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPostType('post')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    postType === 'post' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tr('Update Biasa', 'General Update')}
                </button>
                <button
                  type="button"
                  onClick={() => setPostType('kudos')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                    postType === 'kudos' ? 'bg-amber-500 text-white' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                  }`}
                >
                  <Award size={14} />
                  {tr('Kirim Kudos', 'Send Kudos')}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label={tr('Tutup', 'Close')}
              >
                <X size={18} />
              </button>
            </div>

        {postType === 'kudos' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
            <div>
              <label className="block text-[11px] font-semibold text-amber-900 mb-1">
                {tr('Penerima Kudos', 'Recipient')}
              </label>
              <select
                value={kudosRecipientId}
                onChange={(e) => setKudosRecipientId(e.target.value)}
                className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                required
              >
                <option value="">{tr('-- Pilih Rekan Kerja --', '-- Select Colleague --')}</option>
                {directory.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} {emp.department_name ? `(${emp.department_name})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-amber-900 mb-1">
                {tr('Lencana Apresiasi', 'Badge')}
              </label>
              <select
                value={kudosBadge}
                onChange={(e) => setKudosBadge(e.target.value)}
                className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-medium text-slate-800"
              >
                {BADGES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {tr(b.idLabel, b.enLabel)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={3}
          placeholder={
            postType === 'kudos'
              ? tr('Ceritakan mengapa rekan kerja ini layak mendapat apresiasi...', 'Share why your colleague deserves recognition...')
              : tr('Apa yang ingin Anda bagikan dengan tim hari ini?', 'Share an update or milestone with your team...')
          }
          className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
        />

        {imageBase64 && (
          <div className="relative inline-block">
            <img src={imageBase64} alt="Preview" className="max-h-48 rounded-xl border border-slate-200 object-cover" />
            <button
              type="button"
              onClick={() => setImageBase64(null)}
              className="absolute top-2 right-2 p-1 rounded-full bg-slate-900/70 text-white hover:bg-slate-900 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer">
              <ImageIcon size={16} />
              <span>{tr('Lampirkan Foto', 'Add Photo')}</span>
              <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
            </label>
            {isOwnerAdmin && (
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <Pin size={13} />
                <span>{tr('Sematkan', 'Pin post')}</span>
              </label>
            )}
          </div>
          <button
            type="submit"
            disabled={submitting || !content.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            <Send size={14} />
            {submitting ? tr('Mengirim...', 'Posting...') : tr('Terbitkan', 'Post')}
          </button>
        </div>
      </form>
        </div>
      )}

      {/* Feed stream */}
      <div className="space-y-4">
        {posts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            {tr('Belum ada postingan di feed perusahaan.', 'No posts yet. Be the first to share!')}
          </div>
        ) : (
          posts.map((post) => (
            <article key={post.id} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {post.author_photo_url ? (
                    <img
                      src={mediaUrl(post.author_photo_url) || undefined}
                      alt={post.author_name}
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center shrink-0">
                      {String(post.author_name || 'U').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-slate-900 truncate">{post.author_name}</span>
                      {post.is_pinned === 1 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                          <Pin size={10} /> {tr('Disematkan', 'Pinned')}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {post.author_job_title || tr('Anggota Tim', 'Team Member')} · {new Date(post.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                {(isOwnerAdmin || post.author_user_id === user?.id) && (
                  <button
                    type="button"
                    onClick={() => handleDelete(post.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title={tr('Hapus', 'Delete')}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>

              {post.post_type === 'kudos' && post.kudos_recipient_name && (
                <div className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 px-3.5 py-2.5">
                  <div className="w-9 h-9 rounded-full bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <Award size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-amber-950">
                      {tr('Kudos untuk', 'Kudos to')} {post.kudos_recipient_name}
                    </p>
                    <p className="text-[11px] font-semibold text-amber-700 uppercase tracking-wide">
                      {BADGES.find((b) => b.id === post.kudos_badge)?.enLabel || post.kudos_badge || 'Team Player'}
                    </p>
                  </div>
                </div>
              )}

              <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">{post.content}</p>

              {post.image_url && (
                <img
                  src={mediaUrl(post.image_url) || undefined}
                  alt="Post"
                  className="max-h-96 w-full rounded-xl object-cover border border-slate-100"
                />
              )}

              {/* Reactions */}
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                {REACTIONS.map((r) => {
                  const Icon = r.icon;
                  const count = post.reaction_counts?.[r.id] || 0;
                  const active = post.my_reaction === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleReact(post.id, r.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <Icon size={13} />
                      <span>{tr(r.label, r.enLabel)}</span>
                      {count > 0 && <span className="text-[11px] opacity-90">({count})</span>}
                    </button>
                  );
                })}
                <span className="ml-auto inline-flex items-center gap-1 text-xs text-slate-400">
                  <MessageCircle size={13} />
                  {post.comments?.length || 0}
                </span>
              </div>

              {Array.isArray(post.reactors) && post.reactors.length > 0 && (
                <button
                  type="button"
                  onClick={() => setReactorsModalPost(post)}
                  className="text-left text-[11px] text-slate-500 hover:text-slate-800 hover:underline cursor-pointer"
                >
                  {post.reactors.length <= 3
                    ? post.reactors.map((r: any) => r.name).join(', ')
                    : `${post.reactors
                        .slice(0, 2)
                        .map((r: any) => r.name)
                        .join(', ')} +${post.reactors.length - 2} ${tr('lainnya', 'others')}`}
                </button>
              )}

              {/* Comments */}
              <div className="space-y-2 pt-1">
                {(post.comments || []).map((cm: any) => (
                  <div key={cm.id} className="rounded-xl bg-slate-50 px-3 py-2 text-xs">
                    <span className="font-bold text-slate-800 mr-2">{cm.author_name}:</span>
                    <span className="text-slate-700">{cm.content}</span>
                  </div>
                ))}
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={commentText[post.id] || ''}
                    onChange={(e) => setCommentText((prev) => ({ ...prev, [post.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleComment(post.id);
                      }
                    }}
                    placeholder={tr('Tulis komentar...', 'Write a comment...')}
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleComment(post.id)}
                    className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    {tr('Kirim', 'Send')}
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
    )}
    {reactorsModalPost && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) setReactorsModalPost(null);
        }}
      >
        <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h4 className="text-sm font-bold text-slate-900">
              {tr('Reaksi', 'Reactions')} ({reactorsModalPost.reactors?.length || 0})
            </h4>
            <button
              type="button"
              onClick={() => setReactorsModalPost(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {(reactorsModalPost.reactors || []).map((item: any, idx: number) => {
              const rDef = REACTIONS.find((r) => r.id === item.reaction);
              const Icon = rDef?.icon || ThumbsUp;
              return (
                <div key={`${item.name}-${idx}`} className="flex items-center justify-between py-2 text-xs">
                  <span className="font-semibold text-slate-800">{item.name}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    <Icon size={11} />
                    {rDef ? tr(rDef.label, rDef.enLabel) : item.reaction}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    )}
    {!showComposer && (
      <EssFab
        onClick={() => {
          setError(null);
          setShowComposer(true);
        }}
        label={tr('Buat Post', 'New Post')}
      />
    )}
    </EssSubpageShell>
  );
};
