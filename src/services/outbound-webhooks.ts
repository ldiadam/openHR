import { Bindings } from '../types';
import { makeId } from '../utils/id';

export async function signWebhookPayload(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function sendSingleWebhookDelivery(
  env: Bindings,
  webhook: { id: string; target_url: string; secret_key: string },
  eventName: string,
  data: unknown
): Promise<{ success: boolean; status: number | null; body: string }> {
  const envelope = JSON.stringify({
    event: eventName,
    timestamp: new Date().toISOString(),
    data,
  });

  const signature = await signWebhookPayload(webhook.secret_key || 'openhr-secret', envelope);
  let responseStatus: number | null = null;
  let responseBody = '';
  let success = false;

  try {
    const res = await fetch(webhook.target_url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-OpenHR-Event': eventName,
        'X-OpenHR-Signature': `sha256=${signature}`,
      },
      body: envelope,
      signal: AbortSignal.timeout(5000),
    });
    responseStatus = res.status;
    responseBody = (await res.text().catch(() => '')).slice(0, 500);
    success = res.ok;
  } catch (err: any) {
    responseBody = String(err?.message || 'Delivery request failed').slice(0, 500);
  }

  try {
    await env.DB.prepare(
      `INSERT INTO webhook_deliveries (id, webhook_id, event_name, payload_json, response_status, response_body, success)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        makeId('whd'),
        webhook.id,
        eventName,
        envelope.slice(0, 4000),
        responseStatus,
        responseBody,
        success ? 1 : 0
      )
      .run();
  } catch (err) {
    console.error('[Webhook Log Error]', err);
  }

  return { success, status: responseStatus, body: responseBody };
}

export async function dispatchWebhook(env: Bindings, eventName: string, data: unknown): Promise<void> {
  try {
    const rows = await env.DB.prepare(
      `SELECT id, target_url, secret_key, events_json FROM outbound_webhooks WHERE is_active = 1`
    ).all<any>();

    for (const wh of rows.results || []) {
      let subscribed: string[] = ['*'];
      try {
        const parsed = wh.events_json ? JSON.parse(wh.events_json) : ['*'];
        if (Array.isArray(parsed) && parsed.length > 0) subscribed = parsed.map(String);
      } catch {
        subscribed = ['*'];
      }
      if (!subscribed.includes('*') && !subscribed.includes(eventName)) continue;
      await sendSingleWebhookDelivery(env, wh, eventName, data);
    }
  } catch (err) {
    console.error('[Dispatch Webhook Error]', err);
  }
}

export function triggerWebhookInBackground(c: any, env: Bindings, eventName: string, data: unknown): void {
  try {
    if (c?.executionCtx?.waitUntil) {
      c.executionCtx.waitUntil(dispatchWebhook(env, eventName, data));
    }
  } catch {
    // Ignore when waitUntil is unavailable (e.g. unit tests)
  }
}
