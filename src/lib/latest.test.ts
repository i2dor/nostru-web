import { afterEach, describe, expect, it, vi } from 'vitest';
import { latestVersion, readLatest, readPlace } from './latest';

const SHA = 'ab'.repeat(32);
const said = (over: object = {}, asset: object = {}) => ({
  tag_name: 'v0.1.44',
  assets: [{ name: 'other.zip', size: 1 }, { name: 'nostru-0.1.44-chrome.zip', size: 826284, digest: `sha256:${SHA}`, browser_download_url: 'https://evil.example/x.zip', ...asset }],
  ...over,
});
const URL44 = 'https://github.com/i2dor/nostru/releases/download/v0.1.44/nostru-0.1.44-chrome.zip';

afterEach(() => vi.unstubAllGlobals());

describe('the newest version', () => {
  it('is read from the answer of GitHub, with an address of our own', () => {
    expect(readLatest(said())).toEqual({ version: '0.1.44', url: URL44, megabytes: '0.8', sha256: SHA });
  });

  it('is nothing for an answer that is not one', () => {
    for (const bad of [null, 'x', {}, said({ tag_name: 'v1"><script>' }), said({ assets: 'x' }), said({ tag_name: 'v0.1.45' })]) expect(readLatest(bad)).toBeNull();
    expect(readLatest(said({}, { digest: 'sha256:"><b>' }))?.sha256).toBeNull();
  });

  it('is read from the place where the latest address leads', () => {
    expect(readPlace('https://github.com/i2dor/nostru/releases/tag/v0.1.44')?.url).toBe(URL44);
    for (const bad of [null, 'https://evil.example/i2dor/nostru/releases/tag/v0.1.44', 'https://github.com/i2dor/nostru/releases', 'https://github.com/i2dor/nostru/releases/tag/v1"']) expect(readPlace(bad)).toBeNull();
  });

  it('takes the second way when the first says no, and nothing when both do', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => url.includes('api.github.com')
      ? new Response('{}', { status: 403 })
      : new Response(null, { status: 302, headers: { Location: 'https://github.com/i2dor/nostru/releases/tag/v0.1.44' } })));
    expect(await latestVersion()).toEqual({ version: '0.1.44', url: URL44, megabytes: '', sha256: null });
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('off'); }));
    expect(await latestVersion()).toBeNull();
  });
});
