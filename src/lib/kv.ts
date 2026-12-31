import { OWN_NAMES } from './own';

export interface Env {
  NIP05: KVNamespace;
  CLAIM_LIMIT?: { limit(opts: { key: string }): Promise<{ success: boolean }> };
}

const NAME_KEY = (name: string) => `name:${name}`;
const PUBKEY_KEY = (pubkey: string) => `pubkey:${pubkey}`;

export async function lookupName(kv: KVNamespace, name: string): Promise<string | null> {
  return OWN_NAMES.get(name)?.pubkey ?? kv.get(NAME_KEY(name));
}

export async function lookupPubkey(kv: KVNamespace, pubkey: string): Promise<string | null> {
  return kv.get(PUBKEY_KEY(pubkey));
}

// Kept beside a name, for the badges of the first users: when it was claimed, and whether in Nostru or on the site.
// It is no part of any answer of the server.
export interface ClaimNote {
  at: string; // to the minute, UTC
  from: 'app' | 'site' | 'other';
}

export function noteOf(origin: string | null, now = new Date()): ClaimNote {
  const from = /^(chrome|moz)-extension:\/\//.test(origin ?? '') ? 'app' : origin === 'https://nostru.net' ? 'site' : 'other';
  return { at: `${now.toISOString().slice(0, 16)}Z`, from };
}

export async function claimName(kv: KVNamespace, name: string, pubkey: string, note: ClaimNote): Promise<void> {
  const [existingPubkey, existingName] = await Promise.all([
    kv.get(NAME_KEY(name)),
    kv.get(PUBKEY_KEY(pubkey)),
  ]);
  if (existingPubkey !== null) throw new ClaimError('name_taken', 'Name is already claimed');
  if (existingName !== null) throw new ClaimError('pubkey_taken', `This pubkey already owns "${existingName}"`, existingName);
  await Promise.all([
    kv.put(NAME_KEY(name), pubkey, { metadata: note }),
    kv.put(PUBKEY_KEY(pubkey), name),
  ]);
}

export async function releaseName(kv: KVNamespace, name: string, pubkey: string): Promise<void> {
  const [existingPubkey, existingName] = await Promise.all([
    kv.get(NAME_KEY(name)),
    kv.get(PUBKEY_KEY(pubkey)),
  ]);
  if (existingPubkey !== pubkey) throw new ClaimError('not_owner', 'This name belongs to a different key');
  await kv.delete(NAME_KEY(name));
  if (existingName === name) await kv.delete(PUBKEY_KEY(pubkey));
}

export class ClaimError extends Error {
  public readonly owned?: string;
  constructor(public readonly code: string, message: string, owned?: string) {
    super(message);
    this.name = 'ClaimError';
    this.owned = owned;
  }
}
