import { describe, it, expect } from 'vitest';
import { npubEncode } from 'nostr-tools/nip19';
import { OWN_NAMES } from './own';
import { lookupName, type Env } from './kv';
import { NAME_RESERVED, validatePubkey } from './validate';

describe('the names of the site itself', () => {
  it('are reserved, have a real key, and a Lightning address or none', () => {
    for (const [name, { pubkey, lightning }] of OWN_NAMES) {
      expect(NAME_RESERVED.has(name)).toBe(true);
      expect(validatePubkey(pubkey)).toBeNull();
      if (lightning !== undefined) expect(lightning).toMatch(/^[a-z0-9_.-]+@[a-z0-9.-]+\.[a-z]+$/);
    }
  });

  it('gives nostru to the public profile of Nostru', async () => {
    const kv = { get: () => Promise.resolve(null) } as unknown as Env['NIP05'];
    const pubkey = await lookupName(kv, 'nostru');
    expect(npubEncode(pubkey!)).toBe('npub1aasr3th55hx2deupvjtlha3e5yrev3wglfupcjclh6tgewv7j0nsgvglre');
  });

  it('gives admin to the maker of Nostru, whatever the store says', async () => {
    const kv = { get: () => Promise.resolve('b'.repeat(64)) } as unknown as Env['NIP05'];
    const pubkey = await lookupName(kv, 'admin');
    expect(npubEncode(pubkey!)).toBe('npub17ph4attxued865ehp9j6dtfhpzj9az55wvur8dzq6t4y633qveuqvn9wf7');
    expect(await lookupName(kv, 'alice')).toBe('b'.repeat(64));
  });
});
