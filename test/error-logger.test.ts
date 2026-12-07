import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeMetadata,
  safeClientErrorMessage,
  makeRequestId,
  recordErrorLog,
  resetErrorDedupeForTests,
} from '../src/services/error-logger';

test('sanitizeMetadata redacts sensitive keys recursively', () => {
  const cleaned = sanitizeMetadata({
    email: 'hr@company.id',
    password: 'super-secret-password',
    nested: {
      jwt_token: 'eyJ...',
      ktp_number: '3171000000000001',
      role: 'owner_admin',
    },
  }) as any;

  assert.equal(cleaned.email, 'hr@company.id');
  assert.equal(cleaned.password, '[REDACTED]');
  assert.equal(cleaned.nested.jwt_token, '[REDACTED]');
  assert.equal(cleaned.nested.ktp_number, '[REDACTED]');
  assert.equal(cleaned.nested.role, 'owner_admin');
});

test('safeClientErrorMessage hides internal D1/SQLite errors and appends requestId', () => {
  const reqId = makeRequestId();
  assert.match(reqId, /^req_[a-f0-9]{12}$/);

  const masked = safeClientErrorMessage(new Error('D1_ERROR: no such column: secret_col'), reqId);
  assert.doesNotMatch(masked, /D1_ERROR|no such column/i);
  assert.match(masked, new RegExp(reqId));

  const domainErr = safeClientErrorMessage(new Error('Email sudah terdaftar.'), reqId);
  assert.match(domainErr, /Email sudah terdaftar\./);
  assert.match(domainErr, new RegExp(reqId));
});

test('recordErrorLog deduplicates repeated identical error bursts to protect D1 free tier', async () => {
  resetErrorDedupeForTests();
  let inserts = 0;
  const fakeEnv = {
    DB: {
      prepare(sql: string) {
        return {
          bind() {
            return {
              async run() {
                if (sql.includes('INSERT INTO error_logs')) inserts += 1;
                return { success: true };
              },
            };
          },
        };
      },
    },
  } as any;

  for (let i = 0; i < 6; i++) {
    await recordErrorLog(fakeEnv, {
      source: 'client',
      path: '/recruitment',
      message: 'TypeError: Cannot read properties of undefined',
    });
  }

  // Capped at MAX_PER_FINGERPRINT (3) within 60s window
  assert.equal(inserts, 3);
});
