import { describe, it, expect, beforeEach } from 'vitest';
import { handleClaim } from './claim';
import { finalizeEvent, generateSecretKey, getPublicKey } from 'nostr-tools/pure';
import type { Env } from '../lib/kv';

const SK = generateSecretKey();
const PUBKEY = getPublicKey(SK);
const SK2 = generateSecretKey();
const PUBKEY2 = getPublicKey(SK2);

async function sha256hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function signedRequest(
  method: 'POST' | 'DELETE',
  body: { name: string; pubkey: string },
  sk: Uint8Array,
): Promise<Request> {
  const url = 'https://nostru.net/claim';
  const rawBody = JSON.stringify(body);
  const hash = await sha256hex(rawBody);
  const event = finalizeEvent({
    kind: 27235,
    created_at: Math.floor(Date.now() / 1000),
    tags: [['u', url], ['method', method], ['payload', hash]],
    content: '',
  }, sk);
  return new Request(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Nostr ' + btoa(JSON.stringify(event)),
    },
    body: rawBody,
  });
}

function makeEnv(store: Map<string, string> = new Map(), rateExceeded = false): Env {
  const kv = {
    get: (key: string) => Promise.resolve(store.get(key) ?? null),
    put: (key: string, value: string) => { store.set(key, value); return Promise.resolve(); },
    delete: (key: string) => { store.delete(key); return Promise.resolve(); },
    list: () => Promise.resolve({ keys: [], list_complete: true, caret: undefined }),
    getWithMetadata: (key: string) => Promise.resolve({ value: store.get(key) ?? null, metadata: null, cacheStatus: null }),
  } as unknown as KVNamespace;
  const env: Env = { NIP05: kv };
  if (rateExceeded) {
    env.CLAIM_LIMIT = { limit: async () => ({ success: false }) };
  }
  return env;
}

function post(body: unknown): Request {
  return new Request('https://nostru.net/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('handleClaim', () => {
  let env: Env;
  beforeEach(() => { env = makeEnv(); });

  it('rejects non-POST methods', async () => {
    const res = await handleClaim(new Request('https://nostru.net/claim'), env);
    expect(res.status).toBe(405);
  });

  it('rejects PATCH method', async () => {
    const res = await handleClaim(new Request('https://nostru.net/claim', { method: 'PATCH' }), env);
    expect(res.status).toBe(405);
  });

  it('rejects malformed JSON', async () => {
    const res = await handleClaim(
      new Request('https://nostru.net/claim', { method: 'POST', body: 'not-json' }),
      env,
    );
    expect(res.status).toBe(400);
  });

  it('rejects missing name or pubkey', async () => {
    const res = await handleClaim(post({ name: 'alice' }), env);
    expect(res.status).toBe(400);
  });

  it('rejects invalid name', async () => {
    const res = await handleClaim(post({ name: 'ALICE', pubkey: PUBKEY }), env);
    expect(res.status).toBe(422);
  });

  it('rejects reserved name', async () => {
    const res = await handleClaim(post({ name: 'admin', pubkey: PUBKEY }), env);
    expect(res.status).toBe(422);
  });

  it('rejects invalid pubkey', async () => {
    const res = await handleClaim(post({ name: 'alice', pubkey: 'short' }), env);
    expect(res.status).toBe(422);
  });

  it('rejects zero pubkey', async () => {
    const res = await handleClaim(post({ name: 'alice', pubkey: '0'.repeat(64) }), env);
    expect(res.status).toBe(422);
  });

  it('normalizes name to lowercase on claim', async () => {
    const res = await handleClaim(post({ name: 'Alice', pubkey: PUBKEY }), env);
    expect(res.status).toBe(422);
  });

  it('returns 401 when Authorization header is missing', async () => {
    const res = await handleClaim(post({ name: 'alice', pubkey: PUBKEY }), env);
    expect(res.status).toBe(401);
    const body = await res.json() as { error: string; code: string };
    expect(body.code).toBe('signature');
    expect(body.error).toContain('Signature required');
  });

  it('returns 429 when rate limit is exceeded', async () => {
    const limitedEnv = makeEnv(new Map(), true);
    const res = await handleClaim(
      new Request('https://nostru.net/claim', { method: 'POST', body: '{}' }),
      limitedEnv,
    );
    expect(res.status).toBe(429);
  });

  it('claims successfully and returns 200', async () => {
    const res = await handleClaim(await signedRequest('POST', { name: 'alice', pubkey: PUBKEY }, SK), env);
    expect(res.status).toBe(200);
    const body = await res.json() as { ok: boolean; name: string };
    expect(body.ok).toBe(true);
    expect(body.name).toBe('alice');
  });

  it('returns 409 when name is already taken', async () => {
    await handleClaim(await signedRequest('POST', { name: 'alice', pubkey: PUBKEY }, SK), env);
    const res = await handleClaim(await signedRequest('POST', { name: 'alice', pubkey: PUBKEY2 }, SK2), env);
    expect(res.status).toBe(409);
    const body = await res.json() as { code: string };
    expect(body.code).toBe('name_taken');
  });

  it('returns 409 when pubkey already has a name', async () => {
    await handleClaim(await signedRequest('POST', { name: 'alice', pubkey: PUBKEY }, SK), env);
    const res = await handleClaim(await signedRequest('POST', { name: 'bob', pubkey: PUBKEY }, SK), env);
    expect(res.status).toBe(409);
    const body = await res.json() as { code: string };
    expect(body.code).toBe('pubkey_taken');
  });

  it('returns owned field when pubkey_taken', async () => {
    await handleClaim(await signedRequest('POST', { name: 'alice', pubkey: PUBKEY }, SK), env);
    const res = await handleClaim(await signedRequest('POST', { name: 'bob', pubkey: PUBKEY }, SK), env);
    expect(res.status).toBe(409);
    const body = await res.json() as { code: string; owned: string };
    expect(body.code).toBe('pubkey_taken');
    expect(body.owned).toBe('alice');
  });

  it('releases a name via DELETE and returns 200', async () => {
    await handleClaim(await signedRequest('POST', { name: 'alice', pubkey: PUBKEY }, SK), env);
    const res = await handleClaim(await signedRequest('DELETE', { name: 'alice', pubkey: PUBKEY }, SK), env);
    expect(res.status).toBe(200);
    const body = await res.json() as { ok: boolean; name: string; pubkey: string };
    expect(body.ok).toBe(true);
    expect(body.name).toBe('alice');
    expect(body.pubkey).toBe(PUBKEY);
  });

  it('returns 401 for DELETE without Authorization', async () => {
    const res = await handleClaim(
      new Request('https://nostru.net/claim', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'alice', pubkey: PUBKEY }),
      }),
      env,
    );
    expect(res.status).toBe(401);
    const body = await res.json() as { code: string };
    expect(body.code).toBe('signature');
  });

  it('returns 409 not_owner for DELETE with wrong key', async () => {
    await handleClaim(await signedRequest('POST', { name: 'alice', pubkey: PUBKEY }, SK), env);
    const res = await handleClaim(await signedRequest('DELETE', { name: 'alice', pubkey: PUBKEY2 }, SK2), env);
    expect(res.status).toBe(409);
    const body = await res.json() as { code: string };
    expect(body.code).toBe('not_owner');
  });
});
