import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { handleLanding, landingHtml, LAST_BLOCK_ENDS } from './landing';
import { SITE_JS } from '../pages/site';

const LATEST = { version: '9.8.7', url: 'https://github.com/i2dor/nostru/releases/download/v9.8.7/nostru-9.8.7-chrome.zip', megabytes: '0.8', sha256: 'ab'.repeat(32) };

describe('the first page', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('off'); })));
  afterEach(() => vi.unstubAllGlobals());

  it('opens also when GitHub does not answer, and then leads to the list of versions', async () => {
    const res = await handleLanding();
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/html');
    expect(await res.text()).toContain('href="https://github.com/i2dor/nostru/releases/latest">Download');
  });

  it('gives the newest file, with its sum', () => {
    const html = landingHtml(LATEST);
    expect(html).toContain(`href="${LATEST.url}">Download Nostru 9.8.7<`);
    expect(html).toContain(LATEST.sha256);
    expect(landingHtml({ ...LATEST, sha256: null, megabytes: '' })).toContain('on the page of the version');
  });

  it('runs only the script of nostru.net, in no frame of another site', async () => {
    const res = await handleLanding();
    expect(res.headers.get('Content-Security-Policy')).toContain("script-src 'self'");
    expect(res.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    expect(res.headers.get('Strict-Transport-Security')).toBeTruthy();
    expect(await res.text()).not.toMatch(/<script>| on[a-z]+=/);
  });

  it('has every place that its script looks for', () => {
    const html = landingHtml(null);
    const ids = [...SITE_JS.matchAll(/\$\('([a-z-]+)'\)/g)].map(m => m[1]);
    expect(ids.length).toBeGreaterThan(5);
    for (const id of ids) expect(html).toContain(`id="${id}"`);
  });

  it('claims with a signature of the extension, and never asks for a key', () => {
    for (const word of ['window.nostr', 'getPublicKey', 'signEvent', '/claim', '27235']) expect(SITE_JS).toContain(word);
    expect(landingHtml(null)).not.toMatch(/inp-pubkey|type="password"|nsec1/);
  });

  it('speaks of the badge Last Block 2026 only while a name still brings it', () => {
    expect(landingHtml(null, LAST_BLOCK_ENDS - 1)).toContain('before January 1, 12:00 UTC');
    expect(landingHtml(null, LAST_BLOCK_ENDS)).not.toMatch(/Last Block|January/);
  });

  it('says what happens on Remove, and says nothing that is not so', () => {
    const html = landingHtml(LATEST);
    expect(html).toContain('Never press Remove');
    expect(html).not.toMatch(/open source|Zero-Secret/i);
  });
});
