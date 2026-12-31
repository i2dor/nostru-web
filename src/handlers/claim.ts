import { claimName, noteOf, releaseName, ClaimError } from '../lib/kv';
import { validateName, validatePubkey } from '../lib/validate';
import { verifyNip98 } from '../lib/auth';
import type { Env } from '../lib/kv';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

export async function handleClaim(request: Request, env: Env): Promise<Response> {
  // 1. Method
  if (request.method !== 'POST' && request.method !== 'DELETE') {
    return new Response(JSON.stringify({ error: 'method not allowed' }), { status: 405, headers: JSON_HEADERS });
  }

  // 2. Rate limit
  if (env.CLAIM_LIMIT) {
    const ip = request.headers.get('CF-Connecting-IP') ?? '';
    const { success } = await env.CLAIM_LIMIT.limit({ key: ip });
    if (!success) {
      return new Response(JSON.stringify({ error: 'Too many requests' }), { status: 429, headers: JSON_HEADERS });
    }
  }

  // 3. Format - body read once as text
  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return new Response(JSON.stringify({ error: 'invalid JSON body' }), { status: 400, headers: JSON_HEADERS });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return new Response(JSON.stringify({ error: 'invalid JSON body' }), { status: 400, headers: JSON_HEADERS });
  }

  if (typeof body !== 'object' || body === null) {
    return new Response(JSON.stringify({ error: 'body must be a JSON object' }), { status: 400, headers: JSON_HEADERS });
  }

  const { name, pubkey } = body as Record<string, unknown>;

  if (typeof name !== 'string' || typeof pubkey !== 'string') {
    return new Response(JSON.stringify({ error: 'name and pubkey are required strings' }), { status: 400, headers: JSON_HEADERS });
  }

  const nameErr = validateName(name);
  if (nameErr) return new Response(JSON.stringify({ error: nameErr }), { status: 422, headers: JSON_HEADERS });

  const pubkeyErr = validatePubkey(pubkey);
  if (pubkeyErr) return new Response(JSON.stringify({ error: pubkeyErr }), { status: 422, headers: JSON_HEADERS });

  // 4. Signature
  const auth = await verifyNip98(request, rawBody, pubkey);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: auth.error, code: auth.code }), { status: 401, headers: JSON_HEADERS });
  }

  // 5. DB
  if (request.method === 'DELETE') {
    try {
      await releaseName(env.NIP05, name, pubkey);
      return new Response(JSON.stringify({ ok: true, name, pubkey }), { status: 200, headers: JSON_HEADERS });
    } catch (err) {
      if (err instanceof ClaimError) {
        return new Response(JSON.stringify({ error: err.message, code: err.code }), { status: 409, headers: JSON_HEADERS });
      }
      throw err;
    }
  }

  try {
    await claimName(env.NIP05, name, pubkey, noteOf(request.headers.get('Origin')));
    return new Response(JSON.stringify({ ok: true, name, pubkey }), { status: 200, headers: JSON_HEADERS });
  } catch (err) {
    if (err instanceof ClaimError) {
      const errBody: Record<string, string> = { error: err.message, code: err.code };
      if (err.code === 'pubkey_taken' && err.owned !== undefined) errBody['owned'] = err.owned;
      return new Response(JSON.stringify(errBody), { status: 409, headers: JSON_HEADERS });
    }
    throw err;
  }
}
