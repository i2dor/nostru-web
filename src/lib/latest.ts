// The newest version of Nostru, read from GitHub by this server and not by the visitor's browser
export interface Latest { version: string; url: string; megabytes: string; sha256: string | null }

const API = 'https://api.github.com/repos/i2dor/nostru/releases/latest';
export const RELEASES = 'https://github.com/i2dor/nostru/releases/latest';
const VERSION = /^v(\d{1,4}\.\d{1,4}\.\d{1,4})$/;
const KEPT = 600; // seconds

const fileOf = (version: string) => `nostru-${version}-chrome.zip`;
// The address is written here, never taken from an answer
const plain = (version: string): Latest => ({
  version, url: `https://github.com/i2dor/nostru/releases/download/v${version}/${fileOf(version)}`, megabytes: '', sha256: null,
});

export function readLatest(said: unknown): Latest | null {
  const { tag_name: tag, assets } = (said ?? {}) as { tag_name?: unknown; assets?: unknown };
  const version = typeof tag === 'string' ? VERSION.exec(tag)?.[1] : undefined;
  if (!version || !Array.isArray(assets)) return null;
  const asset = (assets as { name?: unknown; size?: unknown; digest?: unknown }[]).find(a => a?.name === fileOf(version));
  if (!asset) return null;
  const sha256 = typeof asset.digest === 'string' ? /^sha256:([0-9a-f]{64})$/.exec(asset.digest)?.[1] : undefined;
  return { ...plain(version), megabytes: typeof asset.size === 'number' ? (asset.size / 1_000_000).toFixed(1) : '', sha256: sha256 ?? null };
}

// Where GitHub leads from its "latest" address: the page of one version
export function readPlace(place: string | null): Latest | null {
  const version = VERSION.exec(place?.match(/^(?:https:\/\/github\.com)?\/i2dor\/nostru\/releases\/tag\/([^/?#]+)$/)?.[1] ?? '')?.[1];
  return version ? plain(version) : null;
}

const ask = (url: string, redirect: 'follow' | 'manual') => fetch(url, {
  redirect,
  headers: { 'User-Agent': 'nostru.net', Accept: redirect === 'follow' ? 'application/vnd.github+json' : 'text/html' },
  signal: AbortSignal.timeout(2500),
  cf: { cacheEverything: true, cacheTtlByStatus: { '200-399': KEPT, '400-599': 60 } },
} as RequestInit);

// null: GitHub did not say, and the page leads to the list of versions instead
export async function latestVersion(): Promise<Latest | null> {
  try {
    const res = await ask(API, 'follow');
    const found = res.ok ? readLatest(await res.json()) : null;
    if (found) return found;
  } catch { /* the second way */ }
  try {
    return readPlace((await ask(RELEASES, 'manual')).headers.get('Location'));
  } catch {
    return null;
  }
}
