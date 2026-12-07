import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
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
  const [commentText, setCommentText] = useState<Record<string, string>>({});
  const token = getToken();

  const loadFeed = async () => {
    const feedRes = await apiFetch('/feed');
    setPosts(feedRes.posts || []);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [feedRes, dirRes] = await Promise.all([
        apiFetch('/feed'),
        apiFetch('/employees/directory').catch(() => ({ directory: [] })),
      ]);
      setPosts(feedRes.posts || []);
      setDirectory((dirRes.directory || []).filter((e: any) => e.id !== user?.employeeId));
    } catch (err: any) {
      toast.error(err?.message || tr('Gagal memuat feed.', 'Failed to load feed.'));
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
    if (postType === 'kudos' && !kudosRecipientId) {
      toast.error(tr('Pilih penerima Kudos terlebih dahulu.', 'Please select a Kudos recipient.'));
      return;
    }
    setSubmitting(true);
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
      toast.success(tr('Postingan diterbitkan.', 'Post published.'));
      await loadFeed();
    } catch (err: any) {
      toast.error(err?.message || tr('Gagal mengirim postingan.', 'Failed to post.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReact = async (postId: string, reaction: string) => {
    try {
      const res = await apiFetch(`/feed/${postId}/react`, {
        method: 'POST',
        body: JSON.stringify({ reaction }),
      });
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                reaction_counts: res.reaction_counts ?? p.reaction_counts,
                reaction_users: res.reaction_users ?? p.reaction_users,
                reactors: res.reactors ?? p.reactors,
                total_reactions: res.total_reactions ?? p.total_reactions,
                my_reaction: res.my_reaction !== undefined ? res.my_reaction : p.my_reaction,
              }
            : p
        )
      );
    } catch (err: any) {
      toast.error(err?.message || tr('Gagal mengirim reaksi.', 'Failed to react.'));
    }
  };

  const handleComment = async (postId: string) => {
    const msg = (commentText[postId] || '').trim();
    if (!msg) return;
    try {
      await apiFetch(`/feed/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: msg }),
      });
      setCommentText((prev) => ({ ...prev, [postId]: '' }));
      await loadFeed();
    } catch (err: any) {
      toast.error(err?.message || tr('Gagal mengirim komentar.', 'Failed to comment.'));
    }
  };

  const handleDelete = async (postId: string) => {
    try {
      await apiFetch(`/feed/${postId}`, { method: 'DELETE' });
      toast.success(tr('Postingan dihapus.', 'Post deleted.'));
      await loadFeed();
    } catch (err: any) {
      toast.error(err?.message || tr('Gagal menghapus postingan.', 'Failed to delete post.'));
    }
  };

  const mediaUrl = (path?: string | null) => {
    if (!path) return null;
    if (!token) return path;
    return `${path}${path.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
  };

  return (
    <EssSubpageShell title={tr('Sosial Feed & Kudos', 'Feed & Kudos')}>
      {loading && posts.length === 0 ? (
        <PageSkeleton />
      ) : (
        <div className="max-w-3xl mx-auto space-y-6 pb-20 md:pb-8">
          {!window.location.pathname.startsWith('/app/') && (
            <div>
              <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                <Sparkles className="text-primary" size={24} />
                {tr('Sosial Feed & Kudos', 'Social Feed & Kudos')}
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                {tr(
                  'Bagikan pembaruan tim atau kirimkan apresiasi Kudos ke rekan kerja.',
                  'Share team updates or send peer Kudos to recognize great work.'
                )}
              </p>
            </div>
          )}

          {/* Composer Dialog */}
          <Dialog open={showComposer} onOpenChange={setShowComposer}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{tr('Buat Postingan', 'Create Post')}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreatePost} className="flex min-h-0 flex-1 flex-col">
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={postType === 'post' ? 'default' : 'secondary'}
                      onClick={() => setPostType('post')}
                      className="rounded-full"
                    >
                      {tr('Update Biasa', 'General Update')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={postType === 'kudos' ? 'default' : 'outline'}
                      onClick={() => setPostType('kudos')}
                      className={postType === 'kudos' ? 'rounded-full bg-amber-500 text-white hover:bg-amber-600' : 'rounded-full border-amber-500/40 text-amber-600 hover:bg-amber-500/10'}
                    >
                      <Award size={14} />
                      {tr('Kirim Kudos', 'Send Kudos')}
                    </Button>
                  </div>

                  {postType === 'kudos' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
                      <div className="space-y-1">
                        <Label className="text-[11px]">{tr('Penerima Kudos', 'Recipient')}</Label>
                        <Select
                          value={kudosRecipientId || '__none__'}
                          onValueChange={(v) => setKudosRecipientId(v === '__none__' ? '' : v)}
                        >
                          <SelectTrigger className="text-xs">
                            <SelectValue placeholder={tr('-- Pilih Rekan Kerja --', '-- Select Colleague --')} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">{tr('-- Pilih Rekan Kerja --', '-- Select Colleague --')}</SelectItem>
                            {directory.map((emp) => (
                              <SelectItem key={emp.id} value={emp.id}>
                                {emp.full_name} {emp.department_name ? `(${emp.department_name})` : ''}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px]">{tr('Lencana Apresiasi', 'Badge')}</Label>
                        <Select value={kudosBadge} onValueChange={setKudosBadge}>
                          <SelectTrigger className="text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {BADGES.map((b) => (
                              <SelectItem key={b.id} value={b.id}>
                                {tr(b.idLabel, b.enLabel)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}

                  <Textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    rows={3}
                    placeholder={
                      postType === 'kudos'
                        ? tr('Ceritakan mengapa rekan kerja ini layak mendapat apresiasi...', 'Share why your colleague deserves recognition...')
                        : tr('Apa yang ingin Anda bagikan dengan tim hari ini?', 'Share an update or milestone with your team...')
                    }
                  />

                  {imageBase64 && (
                    <div className="relative inline-block">
                      <img src={imageBase64} alt="Preview" className="max-h-48 rounded-xl border border-border object-cover" />
                      <Button
                        type="button"
                        size="icon"
                        variant="secondary"
                        onClick={() => setImageBase64(null)}
                        className="absolute top-2 right-2 h-7 w-7 rounded-full"
                      >
                        <X size={14} />
                      </Button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <Button asChild type="button" variant="outline" size="sm">
                      <label className="cursor-pointer">
                        <ImageIcon size={14} />
                        <span>{tr('Lampirkan Foto', 'Add Photo')}</span>
                        <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
                      </label>
                    </Button>
                    {isOwnerAdmin && (
                      <div className="flex items-center gap-2">
                        <Switch id="feed-pin" checked={isPinned} onCheckedChange={setIsPinned} />
                        <Label htmlFor="feed-pin" className="inline-flex items-center gap-1 cursor-pointer">
                          <Pin size={13} />
                          <span>{tr('Sematkan', 'Pin post')}</span>
                        </Label>
                      </div>
                    )}
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setShowComposer(false)}>
                    {tr('Batal', 'Cancel')}
                  </Button>
                  <Button type="submit" disabled={submitting || !content.trim()}>
                    <Send size={14} />
                    {submitting ? tr('Mengirim...', 'Posting...') : tr('Terbitkan', 'Post')}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* Feed stream */}
          <div className="space-y-4">
            {posts.length === 0 ? (
              <Card>
                <CardContent className="p-10 text-center text-sm text-muted-foreground">
                  {tr('Belum ada postingan di feed perusahaan.', 'No posts yet. Be the first to share!')}
                </CardContent>
              </Card>
            ) : (
              posts.map((post) => (
                <Card key={post.id}>
                  <CardContent className="p-4 sm:p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {post.author_photo_url ? (
                          <img
                            src={mediaUrl(post.author_photo_url) || undefined}
                            alt={post.author_name}
                            className="w-10 h-10 rounded-full object-cover border border-border shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground font-bold text-xs flex items-center justify-center shrink-0">
                            {String(post.author_name || 'U').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-foreground truncate">{post.author_name}</span>
                            {post.is_pinned === 1 && (
                              <Badge variant="info" className="gap-1 text-[10px]">
                                <Pin size={10} /> {tr('Disematkan', 'Pinned')}
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground">
                            {post.author_job_title || tr('Anggota Tim', 'Team Member')} · {new Date(post.created_at).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      {(isOwnerAdmin || post.author_user_id === user?.id) && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(post.id)}
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          title={tr('Hapus', 'Delete')}
                        >
                          <Trash2 size={15} />
                        </Button>
                      )}
                    </div>

                    {post.post_type === 'kudos' && post.kudos_recipient_name && (
                      <div className="flex items-center gap-3 rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2.5">
                        <div className="w-9 h-9 rounded-full bg-amber-500 text-white flex items-center justify-center shrink-0">
                          <Award size={18} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-foreground">
                            {tr('Kudos untuk', 'Kudos to')} {post.kudos_recipient_name}
                          </p>
                          <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wide">
                            {BADGES.find((b) => b.id === post.kudos_badge)?.enLabel || post.kudos_badge || 'Team Player'}
                          </p>
                        </div>
                      </div>
                    )}

                    <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{post.content}</p>

                    {post.image_url && (
                      <img
                        src={mediaUrl(post.image_url) || undefined}
                        alt="Post"
                        className="max-h-96 w-full rounded-xl object-cover border border-border"
                      />
                    )}

                    {/* Reactions */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border">
                      {REACTIONS.map((r) => {
                        const Icon = r.icon;
                        const count = post.reaction_counts?.[r.id] || 0;
                        const active = post.my_reaction === r.id;
                        const reactorNames = (post.reactors || [])
                          .filter((item: any) => item.reaction === r.id)
                          .map((item: any) => item.name)
                          .join(', ');
                        return (
                          <div key={r.id} className="relative group">
                            <Button
                              type="button"
                              size="sm"
                              variant={active ? 'default' : 'secondary'}
                              onClick={() => handleReact(post.id, r.id)}
                              title={reactorNames || undefined}
                              className="h-7 rounded-full px-3 text-xs"
                            >
                              <Icon size={13} />
                              <span>{tr(r.label, r.enLabel)}</span>
                              {count > 0 && <span className="text-[11px] opacity-90">({count})</span>}
                            </Button>
                            {reactorNames && (
                              <div className="pointer-events-none absolute bottom-full left-0 mb-1.5 z-20 hidden group-hover:block w-max max-w-xs rounded-lg bg-popover border border-border px-2.5 py-1.5 text-[11px] font-medium text-popover-foreground shadow-lg">
                                {reactorNames}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      <span className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <MessageCircle size={13} />
                        {post.comments?.length || 0}
                      </span>
                    </div>

                    {/* Comments */}
                    <div className="space-y-2 pt-1">
                      {(post.comments || []).map((cm: any) => (
                        <div key={cm.id} className="rounded-xl bg-muted/40 px-3 py-2 text-xs">
                          <span className="font-bold text-foreground mr-2">{cm.author_name}:</span>
                          <span className="text-muted-foreground">{cm.content}</span>
                        </div>
                      ))}
                      <div className="flex gap-2 pt-1">
                        <Input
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
                          className="flex-1 h-8 text-xs"
                        />
                        <Button type="button" size="sm" onClick={() => handleComment(post.id)}>
                          {tr('Kirim', 'Send')}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      )}
      {!showComposer && (
        <EssFab
          onClick={() => setShowComposer(true)}
          label={tr('Buat Post', 'New Post')}
        />
      )}
    </EssSubpageShell>
  );
};
