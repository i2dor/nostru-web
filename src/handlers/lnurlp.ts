import { OWN_NAMES } from '../lib/own';

const WAIT_MS = 8000;

const answer = (body: string, status: number, cache = 'no-store') => new Response(body, {
  status,
  headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': cache },
});
const problem = (reason: string, status: number) => answer(JSON.stringify({ status: 'ERROR', reason }), status);

// The Lightning address name@nostru.net (LUD-16): whoever pays gets the answer of the wallet behind it, and then deals
// with that wallet alone. No money and no invoice passes through here.
export async function handleLnurlp(name: string): Promise<Response> {
  const lightning = OWN_NAMES.get(name.toLowerCase())?.lightning;
  if (!lightning) return problem('No such Lightning address', 404);
  const [user, host] = lightning.split('@');
  try {
    const res = await fetch(`https://${host}/.well-known/lnurlp/${user}`, { signal: AbortSignal.timeout(WAIT_MS) });
    const text = await res.text();
    const { tag, callback } = JSON.parse(text) as { tag?: unknown; callback?: unknown };
    const url = new URL(String(callback));
    const same = url.protocol === 'https:' && (url.hostname === host || url.hostname.endsWith(`.${host}`));
    if (!res.ok || tag !== 'payRequest' || !same) return problem('The wallet does not answer', 502);
    return answer(text, 200, 'public, max-age=60'); // as it is: the invoice names the hash of the metadata
  } catch {
    return problem('The wallet does not answer', 502);
  }
}
