const HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>nostru.net - Nostr identity, yours</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    :root {
      --bg: #0d0d0f;
      --surface: #18181b;
      --border: #27272a;
      --text: #e4e4e7;
      --muted: #71717a;
      --purple: #7c3aed;
      --purple-dim: #4c1d95;
      --green: #22c55e;
      --red: #ef4444;
      --mono: 'JetBrains Mono', 'Fira Mono', 'Cascadia Code', ui-monospace, monospace;
    }

    body {
      background: var(--bg);
      color: var(--text);
      font-family: var(--mono);
      font-size: 14px;
      line-height: 1.6;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }

    header {
      padding: 2rem;
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: baseline;
      gap: 1rem;
    }

    .logo {
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--purple);
      letter-spacing: -0.02em;
    }

    .tagline { color: var(--muted); font-size: 0.8rem; }

    main {
      flex: 1;
      max-width: 640px;
      width: 100%;
      margin: 0 auto;
      padding: 3rem 2rem;
      display: flex;
      flex-direction: column;
      gap: 3rem;
    }

    section { display: flex; flex-direction: column; gap: 1rem; }

    h2 {
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: var(--muted);
    }

    p { color: var(--text); max-width: 52ch; }

    .highlight { color: var(--purple); }

    label { display: block; color: var(--muted); font-size: 0.75rem; margin-bottom: 0.35rem; }

    input[type="text"] {
      width: 100%;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text);
      font-family: var(--mono);
      font-size: 0.875rem;
      padding: 0.6rem 0.75rem;
      border-radius: 4px;
      outline: none;
      transition: border-color 0.15s;
    }
    input[type="text"]:focus { border-color: var(--purple); }

    .row { display: flex; gap: 0.5rem; align-items: flex-end; }
    .row input { flex: 1; }

    button {
      background: var(--purple);
      color: #fff;
      border: none;
      font-family: var(--mono);
      font-size: 0.875rem;
      padding: 0.6rem 1.25rem;
      border-radius: 4px;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s;
    }
    button:hover { background: var(--purple-dim); }
    button:disabled { opacity: 0.4; cursor: default; }

    .status {
      font-size: 0.75rem;
      padding: 0.5rem 0.75rem;
      border-radius: 4px;
      border: 1px solid var(--border);
      display: none;
    }
    .status.ok  { border-color: var(--green); color: var(--green); display: block; }
    .status.err { border-color: var(--red);   color: var(--red);   display: block; }
    .status.info { border-color: var(--border); color: var(--muted); display: block; }

    .avail-ok  { color: var(--green); }
    .avail-no  { color: var(--red); }
    .avail-hint { font-size: 0.75rem; min-height: 1.1rem; }

    .divider { border: none; border-top: 1px solid var(--border); }

    footer {
      padding: 1.5rem 2rem;
      border-top: 1px solid var(--border);
      color: var(--muted);
      font-size: 0.75rem;
      display: flex;
      gap: 1.5rem;
      flex-wrap: wrap;
    }
    footer a { color: var(--muted); text-decoration: none; }
    footer a:hover { color: var(--text); }
  </style>
</head>
<body>

<header>
  <span class="logo">nostru.net</span>
  <span class="tagline">Nostr identity, yours</span>
</header>

<main>
  <section>
    <h2>What is this</h2>
    <p>
      Claim a free <span class="highlight">name@nostru.net</span> Nostr identity (NIP-05).
      Your public key is fetched automatically from your Nostr extension. No email, no account.
    </p>
    <p>
      Works with any Nostr client. Open source.
      Built for <a href="https://github.com/i2dor/nostru" style="color:var(--purple);text-decoration:none">Nostru</a>, the Nostr browser extension.
    </p>
  </section>

  <hr class="divider">

  <section>
    <h2>Claim your identity</h2>

    <div>
      <label for="inp-name">name (a-z, 0-9, hyphens, underscores)</label>
      <input id="inp-name" type="text" placeholder="satoshi" maxlength="30" autocomplete="off" spellcheck="false">
      <div class="avail-hint" id="avail-hint"></div>
    </div>

    <div class="row">
      <button id="btn-claim" disabled>Claim</button>
    </div>

    <div class="status" id="claim-status"></div>
  </section>

  <hr class="divider">

  <section>
    <h2>Look up an identity</h2>
    <div class="row">
      <input id="inp-lookup" type="text" placeholder="satoshi" maxlength="30" autocomplete="off" spellcheck="false">
      <button id="btn-lookup">Look up</button>
    </div>
    <div class="status" id="lookup-status"></div>
  </section>
</main>

<footer>
  <a href="https://github.com/nostr-protocol/nostr/blob/master/nips/05.md">NIP-05 spec</a>
  <a href="https://github.com/i2dor/nostru">Nostru extension</a>
  <span>no ads, no tracking, no accounts</span>
</footer>

<script>
(function () {
  var $ = function(id) { return document.getElementById(id); };
  var inpName  = $('inp-name');
  var btnClaim = $('btn-claim');
  var claimSt  = $('claim-status');
  var availHint = $('avail-hint');
  var inpLookup = $('inp-lookup');
  var btnLookup = $('btn-lookup');
  var lookupSt  = $('lookup-status');

  var NAME_RE = /^[a-z0-9][a-z0-9_-]{0,28}[a-z0-9]$|^[a-z0-9]$/;

  var checkTimer = null;

  function setStatus(el, type, text) {
    el.className = 'status ' + type;
    el.textContent = text;
  }

  function updateClaimBtn() {
    btnClaim.disabled = !NAME_RE.test(inpName.value);
  }

  inpName.addEventListener('input', function() {
    updateClaimBtn();
    availHint.className = 'avail-hint';
    availHint.textContent = '';
    clearTimeout(checkTimer);
    var name = inpName.value;
    if (!NAME_RE.test(name)) return;
    checkTimer = setTimeout(async function() {
      try {
        var r = await fetch('/check?name=' + encodeURIComponent(name));
        var d = await r.json();
        if (d.available) {
          availHint.className = 'avail-hint avail-ok';
          availHint.textContent = name + '@nostru.net is available';
        } else {
          availHint.className = 'avail-hint avail-no';
          availHint.textContent = name + '@nostru.net is taken or reserved';
        }
      } catch (e) { availHint.textContent = ''; }
    }, 400);
  });

  async function sha256hex(text) {
    var bytes = new TextEncoder().encode(text);
    var buf = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(buf)).map(function(b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  btnClaim.addEventListener('click', async function() {
    if (!window.nostr) {
      setStatus(claimSt, 'err', 'You need a Nostr extension, such as Nostru. In Nostru, open Settings, Connected sites, turn on Sign in to websites with Nostru, then reload this page.');
      return;
    }
    btnClaim.disabled = true;
    setStatus(claimSt, 'info', 'Claiming...');
    try {
      var pubkey;
      try {
        pubkey = await window.nostr.getPublicKey();
      } catch (e) {
        setStatus(claimSt, 'err', (e && e.message) || 'Could not get public key');
        btnClaim.disabled = false;
        return;
      }
      var body = JSON.stringify({ name: inpName.value, pubkey: pubkey });
      var payloadHash = await sha256hex(body);
      var claimUrl = location.origin + '/claim';
      var eventTemplate = {
        kind: 27235,
        created_at: Math.floor(Date.now() / 1000),
        tags: [['u', claimUrl], ['method', 'POST'], ['payload', payloadHash]],
        content: '',
      };
      var signedEvent;
      try {
        signedEvent = await window.nostr.signEvent(eventTemplate);
      } catch (e) {
        setStatus(claimSt, 'err', (e && e.message) || 'Signature refused');
        btnClaim.disabled = false;
        return;
      }
      var r = await fetch('/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Nostr ' + btoa(JSON.stringify(signedEvent)),
        },
        body: body,
      });
      var d = await r.json();
      if (r.ok) {
        setStatus(claimSt, 'ok', 'Claimed! Your identity: ' + d.name + '@nostru.net');
      } else {
        setStatus(claimSt, 'err', d.error || 'Something went wrong');
        btnClaim.disabled = false;
      }
    } catch (e) {
      setStatus(claimSt, 'err', 'Network error');
      btnClaim.disabled = false;
    }
  });

  btnLookup.addEventListener('click', async function() {
    var name = inpLookup.value.trim();
    if (!name) return;
    setStatus(lookupSt, 'info', 'Looking up...');
    try {
      var r = await fetch('/.well-known/nostr.json?name=' + encodeURIComponent(name));
      var d = await r.json();
      if (r.ok && d.names && d.names[name]) {
        setStatus(lookupSt, 'ok', name + '@nostru.net -> ' + d.names[name]);
      } else {
        setStatus(lookupSt, 'err', name + '@nostru.net is not claimed');
      }
    } catch (e) {
      setStatus(lookupSt, 'err', 'Network error');
    }
  });
})();
</script>

</body>
</html>`;

export async function handleLanding(): Promise<Response> {
  return new Response(HTML, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
