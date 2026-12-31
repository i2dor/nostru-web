import { afterEach, describe, it, expect, vi } from 'vitest';
import { handleLnurlp } from './lnurlp';

const BLINK = JSON.stringify({
  callback: 'https://lnurl.blink.sv/lnurlp/blink.sv/citadela/invoice', maxSendable: 50000000000, minSendable: 1000, tag: 'payRequest',
  metadata: '[["text/plain","Payment to citadela"],["text/identifier","citadela@blink.sv"]]', allowsNostr: true, nostrPubkey: '8'.repeat(64),
});
const wallet = (body: string, status = 200) => {
  const ask = vi.fn(async (_url: string) => new Response(body, { status }));
  vi.stubGlobal('fetch', ask);
  return ask;
};
afterEach(() => vi.unstubAllGlobals());

describe('handleLnurlp', () => {
  it('passes on the answer of the wallet, unchanged', async () => {
    const ask = wallet(BLINK);
    const res = await handleLnurlp('Admin');
    expect(ask.mock.calls[0]?.[0]).toBe('https://blink.sv/.well-known/lnurlp/citadela');
    expect(await (await handleLnurlp('nostru')).text()).toBe(BLINK);
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(await res.text()).toBe(BLINK);
  });

  it('knows no other name, and asks nobody about it', async () => {
    const ask = wallet(BLINK);
    for (const name of ['alice', 'constructor', 'toString', '']) expect((await handleLnurlp(name)).status).toBe(404);
    expect(ask).not.toHaveBeenCalled();
  });

  it('gives no address to pay when the wallet fails or answers something else', async () => {
    const other = (callback: string) => JSON.stringify({ ...JSON.parse(BLINK), callback });
    for (const [body, status] of [[BLINK, 500], ['<html>', 200], ['{"status":"ERROR"}', 200], [other('https://evil.example/x'), 200], [other('https://notblink.sv/x'), 200], [other('http://blink.sv/x'), 200]] as [string, number][]) {
      wallet(body, status);
      const res = await handleLnurlp('admin');
      expect(res.status).toBe(502);
      expect(await res.json()).toMatchObject({ status: 'ERROR' });
    }
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    expect((await handleLnurlp('admin')).status).toBe(502);
  });
});
