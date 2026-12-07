import { API_BASE, getToken } from '../api';

const MAX_REPORTS_PER_SESSION = 5;
const DEDUPE_MS = 60_000;
const IGNORED_PATTERNS = [
  /ResizeObserver loop/i,
  /Script error\.?$/i,
  /AbortError/i,
  /NetworkError when attempting to fetch/i,
];

let reportsSent = 0;
let installed = false;
const recentMessages = new Map<string, number>();

export interface ClientErrorPayload {
  message: string;
  stack?: string;
  componentStack?: string;
  kind?: 'react_boundary' | 'window_error' | 'unhandled_rejection' | 'manual';
  level?: 'error' | 'warn';
}

export async function reportClientError(payload: ClientErrorPayload): Promise<string | null> {
  const message = String(payload.message || '').trim();
  if (!message) return null;
  if (IGNORED_PATTERNS.some((re) => re.test(message))) return null;
  if (reportsSent >= MAX_REPORTS_PER_SESSION) return null;

  const now = Date.now();
  const key = `${payload.kind || 'err'}:${message.slice(0, 140)}`;
  const last = recentMessages.get(key);
  if (last && now - last < DEDUPE_MS) return null;
  recentMessages.set(key, now);
  reportsSent += 1;

  try {
    const token = getToken();
    const res = await fetch(`${API_BASE}/public/client-errors`, {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        message: message.slice(0, 600),
        stack: payload.stack ? String(payload.stack).slice(0, 4000) : undefined,
        componentStack: payload.componentStack ? String(payload.componentStack).slice(0, 1200) : undefined,
        kind: payload.kind || 'manual',
        level: payload.level || 'error',
        url: typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : undefined,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as any;
    return data?.request_id || data?.id || null;
  } catch {
    return null;
  }
}

export function installGlobalErrorHandlers(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  window.addEventListener('error', (event) => {
    const err = event.error;
    const message = err?.message || event.message || 'Unhandled window error';
    const stack = err?.stack || (event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : undefined);
    void reportClientError({ message, stack, kind: 'window_error' });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const message =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
          ? reason
          : 'Unhandled promise rejection';
    const stack = reason instanceof Error ? reason.stack : undefined;
    void reportClientError({ message, stack, kind: 'unhandled_rejection' });
  });
}
