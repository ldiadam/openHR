import { Hono } from 'hono';
import { Bindings } from '../types';
import { AuthContext, authMiddleware } from '../middleware/auth';
import { getFile, normalizeStoredImage, putFile } from '../services/storage';
import { makeId } from '../utils/id';

export const feedRoutes = new Hono<{ Bindings: Bindings; Variables: AuthContext }>();

feedRoutes.use('*', authMiddleware);

function summarizePostReactions(postReacts: any[], userId: string) {
  const reaction_counts: Record<string, number> = {};
  const reaction_users: Record<string, string[]> = {};
  const reactors: Array<{ name: string; reaction: string }> = [];
  let my_reaction: string | null = null;
  for (const r of postReacts) {
    reaction_counts[r.reaction] = (reaction_counts[r.reaction] || 0) + 1;
    if (!reaction_users[r.reaction]) reaction_users[r.reaction] = [];
    const name = String(r.user_name || 'User');
    reaction_users[r.reaction].push(name);
    reactors.push({ name, reaction: r.reaction });
    if (r.user_id === userId) my_reaction = r.reaction;
  }
  return {
    reaction_counts,
    reaction_users,
    reactors,
    total_reactions: postReacts.length,
    my_reaction,
  };
}

function decodeBase64Image(raw: string): { bytes: Uint8Array; contentType: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let contentType = 'image/jpeg';
  let b64 = trimmed;
  const commaIdx = trimmed.indexOf(',');
  if (trimmed.startsWith('data:') && commaIdx > 0) {
    const mimeMatch = trimmed.slice(0, commaIdx).match(/:(.*?);/);
    if (mimeMatch) contentType = mimeMatch[1].toLowerCase();
    b64 = trimmed.slice(commaIdx + 1);
  }
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, contentType };
}

feedRoutes.get('/', async (c) => {
  const user = c.get('user');
  const [postsRes, reactsRes, commentsRes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT p.*,
              COALESCE(ae.full_name, u.email) as author_name,
              ae.job_title as author_job_title,
              ae.photo_key as author_photo_key,
              rec.full_name as kudos_recipient_name,
              rec.job_title as kudos_recipient_job_title,
              rec.photo_key as kudos_recipient_photo_key
       FROM social_posts p
       LEFT JOIN users u ON p.author_user_id = u.id
       LEFT JOIN employees ae ON p.author_employee_id = ae.id
       LEFT JOIN employees rec ON p.kudos_recipient_id = rec.id
       ORDER BY p.is_pinned DESC, p.created_at DESC
       LIMIT 60`
    ).all<any>(),
    c.env.DB.prepare(
      `SELECT sr.post_id, sr.user_id, sr.reaction, COALESCE(e.full_name, u.email, 'User') as user_name
       FROM social_reactions sr
       LEFT JOIN users u ON sr.user_id = u.id
       LEFT JOIN employees e ON u.employee_id = e.id`
    ).all<any>(),
    c.env.DB.prepare(
      `SELECT cm.*, COALESCE(e.full_name, u.email) as author_name, e.photo_key as author_photo_key
       FROM social_comments cm
       LEFT JOIN users u ON cm.author_user_id = u.id
       LEFT JOIN employees e ON cm.author_employee_id = e.id
       ORDER BY cm.created_at ASC`
    ).all<any>(),
  ]);

  const reactions = reactsRes.results || [];
  const comments = commentsRes.results || [];

  const posts = (postsRes.results || []).map((p: any) => {
    const postReacts = reactions.filter((r: any) => r.post_id === p.id);
    const reactionSummary = summarizePostReactions(postReacts, user.userId);
    const postComments = comments
      .filter((cm: any) => cm.post_id === p.id)
      .map((cm: any) => ({
        ...cm,
        author_photo_url: cm.author_photo_key ? `/api/employees/${cm.author_employee_id}/photo` : null,
      }));
    return {
      ...p,
      author_photo_url: p.author_photo_key ? `/api/employees/${p.author_employee_id}/photo` : null,
      kudos_recipient_photo_url: p.kudos_recipient_photo_key ? `/api/employees/${p.kudos_recipient_id}/photo` : null,
      image_url: p.image_key ? `/api/feed/${p.id}/image` : null,
      ...reactionSummary,
      comments: postComments,
    };
  });

  return c.json({ posts });
});

feedRoutes.post('/', async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const content = String(body.content || '').trim();
  const postType = body.post_type === 'kudos' ? 'kudos' : 'post';
  const kudosRecipientId = body.kudos_recipient_id ? String(body.kudos_recipient_id).trim() : null;
  const kudosBadge = body.kudos_badge ? String(body.kudos_badge).trim() : null;

  if (!content) return c.json({ error: 'Isi postingan wajib diisi.' }, 400);
  if (postType === 'kudos' && !kudosRecipientId) {
    return c.json({ error: 'Pilih rekan kerja penerima Kudos.' }, 400);
  }

  const id = makeId('post');
  let imageKey: string | null = null;
  if (typeof body.image_base64 === 'string' && body.image_base64.trim()) {
    const decoded = decodeBase64Image(body.image_base64);
    if (decoded && decoded.bytes.byteLength > 0) {
      imageKey = `feed/${id}.jpg`;
      await putFile(c.env, { key: imageKey, data: decoded.bytes, contentType: decoded.contentType });
    }
  }

  await c.env.DB.prepare(
    `INSERT INTO social_posts (id, tenant_id, author_employee_id, author_user_id, post_type, kudos_recipient_id, kudos_badge, content, image_key, is_pinned)
     VALUES (?, 'default', ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      user.employeeId || null,
      user.userId,
      postType,
      kudosRecipientId,
      kudosBadge,
      content,
      imageKey,
      user.role === 'owner_admin' && body.is_pinned ? 1 : 0
    )
    .run();

  return c.json({ message: 'Postingan berhasil diterbitkan.', id }, 201);
});

feedRoutes.post('/:id/react', async (c) => {
  const user = c.get('user');
  const postId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const reaction = ['like', 'celebrate', 'love', 'clap'].includes(String(body.reaction || ''))
    ? String(body.reaction)
    : 'like';

  const existing = await c.env.DB.prepare(`SELECT id, reaction FROM social_reactions WHERE post_id = ? AND user_id = ?`)
    .bind(postId, user.userId)
    .first<any>();

  let active = true;
  let nextReaction: string | null = reaction;

  if (existing && existing.reaction === reaction) {
    await c.env.DB.prepare(`DELETE FROM social_reactions WHERE id = ?`).bind(existing.id).run();
    active = false;
    nextReaction = null;
  } else if (existing) {
    await c.env.DB.prepare(`UPDATE social_reactions SET reaction = ? WHERE id = ?`).bind(reaction, existing.id).run();
  } else {
    await c.env.DB.prepare(`INSERT INTO social_reactions (id, post_id, user_id, reaction) VALUES (?, ?, ?, ?)`)
      .bind(makeId('react'), postId, user.userId, reaction)
      .run();
  }

  const reactsRes = await c.env.DB.prepare(
    `SELECT sr.post_id, sr.user_id, sr.reaction, COALESCE(e.full_name, u.email, 'User') as user_name
     FROM social_reactions sr
     LEFT JOIN users u ON sr.user_id = u.id
     LEFT JOIN employees e ON u.employee_id = e.id
     WHERE sr.post_id = ?`
  )
    .bind(postId)
    .all<any>();

  const reactionSummary = summarizePostReactions(reactsRes.results || [], user.userId);
  return c.json({ active, reaction: nextReaction, ...reactionSummary });
});

feedRoutes.post('/:id/comments', async (c) => {
  const user = c.get('user');
  const postId = c.req.param('id');
  const body = await c.req.json();
  const content = String(body.content || '').trim();
  if (!content) return c.json({ error: 'Komentar tidak boleh kosong.' }, 400);

  const id = makeId('cmt');
  await c.env.DB.prepare(
    `INSERT INTO social_comments (id, post_id, author_employee_id, author_user_id, content) VALUES (?, ?, ?, ?, ?)`
  )
    .bind(id, postId, user.employeeId || null, user.userId, content)
    .run();
  return c.json({ message: 'Komentar ditambahkan.', id }, 201);
});

feedRoutes.delete('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const post = await c.env.DB.prepare(`SELECT author_user_id FROM social_posts WHERE id = ?`).bind(id).first<any>();
  if (!post) return c.json({ error: 'Post not found' }, 404);
  if (user.role !== 'owner_admin' && post.author_user_id !== user.userId) {
    return c.json({ error: 'Forbidden' }, 403);
  }
  await c.env.DB.prepare(`DELETE FROM social_posts WHERE id = ?`).bind(id).run();
  return c.json({ message: 'Postingan dihapus.' });
});

feedRoutes.get('/:id/image', async (c) => {
  const post = await c.env.DB.prepare(`SELECT image_key FROM social_posts WHERE id = ?`)
    .bind(c.req.param('id'))
    .first<any>();
  if (!post?.image_key) return c.json({ error: 'Image not found' }, 404);
  const stored = await getFile(c.env, post.image_key);
  if (!stored) return c.json({ error: 'Image not found' }, 404);
  const normalized = normalizeStoredImage(stored);
  if (!normalized) return c.json({ error: 'Invalid image' }, 422);
  c.header('Content-Type', normalized.contentType || 'image/jpeg');
  return c.body(normalized.data as any);
});
