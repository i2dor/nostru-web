import { npubEncode } from 'nostr-tools/nip19';
import { lookupName } from '../lib/kv';
import { PAGE_HEADERS } from '../lib/safe';
import type { Env } from '../lib/kv';

const NAME_FORMAT_RE = /^[a-z0-9][a-z0-9_-]{0,28}[a-z0-9]$|^[a-z0-9]$/;

const RELAYS = ['wss://relay.primal.net', 'wss://relay.damus.io', 'wss://nos.lol'];

const STYLE = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;min-width:0}
:root{color-scheme:dark;--line:#2a2a30;--soft:#a5a5ae;--accent:#a78bfa;--mono:'JetBrains Mono','Fira Mono',ui-monospace,Menlo,monospace}
body{background:#0d0d0f;color:#e9e9ec;font:16px/1.6 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;overflow-x:clip}
a{color:var(--accent);text-underline-offset:3px}
[hidden]{display:none!important}
header,main,footer{width:min(680px,100% - 2.5rem);margin-inline:auto}
header{padding-block:1.1rem}
.logo{font:700 1.15rem var(--mono);letter-spacing:-.02em;text-decoration:none}
main{padding-block:1.5rem 3rem}
.who{display:grid;grid-template-columns:72px minmax(0,1fr);gap:1.25rem}
#avatar,#letter{width:72px;height:72px;border-radius:50%}
#avatar{object-fit:cover}
#letter{display:grid;place-items:center;background:#6d28d9;font:700 1.6rem var(--mono)}
h1{font:700 1.5rem/1.25 var(--mono);letter-spacing:-.03em;overflow-wrap:anywhere}
.name{color:#4ade80;overflow-wrap:anywhere}
#bio{margin-top:.6rem;white-space:pre-wrap;overflow-wrap:anywhere}
#website{display:block;margin-top:.4rem;overflow-wrap:anywhere}
.key{margin-top:.8rem;font:.8rem/1.5 var(--mono);color:var(--soft);overflow-wrap:anywhere}
h2{margin-top:2.5rem;font:700 1.2rem var(--mono);letter-spacing:-.02em}
#posts{margin-top:.5rem;color:var(--soft)}
article{padding-block:1rem;border-bottom:1px solid var(--line)}
article p{color:#e9e9ec;white-space:pre-wrap;overflow-wrap:anywhere}
time{font-size:.88rem}
.empty{padding-block:3rem;text-align:center}
.empty p{margin:.8rem 0 1.5rem;color:var(--soft)}
footer{display:flex;flex-wrap:wrap;gap:.4rem 1.5rem;padding-block:1.4rem;border-top:1px solid var(--line);color:var(--soft);font-size:.92rem}
footer a{color:var(--soft)}
`;

const page = (title: string, main: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<style>${STYLE}</style>
</head>
<body>
<header><a class="logo" href="/">nostru.net</a></header>
${main}
<footer><a href="/">Get Nostru</a><a href="/#claim">Get a name</a><a href="https://github.com/i2dor/nostru">GitHub</a><span>No ads, no tracking.</span></footer>
</body>
</html>`;

const profileHtml = (name: string, pubkey: string) => page(`${name}@nostru.net`, `<main id="name-page" data-key="${pubkey}" data-relays="${RELAYS.join(' ')}">
  <div class="who">
    <div><div id="letter" aria-hidden="true">${name.slice(0, 1).toUpperCase()}</div><img id="avatar" alt="" referrerpolicy="no-referrer" hidden></div>
    <div>
      <h1 id="display-name">${name}</h1>
      <div class="name">${name}@nostru.net</div>
      <p id="bio" hidden></p>
      <a id="website" target="_blank" rel="noopener noreferrer nofollow" hidden></a>
      <p class="key">${npubEncode(pubkey)}</p>
    </div>
  </div>
  <h2>Latest posts</h2>
  <div id="posts">Reading them from relays...</div>
</main>
<script src="/assets/name.js"></script>`);

// The name comes here only when it has the form of one
const notFoundHtml = (name: string) => page('Nobody has this name', `<main class="empty">
  <h1>${name ? `${name}@nostru.net is free` : 'This can not be a name'}</h1>
  <p>${name ? 'Nobody has claimed this name.' : 'A name has 1 to 30 of these: a-z, 0-9, hyphens and underscores.'}</p>
  <a href="/${name ? `?claim=${encodeURIComponent(name)}` : '#claim'}">${name ? `Claim ${name}@nostru.net` : 'Choose a name'}</a>
</main>`);

export async function handleProfile(request: Request, env: Env): Promise<Response> {
  const name = new URL(request.url).pathname.slice(1);
  if (!NAME_FORMAT_RE.test(name)) return new Response(notFoundHtml(''), { status: 400, headers: PAGE_HEADERS });

  const pubkey = await lookupName(env.NIP05, name);
  if (!pubkey || !/^[0-9a-f]{64}$/.test(pubkey)) return new Response(notFoundHtml(name), { status: 404, headers: PAGE_HEADERS });

  return new Response(profileHtml(name, pubkey), { status: 200, headers: { ...PAGE_HEADERS, 'Cache-Control': 'public, max-age=60' } });
}
