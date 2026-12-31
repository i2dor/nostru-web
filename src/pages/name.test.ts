import { describe, expect, it } from 'vitest';
import { finalizeEvent, generateSecretKey } from 'nostr-tools/pure';
import { NAME_JS } from './name';

type Check = (event: unknown) => Promise<boolean>;
const isReal = new Function('document', `return ${NAME_JS}`)(undefined) as Check;

describe('the check of an event, on the page of a name', () => {
  const make = (content: string) => JSON.parse(JSON.stringify(finalizeEvent({ kind: 1, created_at: 1_700_000_000, tags: [['t', 'a"\n']], content }, generateSecretKey())));

  it('agrees with nostr-tools on real events', async () => {
    for (let i = 0; i < 12; i++) expect(await isReal(make(`post ${i} "é 🚀\n\u2028`))).toBe(true);
  });

  it('refuses what a relay changed or made up', async () => {
    const a = make('mine'), b = make('other');
    const flip = (hex: string, at: number) => hex.slice(0, at) + (hex[at] === '0' ? '1' : '0') + hex.slice(at + 1);
    for (const bad of [
      { ...a, content: 'not mine' }, { ...a, id: b.id }, { ...a, pubkey: b.pubkey }, { ...a, sig: b.sig }, { ...a, sig: flip(a.sig, 5) }, { ...a, sig: flip(a.sig, 100) },
      { ...a, sig: '0'.repeat(128) }, { ...a, sig: 'f'.repeat(128) }, { ...a, sig: undefined }, { ...a, content: 7 }, { ...a, created_at: 1 }, null, 'x',
    ]) expect(await isReal(bad)).toBe(false);
  });
});
