import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

function safeResolve(rootDir: string, key: string): string {
  const cleaned = String(key || '')
    .replace(/^[/\\]+/, '')
    .replace(/\.\./g, '_');
  const full = normalize(join(rootDir, cleaned));
  if (!full.startsWith(normalize(rootDir))) {
    throw new Error('Invalid storage key');
  }
  return full;
}

function guessContentType(key: string): string {
  const lower = key.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.xlsx')) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (lower.endsWith('.csv')) return 'text/csv';
  if (lower.endsWith('.json')) return 'application/json';
  return 'application/octet-stream';
}

export function createLocalR2Adapter(uploadsDir: string): any {
  mkdirSync(uploadsDir, { recursive: true });

  return {
    async put(key: string, value: ArrayBuffer | Uint8Array | string, options?: { httpMetadata?: { contentType?: string } }) {
      const filePath = safeResolve(uploadsDir, key);
      mkdirSync(dirname(filePath), { recursive: true });

      let bytes: Uint8Array;
      if (typeof value === 'string') {
        bytes = new TextEncoder().encode(value);
      } else if (value instanceof Uint8Array) {
        bytes = value;
      } else {
        bytes = new Uint8Array(value);
      }

      writeFileSync(filePath, bytes);
      const contentType = options?.httpMetadata?.contentType || guessContentType(key);
      writeFileSync(`${filePath}.meta.json`, JSON.stringify({ contentType, size: bytes.byteLength }), 'utf8');
      return { key, size: bytes.byteLength };
    },

    async get(key: string) {
      const filePath = safeResolve(uploadsDir, key);
      if (!existsSync(filePath)) return null;
      const buf = readFileSync(filePath);
      let contentType = guessContentType(key);
      const metaPath = `${filePath}.meta.json`;
      if (existsSync(metaPath)) {
        try {
          const meta = JSON.parse(readFileSync(metaPath, 'utf8'));
          if (meta?.contentType) contentType = meta.contentType;
        } catch {
          // ignore malformed meta
        }
      }
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      return {
        key,
        size: buf.byteLength,
        httpMetadata: { contentType },
        async arrayBuffer() {
          return ab;
        },
        async text() {
          return new TextDecoder().decode(buf);
        },
      };
    },

    async delete(key: string) {
      const filePath = safeResolve(uploadsDir, key);
      if (existsSync(filePath)) unlinkSync(filePath);
      const metaPath = `${filePath}.meta.json`;
      if (existsSync(metaPath)) unlinkSync(metaPath);
    },

    async head(key: string) {
      const obj = await this.get(key);
      return obj ? { key: obj.key, size: obj.size, httpMetadata: obj.httpMetadata } : null;
    },
  };
}
