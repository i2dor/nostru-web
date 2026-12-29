import { describe, it, expect } from 'vitest';
import { verifyNip98 } from './auth';
import { finalizeEvent, generateSecretKey, getPublicKey } from 'nostr-tools/pure';

async function sha256hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function makeAuthHeader(sk: Uint8Array, url: string, method: string, body: string): Promise<string> {
  const hash = await sha256hex(body);
  const event = finalizeEvent({
    kind: 27235,
    created_at: Math.floor(Date.now() / 1000),
    tags: [['u', url], ['method', method], ['payload', hash]],
    content: '',
  }, sk);
  return 'Nostr ' + btoa(JSON.stringify(event));
}

const SK = generateSecretKey();
const PUBKEY = getPublicKey(SK);
const CLAIM_URL = 'https://nostru.net/claim';
const METHOD = 'POST';
const BODY = JSON.stringify({ name: 'alice', pubkey: PUBKEY });

function req(url: string, method: string, auth?: string): Request {
  const headers: Record<string, string> = {};
  if (auth) headers['Authorization'] = auth;
  return new Request(url, { method, headers });
}

describe('verifyNip98', () => {
  it('accepts a valid NIP-98 signature', async () => {
    const auth = await makeAuthHeader(SK, CLAIM_URL, METHOD, BODY);
    const result = await verifyNip98(req(CLAIM_URL, METHOD, auth), BODY, PUBKEY);
    expect(result.ok).toBe(true);
  });

  it('rejects missing Authorization header with specific message', async () => {
    const result = await verifyNip98(req(CLAIM_URL, METHOD), BODY, PUBKEY);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('Signature required');
      expect(result.code).toBe('signature');
    }
  });

  it('rejects non-Nostr Authorization scheme', async () => {
    const result = await verifyNip98(req(CLAIM_URL, METHOD, 'Bearer token'), BODY, PUBKEY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('signature');
  });

  it('rejects non-base64 token', async () => {
    const result = await verifyNip98(req(CLAIM_URL, METHOD, 'Nostr !!!not-base64!!!'), BODY, PUBKEY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('signature');
  });

  it('rejects wrong event kind', async () => {
    const hash = await sha256hex(BODY);
    const event = finalizeEvent({
      kind: 1,
      created_at: Math.floor(Date.now() / 1000),
      tags: [['u', CLAIM_URL], ['method', METHOD], ['payload', hash]],
      content: '',
    }, SK);
    const auth = 'Nostr ' + btoa(JSON.stringify(event));
    const result = await verifyNip98(req(CLAIM_URL, METHOD, auth), BODY, PUBKEY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('signature');
  });

  it('rejects expired timestamp (>300 s ago)', async () => {
    const hash = await sha256hex(BODY);
    const event = finalizeEvent({
      kind: 27235,
      created_at: Math.floor(Date.now() / 1000) - 400,
      tags: [['u', CLAIM_URL], ['method', METHOD], ['payload', hash]],
      content: '',
    }, SK);
    const auth = 'Nostr ' + btoa(JSON.stringify(event));
    const result = await verifyNip98(req(CLAIM_URL, METHOD, auth), BODY, PUBKEY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('signature');
  });

  it('rejects future timestamp (>60 s ahead)', async () => {
    const hash = await sha256hex(BODY);
    const event = finalizeEvent({
      kind: 27235,
      created_at: Math.floor(Date.now() / 1000) + 120,
      tags: [['u', CLAIM_URL], ['method', METHOD], ['payload', hash]],
      content: '',
    }, SK);
    const auth = 'Nostr ' + btoa(JSON.stringify(event));
    const result = await verifyNip98(req(CLAIM_URL, METHOD, auth), BODY, PUBKEY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('signature');
  });

  it('rejects wrong u tag', async () => {
    const hash = await sha256hex(BODY);
    const event = finalizeEvent({
      kind: 27235,
      created_at: Math.floor(Date.now() / 1000),
      tags: [['u', 'https://other.example/claim'], ['method', METHOD], ['payload', hash]],
      content: '',
    }, SK);
    const auth = 'Nostr ' + btoa(JSON.stringify(event));
    const result = await verifyNip98(req(CLAIM_URL, METHOD, auth), BODY, PUBKEY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('signature');
  });

  it('rejects duplicate u tag', async () => {
    const hash = await sha256hex(BODY);
    const event = finalizeEvent({
      kind: 27235,
      created_at: Math.floor(Date.now() / 1000),
      tags: [['u', CLAIM_URL], ['u', CLAIM_URL], ['method', METHOD], ['payload', hash]],
      content: '',
    }, SK);
    const auth = 'Nostr ' + btoa(JSON.stringify(event));
    const result = await verifyNip98(req(CLAIM_URL, METHOD, auth), BODY, PUBKEY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('signature');
  });

  it('rejects wrong method tag', async () => {
    const hash = await sha256hex(BODY);
    const event = finalizeEvent({
      kind: 27235,
      created_at: Math.floor(Date.now() / 1000),
      tags: [['u', CLAIM_URL], ['method', 'GET'], ['payload', hash]],
      content: '',
    }, SK);
    const auth = 'Nostr ' + btoa(JSON.stringify(event));
    const result = await verifyNip98(req(CLAIM_URL, METHOD, auth), BODY, PUBKEY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('signature');
  });

  it('rejects wrong payload hash', async () => {
    const event = finalizeEvent({
      kind: 27235,
      created_at: Math.floor(Date.now() / 1000),
      tags: [['u', CLAIM_URL], ['method', METHOD], ['payload', 'a'.repeat(64)]],
      content: '',
    }, SK);
    const auth = 'Nostr ' + btoa(JSON.stringify(event));
    const result = await verifyNip98(req(CLAIM_URL, METHOD, auth), BODY, PUBKEY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('signature');
  });

  it('rejects signature from a different key', async () => {
    const sk2 = generateSecretKey();
    const auth = await makeAuthHeader(sk2, CLAIM_URL, METHOD, BODY);
    const result = await verifyNip98(req(CLAIM_URL, METHOD, auth), BODY, PUBKEY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('signature');
  });

  it('rejects event with sig corrupted after signing', async () => {
    const hash = await sha256hex(BODY);
    const event = finalizeEvent({
      kind: 27235,
      created_at: Math.floor(Date.now() / 1000),
      tags: [['u', CLAIM_URL], ['method', METHOD], ['payload', hash]],
      content: '',
    }, SK);
    const tampered = { ...event, sig: 'f'.repeat(128) };
    const auth = 'Nostr ' + btoa(JSON.stringify(tampered));
    const result = await verifyNip98(req(CLAIM_URL, METHOD, auth), BODY, PUBKEY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('signature');
  });

  it('rejects event with pubkey replaced by expected pubkey after signing', async () => {
    const sk2 = generateSecretKey();
    const hash = await sha256hex(BODY);
    const event = finalizeEvent({
      kind: 27235,
      created_at: Math.floor(Date.now() / 1000),
      tags: [['u', CLAIM_URL], ['method', METHOD], ['payload', hash]],
      content: '',
    }, sk2);
    // Replace pubkey with the expected one - sig was made by sk2, not SK
    const tampered = { ...event, pubkey: PUBKEY };
    const auth = 'Nostr ' + btoa(JSON.stringify(tampered));
    const result = await verifyNip98(req(CLAIM_URL, METHOD, auth), BODY, PUBKEY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('signature');
  });
});
