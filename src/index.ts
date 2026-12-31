import { handleLanding } from './handlers/landing';
import { handleNip05 } from './handlers/nip05';
import { handleClaim } from './handlers/claim';
import { handleCheck } from './handlers/check';
import { handleLnurlp } from './handlers/lnurlp';
import { handleProfile } from './handlers/profile';
import { ICON_HEADERS, SCRIPT_HEADERS } from './lib/safe';
import { ICON_SVG } from './pages/icon';
import { NAME_JS } from './pages/name';
import { SITE_JS } from './pages/site';
import type { Env } from './lib/kv';

const SCRIPTS = new Map([['/assets/site.js', SITE_JS], ['/assets/name.js', NAME_JS]]);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.protocol === 'http:') {
      return Response.redirect(`https://${url.host}${url.pathname}${url.search}`, 301);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        },
      });
    }

    if (url.pathname === '/.well-known/nostr.json') return handleNip05(request, env);
    const paid = url.pathname.match(/^\/\.well-known\/lnurlp\/([a-z0-9_-]{1,30})$/i);
    if (paid?.[1]) return handleLnurlp(paid[1]);
    if (url.pathname === '/claim') return handleClaim(request, env);
    if (url.pathname === '/check') return handleCheck(request, env);
    const script = SCRIPTS.get(url.pathname);
    if (script) return new Response(script, { headers: SCRIPT_HEADERS });
    if (url.pathname === '/assets/icon.svg') return new Response(ICON_SVG, { headers: ICON_HEADERS });
    if (url.pathname === '/' || url.pathname === '') return handleLanding();

    if (/^\/[a-z0-9][a-z0-9_-]{0,29}$/.test(url.pathname)) return handleProfile(request, env);

    return new Response('Not found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;
