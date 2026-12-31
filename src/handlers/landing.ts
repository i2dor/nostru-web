import { latestVersion, RELEASES, type Latest } from '../lib/latest';
import { PAGE_HEADERS } from '../lib/safe';

// When it is 2027 everywhere: until then a claimed name brings the badge Last Block 2026
export const LAST_BLOCK_ENDS = Date.UTC(2027, 0, 1, 12);

const STYLE = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;min-width:0}
:root{color-scheme:dark;--bg:#0d0d0f;--raised:#18181b;--line:#2a2a30;--text:#e9e9ec;--soft:#a5a5ae;--accent:#a78bfa;--fill:#6d28d9;--good:#4ade80;--bad:#f87171;
  --mono:'JetBrains Mono','Fira Mono','Cascadia Code',ui-monospace,Menlo,monospace;--sans:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
html{scroll-behavior:smooth;scroll-padding-top:1.5rem}
body{background:var(--bg);color:var(--text);font:16px/1.6 var(--sans);overflow-x:clip}
a{color:var(--accent);text-underline-offset:3px}
a:focus-visible,button:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.wide{width:min(1080px,100% - 2.5rem);margin-inline:auto}
header .wide{display:flex;flex-wrap:wrap;align-items:center;gap:.25rem 1.5rem;padding-block:1.1rem}
.logo{font:700 1.15rem var(--mono);color:var(--accent);letter-spacing:-.02em;margin-right:auto;display:flex;align-items:center;gap:.6rem}
nav{display:flex;flex-wrap:wrap;gap:0 1.25rem}
nav a{color:var(--soft);text-decoration:none;font-size:.95rem;padding:.5rem 0}
nav a:hover{color:var(--text)}
.hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:clamp(2rem,5vw,4rem);align-items:center;padding-block:clamp(2rem,6vw,4.5rem)}
h1{font:700 clamp(2rem,5vw,3rem)/1.08 var(--mono);letter-spacing:-.04em;text-wrap:balance}
h2{font:700 clamp(1.4rem,3vw,1.75rem)/1.2 var(--mono);letter-spacing:-.03em;text-wrap:balance}
h3{font-size:1.08rem;line-height:1.35}
.hero p{margin-top:1.1rem;max-width:34rem}
.soft{color:var(--soft)}
.acts{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:1.6rem}
.btn,button{display:inline-flex;align-items:center;min-height:44px;padding:.6rem 1.2rem;border-radius:8px;border:1px solid var(--fill);background:var(--fill);color:#fff;font:600 .98rem var(--sans);text-decoration:none;cursor:pointer;white-space:nowrap}
.btn:hover,button:hover{background:#7c3aed}
.btn.plain{background:none;border-color:var(--line);color:var(--text)}
.btn.plain:hover{border-color:var(--accent)}
button:disabled{opacity:.45;cursor:default}
.small{font-size:.9rem;color:var(--soft)}
.view{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--raised);font-size:.8rem;line-height:1.5}
.bar{display:flex;align-items:center;gap:.4rem;padding:.55rem .8rem;border-bottom:1px solid var(--line);color:var(--soft);font-size:.75rem}
.bar i{width:.6rem;height:.6rem;border-radius:50%;background:var(--line)}
.bar span{margin-left:.5rem;padding:.1rem .7rem;border-radius:99px;background:var(--bg);flex:1}
.split{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)}
.paper{background:#f7f6f2;color:#26262b;padding:1.1rem}
.paper b{display:block;font:700 1.05rem/1.25 Georgia,serif;margin-bottom:.6rem}
.paper p{margin:0 0 .6rem;font-family:Georgia,serif}
.paper mark{background:#d9c8ff;color:inherit;padding:.05em 0}
.panel{padding:.9rem;display:grid;gap:.85rem;align-content:start}
.panel h4{font-size:.8rem;color:var(--soft);font-weight:600}
.said{display:grid;grid-template-columns:1.6rem minmax(0,1fr);gap:.55rem}
.said em{width:1.6rem;height:1.6rem;border-radius:50%;display:grid;place-items:center;font:700 .7rem var(--sans);color:#fff}
.said b{display:block}
.said q{display:block;border-left:2px solid var(--accent);padding-left:.5rem;color:var(--soft);quotes:none}
.box{border:1px solid var(--line);border-radius:8px;padding:.45rem .6rem;color:var(--soft)}
.band{border-top:1px solid var(--line);padding-block:clamp(2.5rem,6vw,4.25rem)}
.four{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2.25rem clamp(1.5rem,5vw,4rem);margin-top:2rem}
.four p{margin-top:.4rem;color:var(--soft)}
.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(2rem,5vw,4rem)}
ol{margin-top:1.4rem;padding-left:1.4rem;display:grid;gap:1rem}
ol li::marker{color:var(--accent);font-weight:700}
.two p{margin-top:.8rem;max-width:36rem}
code{font:.88em var(--mono);background:var(--raised);border:1px solid var(--line);border-radius:5px;padding:.1em .4em;overflow-wrap:anywhere}
.sum{display:block;margin-top:.35rem;font:.8rem/1.5 var(--mono);color:var(--soft);overflow-wrap:anywhere}
.badge{border:1px solid var(--accent);border-radius:10px;padding:.7rem 1rem}
.never{border:1px solid #7f3b3b;border-radius:10px;padding:.9rem 1.1rem;margin-top:1.4rem}
label{display:block;margin-bottom:.4rem;font-weight:600}
.row{display:flex;gap:.6rem}
.field{flex:1;display:flex;align-items:center;border:1px solid var(--line);border-radius:8px;background:var(--raised);padding-right:.8rem}
.field:focus-within{border-color:var(--accent)}
.field span{flex:none;color:var(--soft);font:.92rem var(--mono)}
input{width:100%;min-height:44px;border:0;background:none;color:var(--text);font:1rem var(--mono);padding:.6rem .3rem .6rem .8rem}
.field input:focus-visible{outline:none}
form,.ask{margin-top:1.5rem}
.hint{min-height:1.6rem;margin-top:.35rem;font-size:.9rem}
.good{color:var(--good)}.bad{color:var(--bad)}
.status{display:none;margin-top:.6rem;padding:.65rem .85rem;border:1px solid var(--line);border-radius:8px;font-size:.92rem;overflow-wrap:anywhere}
.status.ok,.status.err,.status.info{display:block}
.status.ok{border-color:var(--good)}.status.err{border-color:var(--bad)}.status.info{color:var(--soft)}
.key{display:block;font:.8rem var(--mono);color:var(--soft)}
ul{list-style:none;display:grid;gap:1rem;margin-top:1.5rem}
ul b{display:block}
ul span{color:var(--soft)}
.facts{grid-template-columns:repeat(2,minmax(0,1fr));gap:1.4rem clamp(1.5rem,5vw,4rem)}
footer{border-top:1px solid var(--line);color:var(--soft);font-size:.92rem}
footer .wide{display:flex;flex-wrap:wrap;gap:.4rem 1.5rem;padding-block:1.6rem}
footer a{color:var(--soft)}
@media(max-width:820px){.hero,.two{grid-template-columns:minmax(0,1fr)}}
@media(max-width:560px){.four,.facts{grid-template-columns:minmax(0,1fr)}.split{grid-template-columns:minmax(0,1fr)}.row{flex-wrap:wrap}.row button{width:100%;justify-content:center}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;

export function landingHtml(latest: Latest | null, now = Date.now()): string {
  const download = latest
    ? `<a class="btn" href="${latest.url}">Download Nostru ${latest.version}</a>`
    : `<a class="btn" href="${RELEASES}">Download the newest version</a>`;
  const about = latest
    ? `<p class="small">A zip file${latest.megabytes ? `, ${latest.megabytes} MB` : ''}, from GitHub.${latest.sha256
      ? ` Its SHA-256, if you want to check it: <span class="sum">${latest.sha256}</span>`
      : ` Its SHA-256 is <a href="${RELEASES}">on the page of the version</a>.`}</p>`
    : `<p class="small">On that page, take the file that ends in <code>-chrome.zip</code>. Its SHA-256 stands next to it.</p>`;
  const badge = now < LAST_BLOCK_ENDS
    ? '\n    <p class="badge"><strong>Claim yours before January 1, 12:00 UTC</strong>, and the badge Last Block 2026 is yours too. Badges go out in January.</p>' : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nostru, a Nostr client that lives in your browser</title>
<meta name="description" content="Nostru is a free Chrome extension for Nostr: feed, private messages, comments on any web page, lives, zaps. With a free name@nostru.net.">
<meta property="og:title" content="Nostru, a Nostr client that lives in your browser">
<meta property="og:description" content="A free Chrome extension. Read and post, write privately, talk about the web page in front of you, go live, send zaps.">
<meta property="og:url" content="https://nostru.net/">
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<style>${STYLE}</style>
</head>
<body>
<header><div class="wide">
  <span class="logo"><img src="/assets/icon.svg" width="28" height="28" alt="">nostru.net</span>
  <nav><a href="#install">Install</a><a href="#claim">Get a name</a><a href="#privacy">Privacy</a><a href="https://github.com/i2dor/nostru">GitHub</a></nav>
</div></header>

<main>
<div class="wide hero">
  <div>
    <h1>Nostru, a Nostr client that lives in your browser</h1>
    <p>A free Chrome extension. Read and post, write privately, talk about the web page in front of you, go live, send zaps.</p>
    <p class="soft">Nostr is a network without an owner. Your account is a key that you hold, and it works in every Nostr app.</p>
    <div class="acts"><a class="btn" href="#install">Install Nostru</a><a class="btn plain" href="https://github.com/i2dor/nostru">See the source</a></div>
  </div>
  <div class="view" role="img" aria-label="A drawing: a web page with a marked sentence at the left, and Nostru at the right with what two people said about that page">
    <div class="bar"><i></i><i></i><i></i><span>a-page-you-read.example</span></div>
    <div class="split">
      <div class="paper"><b>The bread that needs two days</b><p>Most of the work is waiting. <mark>The dough does the rest by itself, if you leave it alone.</mark></p><p>Start in the evening, with flour, water and salt.</p></div>
      <div class="panel">
        <h4>On this page</h4>
        <div class="said"><em style="background:#7c3aed">A</em><div><b>Ana</b><q>if you leave it alone</q>The hardest part, every time.</div></div>
        <div class="said"><em style="background:#0f766e">M</em><div><b>Marco</b>18 hours in the cold works too.</div></div>
        <div class="box">Write a comment...</div>
      </div>
    </div>
  </div>
</div>

<section class="band"><div class="wide">
  <h2>What you can do with it</h2>
  <div class="four">
    <div><h3>All of Nostr, in one place</h3><p>Feed, articles, polls, pictures and videos, in the side panel or in a tab with two columns. Sign in to Nostr websites without giving them your key. Nostru starts simple and shows more when you want it.</p></div>
    <div><h3>The web, with other people in it</h3><p>Comment on any page, mark its best sentence, and see what others said there. The comparing is done on your own computer, so relays do not learn which pages you open.</p></div>
    <div><h3>Private messages and notes</h3><p>Messages, groups and files that only their readers can open. Notes to yourself with checklists and reminders, encrypted, on every computer where you use Nostru.</p></div>
    <div><h3>Lives and bitcoin</h3><p>Go live straight from your computer, for up to 8 viewers at a time, with guests on your screen. Send zaps from your Lightning wallet. Receive Silent Payments: you give everyone the same address, and each payment lands on a different one on the blockchain.</p></div>
  </div>
</div></section>

<section class="band" id="install"><div class="wide two">
  <div>
    <h2>Install it in three steps</h2>
    <ol>
      <li>Download the file and unzip it into a folder that you will keep. Chrome loads Nostru from there.</li>
      <li>Open <code>chrome://extensions</code>, turn on <strong>Developer mode</strong> at the top right, press <strong>Load unpacked</strong> and choose that folder.</li>
      <li>Nostru opens a page of its own: pin the icon, open the panel, then make an account or import your key.</li>
    </ol>
  </div>
  <div>
    <div class="acts" style="margin-top:0">${download}</div>
    ${about}
    <p class="small">Nostru is not in the Chrome Web Store yet, so Chrome asks for Developer mode.</p>
    <p>When there is a new version, Nostru says so at the top. Press <strong>Update</strong> there, and your accounts stay.</p>
    <p class="never"><strong>Never press Remove on the Nostru card.</strong> Chrome then deletes your accounts and payment keys. Keep a copy of your secret key somewhere else.</p>
  </div>
</div></section>

<section class="band" id="claim"><div class="wide two">
  <div>
    <h2>A free name@nostru.net</h2>
    <p>An address that people can remember, instead of a long key. It works in every Nostr app that knows NIP-05.</p>${badge}
    <p>In Nostru, claim it right in your profile. With another Nostr extension, claim it here: the extension signs, and there is no email and no account.</p>
    <div class="ask">
      <label for="inp-name">The name you want</label>
      <div class="row">
        <div class="field"><input id="inp-name" type="text" placeholder="satoshi" maxlength="30" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="avail-hint"><span>@nostru.net</span></div>
        <button id="btn-claim" type="button" disabled>Claim</button>
      </div>
      <div class="hint" id="avail-hint" role="status"></div>
      <div class="status" id="claim-status" role="status"></div>
    </div>
  </div>
  <div>
    <h2>Whose name is it?</h2>
    <p>See the key and the latest posts behind a name.</p>
    <div class="ask">
      <label for="inp-lookup">Name</label>
      <div class="row">
        <div class="field"><input id="inp-lookup" type="text" placeholder="admin" maxlength="41" autocomplete="off" autocapitalize="none" spellcheck="false"><span>@nostru.net</span></div>
        <button id="btn-lookup" type="button">Look up</button>
      </div>
      <div class="status" id="lookup-status" role="status"></div>
    </div>
  </div>
</div></section>

<section class="band" id="privacy"><div class="wide">
  <h2>What Nostru knows, and who else does</h2>
  <ul class="facts">
    <li><b>Nothing goes to its maker</b><span>No statistics, no ads, no account on a server of ours.</span></li>
    <li><b>Your secret key stays with you</b><span>It is saved encrypted with your password. Or it stays on your phone, in a signer app such as Amber.</span></li>
    <li><b>No access to websites at first</b><span>Chrome asks you when you turn on a function that needs it, such as comments on web pages. Turn it off, and the access is given back.</span></li>
    <li><b>Relays see what relays always see</b><span>What you post is public, and each relay that you use sees your IP address. When you comment on a page, its address is public too.</span></li>
    <li><b>In a live, two sides meet directly</b><span>The host and the viewers can see each other's IP address.</span></li>
    <li><b>What nostru.net keeps</b><span>The name, the public key, when it was claimed, and whether that was done in Nostru or on this page.</span></li>
  </ul>
  <p style="margin-top:1.8rem"><a href="https://github.com/i2dor/nostru/blob/main/docs/privacy-policy.md">Read the whole privacy policy</a></p>
</div></section>
</main>

<footer><div class="wide">
  <a href="https://github.com/i2dor/nostru">GitHub</a>
  <a href="https://github.com/i2dor/nostru/releases">All versions</a>
  <a href="https://github.com/nostr-protocol/nips/blob/master/05.md">NIP-05</a>
  <a href="/nostru">nostru@nostru.net</a>
  <a href="/admin">admin@nostru.net</a>
  <span>No ads, no tracking.</span>
</div></footer>
<script src="/assets/site.js"></script>
</body>
</html>`;
}

export async function handleLanding(): Promise<Response> {
  return new Response(landingHtml(await latestVersion()), { status: 200, headers: { ...PAGE_HEADERS, 'Cache-Control': 'public, max-age=300' } });
}
