import { Bindings } from '../types';

export type ErrorLogLevel = 'error' | 'warn';
export type ErrorLogSource = 'server' | 'client' | 'background';

export interface ErrorLogEntry {
  requestId?: string | null;
  level?: ErrorLogLevel;
  source: ErrorLogSource;
  method?: string | null;
  path?: string | null;
  statusCode?: number | null;
  message: string;
  stack?: string | null;
  userId?: string | null;
  userEmail?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown> | null;
}

const MAX_MESSAGE_LEN = 600;
const MAX_STACK_LEN = 4000;
const MAX_META_LEN = 2000;
const MAX_UA_LEN = 250;
const MAX_STORED_ROWS = 1000;
const RETENTION_DAYS = 30;

// Per-isolate burst dedupe to protect D1 free-tier write quota
const DEDUPE_WINDOW_MS = 60_000;
const MAX_PER_FINGERPRINT = 3;
const recentFingerprints = new Map<string, { count: number; expiresAt: number }>();

const SENSITIVE_KEY_RE = /(pass|token|secret|auth|cookie|jwt|api[_-]?key|ktp|npwp|pin|otp)/i;

function clip(value: unknown, max: number): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  if (!s) return null;
  return s.length > max ? `${s.slice(0, max - 3)}...` : s;
}

export function sanitizeMetadata(obj: unknown, depth = 0): unknown {
  if (obj === null || obj === undefined) return null;
  if (depth > 3) return '[truncated]';
  if (typeof obj === 'string') return clip(obj, 400);
  if (typeof obj === 'number' || typeof obj === 'boolean') return obj;
  if (Array.isArray(obj)) {
    return obj.slice(0, 20).map((item) => sanitizeMetadata(item, depth + 1));
  }
  if (typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>).slice(0, 30)) {
      if (SENSITIVE_KEY_RE.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeMetadata(v, depth + 1);
      }
    }
    return out;
  }
  return String(obj);
}

function shouldSkipDuplicate(source: string, path: string | null, message: string): boolean {
  const now = Date.now();
  if (recentFingerprints.size > 200) {
    for (const [k, v] of recentFingerprints.entries()) {
      if (v.expiresAt <= now) recentFingerprints.delete(k);
    }
  }
  const key = `${source}|${path || ''}|${message.slice(0, 160)}`;
  const existing = recentFingerprints.get(key);
  if (existing && existing.expiresAt > now) {
    existing.count += 1;
    return existing.count > MAX_PER_FINGERPRINT;
  }
  recentFingerprints.set(key, { count: 1, expiresAt: now + DEDUPE_WINDOW_MS });
  return false;
}

export function resetErrorDedupeForTests() {
  recentFingerprints.clear();
}

export function makeRequestId(): string {
  return `req_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

export function formatErrorObject(err: unknown): { message: string; stack: string | null } {
  if (err instanceof Error) {
    return {
      message: err.message || err.name || 'Unknown error',
      stack: err.stack || null,
    };
  }
  if (typeof err === 'string') {
    return { message: err, stack: null };
  }
  try {
    return { message: JSON.stringify(err), stack: null };
  } catch {
    return { message: String(err), stack: null };
  }
}

export function safeClientErrorMessage(err: unknown, requestId?: string | null): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const looksInternal =
    /D1_ERROR|SQLITE|syntax error|no such column|no such table|UNIQUE constraint|FOREIGN KEY|Cannot read propert|is not a function|ECONNREFUSED/i.test(
      raw
    );
  const base =
    !raw || looksInternal
      ? 'Terjadi kesalahan internal pada server. Silakan coba lagi.'
      : raw.slice(0, 240);
  return requestId ? `${base} (Ref: ${requestId})` : base;
}

export async function pruneErrorLogs(db: D1Database): Promise<void> {
  try {
    await db
      .prepare(`DELETE FROM error_logs WHERE created_at < datetime('now', ?)`)
      .bind(`-${RETENTION_DAYS} days`)
      .run();
    await db
      .prepare(
        `DELETE FROM error_logs
         WHERE id NOT IN (
           SELECT id FROM error_logs ORDER BY created_at DESC LIMIT ?
         )`
      )
      .bind(MAX_STORED_ROWS)
      .run();
  } catch {
    // Non-blocking cleanup
  }
}

export async function recordErrorLog(env: Bindings | undefined, entry: ErrorLogEntry): Promise<string | null> {
  const level: ErrorLogLevel = entry.level || 'error';
  const message = clip(entry.message, MAX_MESSAGE_LEN) || 'Unknown error';
  const stack = clip(entry.stack, MAX_STACK_LEN);
  const path = clip(entry.path, 240);
  const method = clip(entry.method, 16);
  const userAgent = clip(entry.userAgent, MAX_UA_LEN);
  const requestId = clip(entry.requestId, 64);

  let metadataJson: string | null = null;
  if (entry.metadata && Object.keys(entry.metadata).length > 0) {
    try {
      metadataJson = clip(JSON.stringify(sanitizeMetadata(entry.metadata)), MAX_META_LEN);
    } catch {
      metadataJson = null;
    }
  }

  // Always emit compact structured JSON to Cloudflare Workers Logs (free tier friendly)
  const logPayload = {
    ts: new Date().toISOString(),
    level,
    source: entry.source,
    request_id: requestId,
    method,
    path,
    status: entry.statusCode ?? null,
    user_id: entry.userId ?? null,
    message,
  };
  if (level === 'warn') {
    console.warn(JSON.stringify(logPayload));
  } else {
    console.error(JSON.stringify(logPayload));
  }

  if (!env?.DB) return null;
  if (shouldSkipDuplicate(entry.source, path, message)) return null;

  const id = `err_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  try {
    await env.DB.prepare(
      `INSERT INTO error_logs (
         id, request_id, level, source, method, path, status_code,
         message, stack, user_id, user_email, user_agent, metadata_json
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        requestId,
        level,
        entry.source,
        method,
        path,
        entry.statusCode ?? null,
        message,
        stack,
        entry.userId ?? null,
        entry.userEmail ?? null,
        userAgent,
        metadataJson
      )
      .run();

    // Probabilistic auto-pruning (~10% of writes) to keep D1 tiny
    if (Math.random() < 0.1) {
      await pruneErrorLogs(env.DB);
    }
    return id;
  } catch {
    // Never fail the caller if error_logs table is unavailable
    return null;
  }
}

export async function logBackgroundError(
  env: Bindings | undefined,
  taskName: string,
  err: unknown,
  metadata?: Record<string, unknown>
): Promise<void> {
  const { message, stack } = formatErrorObject(err);
  await recordErrorLog(env, {
    level: 'error',
    source: 'background',
    path: taskName,
    message,
    stack,
    metadata,
  });
}
