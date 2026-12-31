import { describe, it, expect, beforeEach } from 'vitest';
import { lookupName, lookupPubkey, claimName, releaseName, noteOf, ClaimError } from './kv';

function makeKV(initial: Record<string, string> = {}): KVNamespace {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get: (key: string) => Promise.resolve(store.get(key) ?? null),
    put: (key: string, value: string) => { store.set(key, value); return Promise.resolve(); },
    delete: (key: string) => { store.delete(key); return Promise.resolve(); },
    list: () => Promise.resolve({ keys: [], list_complete: true, caret: undefined }),
    getWithMetadata: (key: string) => Promise.resolve({ value: store.get(key) ?? null, metadata: null, cacheStatus: null }),
  } as unknown as KVNamespace;
}

const NAME = 'alice';
const NOTE = noteOf(null, new Date(0));
const PUBKEY = 'a'.repeat(64);
const PUBKEY2 = 'b'.repeat(64);

describe('lookupName', () => {
  it('returns null when name is not claimed', async () => {
    expect(await lookupName(makeKV(), NAME)).toBeNull();
  });

  it('returns pubkey after claim', async () => {
    const kv = makeKV();
    await claimName(kv, NAME, PUBKEY, NOTE);
    expect(await lookupName(kv, NAME)).toBe(PUBKEY);
  });
});

describe('lookupPubkey', () => {
  it('returns null when pubkey has no name', async () => {
    expect(await lookupPubkey(makeKV(), PUBKEY)).toBeNull();
  });

  it('returns name after claim', async () => {
    const kv = makeKV();
    await claimName(kv, NAME, PUBKEY, NOTE);
    expect(await lookupPubkey(kv, PUBKEY)).toBe(NAME);
  });
});

describe('claimName', () => {
  let kv: KVNamespace;
  beforeEach(() => { kv = makeKV(); });

  it('stores name->pubkey and pubkey->name', async () => {
    await claimName(kv, NAME, PUBKEY, NOTE);
    expect(await lookupName(kv, NAME)).toBe(PUBKEY);
    expect(await lookupPubkey(kv, PUBKEY)).toBe(NAME);
  });

  it('throws name_taken when name already claimed', async () => {
    await claimName(kv, NAME, PUBKEY, NOTE);
    const err = await claimName(kv, NAME, PUBKEY2, NOTE).catch(e => e);
    expect(err).toBeInstanceOf(ClaimError);
    expect((err as ClaimError).code).toBe('name_taken');
  });

  it('throws pubkey_taken when pubkey already has a name', async () => {
    await claimName(kv, NAME, PUBKEY, NOTE);
    const err = await claimName(kv, 'bob', PUBKEY, NOTE).catch(e => e);
    expect(err).toBeInstanceOf(ClaimError);
    expect((err as ClaimError).code).toBe('pubkey_taken');
  });

  it('allows different name+pubkey pairs', async () => {
    await expect(claimName(kv, NAME, PUBKEY, NOTE)).resolves.toBeUndefined();
    await expect(claimName(kv, 'bob', PUBKEY2, NOTE)).resolves.toBeUndefined();
  });

  it('exposes owned field on pubkey_taken error', async () => {
    await claimName(kv, NAME, PUBKEY, NOTE);
    const err = await claimName(kv, 'bob', PUBKEY, NOTE).catch(e => e);
    expect(err).toBeInstanceOf(ClaimError);
    expect((err as ClaimError).owned).toBe(NAME);
  });
});

describe('releaseName', () => {
  let kv: KVNamespace;
  beforeEach(() => { kv = makeKV(); });

  it('removes both keys when owner matches', async () => {
    await claimName(kv, NAME, PUBKEY, NOTE);
    await releaseName(kv, NAME, PUBKEY);
    expect(await lookupName(kv, NAME)).toBeNull();
    expect(await lookupPubkey(kv, PUBKEY)).toBeNull();
  });

  it('throws not_owner when pubkey does not match', async () => {
    await claimName(kv, NAME, PUBKEY, NOTE);
    const err = await releaseName(kv, NAME, PUBKEY2).catch(e => e);
    expect(err).toBeInstanceOf(ClaimError);
    expect((err as ClaimError).code).toBe('not_owner');
  });

  it('throws not_owner when name is not claimed', async () => {
    const err = await releaseName(kv, NAME, PUBKEY).catch(e => e);
    expect(err).toBeInstanceOf(ClaimError);
    expect((err as ClaimError).code).toBe('not_owner');
  });

  it('does not delete pubkey key when it points to a different name', async () => {
    // Inconsistent KV state: name:alice and name:bob both map to PUBKEY,
    // but pubkey:PUBKEY maps to 'bob'. Releasing 'alice' must not wipe out 'bob'.
    const kv2 = makeKV({
      'name:alice': PUBKEY,
      'name:bob': PUBKEY,
      [`pubkey:${PUBKEY}`]: 'bob',
    });
    await releaseName(kv2, 'alice', PUBKEY);
    expect(await lookupName(kv2, 'alice')).toBeNull();
    expect(await lookupName(kv2, 'bob')).toBe(PUBKEY);
    expect(await lookupPubkey(kv2, PUBKEY)).toBe('bob');
  });
});

describe('the note beside a name', () => {
  const now = new Date('2026-12-31T23:59:58.123Z');

  it('says when it was claimed, and where', () => {
    expect(noteOf(`chrome-extension://${'a'.repeat(32)}`, now)).toEqual({ at: '2026-12-31T23:59Z', from: 'app' });
    expect(noteOf('https://nostru.net', now).from).toBe('site');
    for (const other of [null, 'null', 'https://evil.example', 'https://nostru.net.evil.example']) expect(noteOf(other, now).from).toBe('other');
  });

  it('is kept with the name, and changes neither the name nor the key', async () => {
    const puts: unknown[][] = [];
    const kv = { get: () => Promise.resolve(null), put: (...args: unknown[]) => { puts.push(args); return Promise.resolve(); } } as unknown as KVNamespace;
    const note = noteOf(null, now);
    await claimName(kv, NAME, PUBKEY, note);
    expect(puts).toContainEqual([`name:${NAME}`, PUBKEY, { metadata: note }]);
    expect(puts).toContainEqual([`pubkey:${PUBKEY}`, NAME]);
  });
});
