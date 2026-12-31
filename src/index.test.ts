import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockNip05, mockClaim, mockCheck, mockLanding, mockProfile } = vi.hoisted(() => ({
  mockNip05:   vi.fn(),
  mockClaim:   vi.fn(),
  mockCheck:   vi.fn(),
  mockLanding: vi.fn(),
  mockProfile: vi.fn(),
}));

vi.mock('./handlers/nip05',   () => ({ handleNip05:   mockNip05   }));
vi.mock('./handlers/claim',   () => ({ handleClaim:   mockClaim   }));
vi.mock('./handlers/check',   () => ({ handleCheck:   mockCheck   }));
vi.mock('./handlers/landing', () => ({ handleLanding: mockLanding }));
vi.mock('./handlers/profile', () => ({ handleProfile: mockProfile }));

import worker from './index';

const OK = new Response('ok', { status: 200 });
const ENV = { NIP05: {} as KVNamespace };

function req(path: string, method = 'GET'): Request {
  return new Request('https://nostru.net' + path, { method });
}

describe('router', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNip05.mockResolvedValue(OK);
    mockClaim.mockResolvedValue(OK);
    mockCheck.mockResolvedValue(OK);
    mockLanding.mockResolvedValue(OK);
    mockProfile.mockResolvedValue(OK);
  });

  it('routes GET / to landing', async () => {
    await worker.fetch(req('/'), ENV);
    expect(mockLanding).toHaveBeenCalledOnce();
  });

  it('routes GET /.well-known/nostr.json to nip05 handler', async () => {
    await worker.fetch(req('/.well-known/nostr.json'), ENV);
    expect(mockNip05).toHaveBeenCalledOnce();
  });

  it('routes POST /claim to claim handler', async () => {
    await worker.fetch(req('/claim', 'POST'), ENV);
    expect(mockClaim).toHaveBeenCalledOnce();
  });

  it('routes GET /check to check handler', async () => {
    await worker.fetch(req('/check'), ENV);
    expect(mockCheck).toHaveBeenCalledOnce();
  });

  it('redirects http to https', async () => {
    const res = await worker.fetch(new Request('http://nostru.net/check?name=alice'), ENV);
    expect(res.status).toBe(301);
    expect(res.headers.get('Location')).toBe('https://nostru.net/check?name=alice');
  });

  it('routes GET /:name to profile handler', async () => {
    await worker.fetch(req('/alice'), ENV);
    expect(mockProfile).toHaveBeenCalledOnce();
  });

  it('serves the scripts of the pages as files', async () => {
    for (const path of ['/assets/site.js', '/assets/name.js']) {
      const res = await worker.fetch(req(path), ENV);
      expect(res.status).toBe(200);
      expect(res.headers.get('Content-Type')).toContain('text/javascript');
      const text = await res.text();
      expect(() => new Function(text)).not.toThrow();
    }
    const icon = await worker.fetch(req('/assets/icon.svg'), ENV);
    expect(icon.headers.get('Content-Type')).toBe('image/svg+xml');
    expect(await icon.text()).toMatch(/^<svg [^]*<\/svg>$/);
    expect((await worker.fetch(req('/assets/other.js'), ENV)).status).toBe(404);
  });

  it('returns 404 for unknown routes', async () => {
    const res = await worker.fetch(req('/unknown/path'), ENV);
    expect(res.status).toBe(404);
  });

  it('routes DELETE /claim to claim handler', async () => {
    await worker.fetch(req('/claim', 'DELETE'), ENV);
    expect(mockClaim).toHaveBeenCalledOnce();
  });

  it('returns 204 with CORS headers for OPTIONS preflight', async () => {
    const res = await worker.fetch(req('/claim', 'OPTIONS'), ENV);
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it('OPTIONS includes DELETE and Authorization in CORS headers', async () => {
    const res = await worker.fetch(req('/claim', 'OPTIONS'), ENV);
    expect(res.headers.get('Access-Control-Allow-Methods')).toContain('DELETE');
    expect(res.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
  });
});
