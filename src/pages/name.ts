// The script of the page of a name: it reads the profile and the posts from relays, in the visitor's browser.
// A relay may answer anything, so each event is checked here: its id, and its signature (BIP-340).
export const NAME_JS = String.raw`(function () {
  var P = 2n ** 256n - 2n ** 32n - 977n;
  var N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
  var G = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n, 1n];
  function mod(a) { var r = a % P; return r < 0n ? r + P : r; }
  function pow(a, e) { var r = 1n; for (a = mod(a); e > 0n; e >>= 1n) { if (e & 1n) r = mod(r * a); a = mod(a * a); } return r; }
  function twice(p) {
    var y2 = mod(p[1] * p[1]), s = mod(4n * p[0] * y2), m = mod(3n * p[0] * p[0]), x = mod(m * m - 2n * s);
    return [x, mod(m * (s - x) - 8n * y2 * y2), mod(2n * p[1] * p[2])];
  }
  function add(p, q) { // points as X, Y, Z; null is the point at infinity
    if (!p) return q;
    if (!q) return p;
    var a = mod(p[2] * p[2]), b = mod(q[2] * q[2]);
    var u = mod(p[0] * b), v = mod(q[0] * a), s = mod(p[1] * b * q[2]), t = mod(q[1] * a * p[2]);
    if (u === v) return s === t ? twice(p) : null;
    var h = mod(v - u), r = mod(t - s), h2 = mod(h * h), h3 = mod(h * h2), w = mod(u * h2), x = mod(r * r - h3 - 2n * w);
    return [x, mod(r * (w - x) - s * h3), mod(h * p[2] * q[2])];
  }
  function times(p, k) { var r = null; for (; k > 0n; k >>= 1n) { if (k & 1n) r = add(r, p); p = twice(p); } return r; }
  function bytes(hex) { return Uint8Array.from(hex.match(/../g), function (b) { return parseInt(b, 16); }); }
  async function sha(data) {
    var out = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(out), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }
  var HEX64 = /^[0-9a-f]{64}$/, HEX128 = /^[0-9a-f]{128}$/;

  async function isReal(e) {
    if (!e || !HEX64.test(e.id) || !HEX64.test(e.pubkey) || !HEX128.test(e.sig) || typeof e.content !== 'string') return false;
    var text = JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content]);
    if (await sha(new TextEncoder().encode(text)) !== e.id) return false;
    var x = BigInt('0x' + e.pubkey), r = BigInt('0x' + e.sig.slice(0, 64)), s = BigInt('0x' + e.sig.slice(64));
    if (x >= P || r >= P || s >= N) return false;
    var c = mod(x * x * x + 7n), y = pow(c, (P + 1n) / 4n);
    if (mod(y * y) !== c) return false;
    if (y & 1n) y = P - y;
    var tag = await sha(new TextEncoder().encode('BIP0340/challenge'));
    var k = BigInt('0x' + await sha(bytes(tag + tag + e.sig.slice(0, 64) + e.pubkey + e.id))) % N;
    var R = add(times(G, s), times([x, y, 1n], (N - k) % N));
    if (!R) return false;
    var z = pow(R[2], P - 2n), z2 = mod(z * z);
    return mod(R[0] * z2) === r && (mod(R[1] * z2 * z) & 1n) === 0n;
  }
  if (typeof document === 'undefined') return isReal; // for the tests

  var $ = function (id) { return document.getElementById(id); };
  var KEY = $('name-page').dataset.key, RELAYS = $('name-page').dataset.relays.split(' ');
  var seen = {}, posts = [], newest = 0, LATER = 600;

  function put(id, text) { $(id).textContent = text; $(id).hidden = !text; }
  function said(v, most) { return typeof v === 'string' ? v.trim().slice(0, most) : ''; }

  function showProfile(event) {
    var meta;
    try { meta = JSON.parse(event.content); } catch (e) { return; }
    if (!meta || typeof meta !== 'object' || event.created_at <= newest) return;
    newest = event.created_at;
    var name = said(meta.display_name, 80) || said(meta.name, 80);
    if (name) $('display-name').textContent = name;
    put('bio', said(meta.about, 1000));
    var site = said(meta.website, 300);
    if (/^https?:\/\//i.test(site)) { put('website', site.replace(/^https?:\/\//i, '')); $('website').href = site; } else put('website', '');
    var picture = said(meta.picture, 2000);
    $('avatar').hidden = true;
    $('letter').hidden = false;
    if (/^https:\/\//i.test(picture)) $('avatar').src = picture;
  }
  $('avatar').addEventListener('load', function () { $('avatar').hidden = false; $('letter').hidden = true; });

  function showPosts() {
    posts.sort(function (a, b) { return b.created_at - a.created_at; });
    $('posts').replaceChildren.apply($('posts'), posts.slice(0, 20).map(function (post) {
      var el = document.createElement('article'), text = document.createElement('p'), time = document.createElement('time');
      text.textContent = post.content.length > 3000 ? post.content.slice(0, 3000) + '...' : post.content;
      time.textContent = new Date(post.created_at * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
      el.append(text, time);
      return el;
    }));
  }

  async function take(event) {
    if (!event || event.pubkey !== KEY || (event.kind !== 0 && event.kind !== 1) || seen[event.id]) return;
    if (!(event.created_at < Date.now() / 1000 + LATER)) return;
    seen[event.id] = true;
    if (!await isReal(event)) { delete seen[event.id]; return; }
    if (event.kind === 0) showProfile(event);
    else { posts.push(event); showPosts(); }
  }

  RELAYS.forEach(function (url) {
    try {
      var ws = new WebSocket(url), count = 0;
      ws.onopen = function () { ws.send(JSON.stringify(['REQ', 'page', { kinds: [0], authors: [KEY], limit: 1 }, { kinds: [1], authors: [KEY], limit: 20 }])); };
      ws.onmessage = function (m) {
        if (typeof m.data !== 'string' || m.data.length > 200000 || ++count > 60) return;
        try { var d = JSON.parse(m.data); if (d[0] === 'EVENT') take(d[2]).catch(function () {}); } catch (e) { /* not an answer */ }
      };
      setTimeout(function () { ws.close(); }, 8000);
    } catch (e) { /* the other relays */ }
  });
  setTimeout(function () { if (!posts.length) $('posts').textContent = 'No posts found.'; }, 9000);
})()
`;
