import { verifyEvent } from 'nostr-tools/pure';
import type { Event as NostrEvent } from 'nostr-tools/pure';

async function bodyHash(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function exactTag(tags: unknown[], name: string): string | null {
  const matches: unknown[] = tags.filter(t => Array.isArray(t) && (t as unknown[])[0] === name);
  if (matches.length !== 1) return null;
  const first = matches[0];
  if (!Array.isArray(first)) return null;
  const val: unknown = first[1];
  return typeof val === 'string' ? val : null;
}

type AuthOk = { ok: true };
type AuthFail = { ok: false; error: string; code: 'signature' };

export async function verifyNip98(
  request: Request,
  rawBody: string,
  expectedPubkey: string,
): Promise<AuthOk | AuthFail> {
  const fail = (error: string): AuthFail => ({ ok: false, error, code: 'signature' });

  const authHeader = request.headers.get('Authorization');
  if (!authHeader) {
    return fail('Signature required. Update Nostru and try again.');
  }
  if (!authHeader.startsWith('Nostr ')) {
    return fail('Invalid Authorization header');
  }

  let event: unknown;
  try {
    event = JSON.parse(atob(authHeader.slice(6)));
  } catch {
    return fail('Invalid Authorization token');
  }

  if (event === null || typeof event !== 'object') {
    return fail('Invalid event');
  }

  const ev = event as Record<string, unknown>;

  if (ev['kind'] !== 27235) return fail('Event kind must be 27235');

  const now = Math.floor(Date.now() / 1000);
  const createdAt = ev['created_at'];
  if (typeof createdAt !== 'number' || createdAt < now - 300 || createdAt > now + 60) {
    return fail('Event timestamp out of range');
  }

  const tags = ev['tags'];
  if (!Array.isArray(tags)) return fail('Invalid tags');

  if (exactTag(tags, 'u') !== request.url) return fail('Invalid u tag');
  if (exactTag(tags, 'method') !== request.method) return fail('Invalid method tag');

  const expectedHash = await bodyHash(rawBody);
  if (exactTag(tags, 'payload') !== expectedHash) return fail('Invalid payload tag');

  try {
    if (!verifyEvent(ev as unknown as NostrEvent)) return fail('Invalid signature');
  } catch {
    return fail('Invalid signature');
  }

  if (ev['pubkey'] !== expectedPubkey) return fail('Signature key does not match request pubkey');

  return { ok: true };
}
