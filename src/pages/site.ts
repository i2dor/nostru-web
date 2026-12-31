// The script of the first page. As a file of its own, so that the page may run nothing that is written into it.
export const SITE_JS = String.raw`(function () {
  var $ = function (id) { return document.getElementById(id); };
  var inpName = $('inp-name'), btnClaim = $('btn-claim'), claimSt = $('claim-status'), availHint = $('avail-hint');
  var inpLookup = $('inp-lookup'), btnLookup = $('btn-lookup'), lookupSt = $('lookup-status');
  var NAME_RE = /^[a-z0-9][a-z0-9_-]{0,28}[a-z0-9]$|^[a-z0-9]$/;
  var checkTimer = null;

  function setStatus(el, type, text) {
    el.className = 'status ' + type;
    el.textContent = text;
  }

  function look() {
    btnClaim.disabled = !NAME_RE.test(inpName.value);
    availHint.className = 'hint';
    availHint.textContent = '';
    clearTimeout(checkTimer);
    var name = inpName.value;
    if (!NAME_RE.test(name)) return;
    checkTimer = setTimeout(async function () {
      try {
        var r = await fetch('/check?name=' + encodeURIComponent(name));
        var d = await r.json();
        if (inpName.value !== name) return;
        availHint.className = d.available ? 'hint good' : 'hint bad';
        availHint.textContent = name + '@nostru.net is ' + (d.available ? 'available' : 'taken or reserved');
      } catch (e) { availHint.textContent = ''; }
    }, 400);
  }
  inpName.addEventListener('input', function () { inpName.value = inpName.value.toLowerCase(); look(); });

  // From the page of a name that nobody has: /?claim=name
  var wanted = (new URLSearchParams(location.search).get('claim') || '').toLowerCase();
  if (NAME_RE.test(wanted)) { inpName.value = wanted; look(); $('claim').scrollIntoView(); }

  async function sha256hex(text) {
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  btnClaim.addEventListener('click', async function () {
    if (!window.nostr) {
      setStatus(claimSt, 'err', 'This page finds no Nostr extension. With Nostru, claim the name right in your profile there. Or let websites see it: Settings, Web pages, Connected sites, Sign in to websites with Nostru. Then load this page again.');
      return;
    }
    btnClaim.disabled = true;
    setStatus(claimSt, 'info', 'Your extension asks you to sign the claim...');
    try {
      var pubkey, signedEvent;
      try {
        pubkey = await window.nostr.getPublicKey();
        var body = JSON.stringify({ name: inpName.value, pubkey: pubkey });
        signedEvent = await window.nostr.signEvent({
          kind: 27235,
          created_at: Math.floor(Date.now() / 1000),
          tags: [['u', location.origin + '/claim'], ['method', 'POST'], ['payload', await sha256hex(body)]],
          content: '',
        });
      } catch (e) {
        setStatus(claimSt, 'err', (e && e.message) || 'Signature refused');
        btnClaim.disabled = false;
        return;
      }
      var r = await fetch('/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Nostr ' + btoa(JSON.stringify(signedEvent)) },
        body: body,
      });
      var d = await r.json();
      if (r.ok) {
        setStatus(claimSt, 'ok', d.name + '@nostru.net is yours. Now write it in your profile, in the field NIP-05, so that other people see it.');
      } else {
        setStatus(claimSt, 'err', d.error || 'Something went wrong');
        btnClaim.disabled = false;
      }
    } catch (e) {
      setStatus(claimSt, 'err', 'Network error');
      btnClaim.disabled = false;
    }
  });

  async function lookUp() {
    var name = inpLookup.value.trim().toLowerCase().replace(/@nostru\.net$/, '');
    if (!name) return;
    if (!NAME_RE.test(name)) { setStatus(lookupSt, 'err', 'A name has only a-z, 0-9, hyphens and underscores'); return; }
    setStatus(lookupSt, 'info', 'Looking up...');
    try {
      var r = await fetch('/.well-known/nostr.json?name=' + encodeURIComponent(name));
      var d = await r.json();
      if (r.ok && d.names && d.names[name]) {
        setStatus(lookupSt, 'ok', '');
        var link = document.createElement('a');
        link.href = '/' + name;
        link.textContent = 'See ' + name + '@nostru.net';
        var key = document.createElement('span');
        key.className = 'key';
        key.textContent = d.names[name];
        lookupSt.append(link, key);
      } else {
        setStatus(lookupSt, 'err', name + '@nostru.net is not claimed');
      }
    } catch (e) {
      setStatus(lookupSt, 'err', 'Network error');
    }
  }
  btnLookup.addEventListener('click', lookUp);
  inpLookup.addEventListener('keydown', function (e) { if (e.key === 'Enter') lookUp(); });
})();
`;
