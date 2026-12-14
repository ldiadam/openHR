import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import worker from '../src/index';
import { createD1SqliteAdapter } from './d1-sqlite';
import { createLocalR2Adapter } from './r2-fs';
import { applyEmbeddedMigrations } from './migrate';
import { EMBEDDED_ASSETS, EMBEDDED_MIGRATIONS } from './generated-assets';

interface StandaloneConfig {
  port: number;
  host: string;
  jwtSecret: string;
  appUrl?: string;
}

function generateSecret(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function getLanIpv4(): string | null {
  const nets = networkInterfaces();
  for (const name of Object.keys(nets)) {
    if (/vethernet|wsl|docker|virtual|loopback/i.test(name)) continue;
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        return net.address;
      }
    }
  }
  return null;
}

function resolveDataDir(): string {
  if (process.env.OPENHR_DATA_DIR && process.env.OPENHR_DATA_DIR.trim()) {
    return resolve(process.env.OPENHR_DATA_DIR.trim());
  }
  return resolve(process.cwd(), 'data');
}

function loadOrCreateConfig(dataDir: string): StandaloneConfig {
  const cfgPath = join(dataDir, 'config.json');
  let cfg: Partial<StandaloneConfig> = {};
  if (existsSync(cfgPath)) {
    try {
      cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
    } catch {
      cfg = {};
    }
  }

  const envPort = Number(process.env.OPENHR_PORT || process.env.PORT || 0);
  const port = envPort > 0 && envPort < 65536 ? envPort : Number(cfg.port || 8787) || 8787;
  const host = String(process.env.OPENHR_HOST || cfg.host || '0.0.0.0');
  const jwtSecret = String(process.env.JWT_SECRET || cfg.jwtSecret || '').trim() || generateSecret();
  const appUrl = String(process.env.APP_URL || cfg.appUrl || '').trim() || undefined;

  const finalCfg: StandaloneConfig = { port, host, jwtSecret, ...(appUrl ? { appUrl } : {}) };
  if (!existsSync(cfgPath) || cfg.jwtSecret !== jwtSecret || cfg.port !== port) {
    mkdirSync(dirname(cfgPath), { recursive: true });
    writeFileSync(cfgPath, JSON.stringify(finalCfg, null, 2), 'utf8');
  }
  return finalCfg;
}

function decodeBase64(b64: string): Uint8Array {
  return Uint8Array.from(Buffer.from(b64, 'base64'));
}

function serveEmbeddedAsset(pathname: string): Response | null {
  const normalized = pathname === '/' ? '/index.html' : pathname;
  const direct = EMBEDDED_ASSETS[normalized];
  if (direct) {
    const isHashed = normalized.startsWith('/assets/');
    return new Response(decodeBase64(direct.base64), {
      status: 200,
      headers: {
        'Content-Type': direct.contentType,
        'Cache-Control': isHashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      },
    });
  }

  // SPA fallback for client-side routes (non-API, non-file extension)
  if (!pathname.startsWith('/api/') && !pathname.startsWith('/webhooks/') && !/\.[a-zA-Z0-9]{1,8}$/.test(pathname)) {
    const index = EMBEDDED_ASSETS['/index.html'];
    if (index) {
      return new Response(decodeBase64(index.base64), {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
        },
      });
    }
  }
  return null;
}

async function main() {
  const dataDir = resolveDataDir();
  mkdirSync(dataDir, { recursive: true });
  const cfg = loadOrCreateConfig(dataDir);

  const dbPath = join(dataDir, 'openhr.db');
  const uploadsDir = join(dataDir, 'uploads');

  console.log(`[openHR] Data directory: ${dataDir}`);
  const { db, d1 } = createD1SqliteAdapter(dbPath);
  const r2 = createLocalR2Adapter(uploadsDir);

  const appliedCount = applyEmbeddedMigrations(db, EMBEDDED_MIGRATIONS);
  console.log(
    appliedCount > 0
      ? `[openHR] Applied ${appliedCount} database migration(s).`
      : `[openHR] Database up to date (${EMBEDDED_MIGRATIONS.length} migrations).`
  );

  const lanIp = getLanIpv4();
  const effectiveAppUrl = cfg.appUrl || `http://${lanIp || 'localhost'}:${cfg.port}`;

  const env: any = {
    DB: d1,
    R2: r2,
    ASSETS: {
      async fetch(req: Request) {
        const url = new URL(req.url);
        return serveEmbeddedAsset(url.pathname) || new Response('Not Found', { status: 404 });
      },
    },
    ENVIRONMENT: 'production',
    JWT_SECRET: cfg.jwtSecret,
    APP_URL: effectiveAppUrl,
  };

  const ctx: any = {
    waitUntil(p: Promise<unknown>) {
      Promise.resolve(p).catch((err) => {
        console.error('[openHR] Background task error:', err?.message || err);
      });
    },
    passThroughOnException() {},
  };

  const server = (globalThis as any).Bun.serve({
    hostname: cfg.host,
    port: cfg.port,
    async fetch(req: Request) {
      const url = new URL(req.url);
      if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/webhooks/')) {
        return worker.fetch(req, env, ctx);
      }
      const staticRes = serveEmbeddedAsset(url.pathname);
      if (staticRes) return staticRes;
      return worker.fetch(req, env, ctx);
    },
  });

  console.log(`[openHR] Server running on http://localhost:${server.port}`);
  if (lanIp) {
    console.log(`[openHR] Office LAN URL: http://${lanIp}:${server.port}`);
  }
  console.log(`[openHR] Ready.`);

  // Run periodic scheduled handler every 15 minutes (matches wrangler.jsonc cron)
  const cronInterval = setInterval(() => {
    if (typeof (worker as any).scheduled === 'function') {
      (worker as any)
        .scheduled({ cron: '*/15 * * * *', scheduledTime: Date.now() }, env, ctx)
        .catch((err: any) => console.error('[openHR] Scheduled job error:', err?.message || err));
    }
  }, 15 * 60 * 1000);

  const shutdown = () => {
    console.log('[openHR] Shutting down...');
    clearInterval(cronInterval);
    try {
      server.stop(true);
    } catch {}
    try {
      db.close();
    } catch {}
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[openHR] Fatal startup error:', err);
  process.exit(1);
});
