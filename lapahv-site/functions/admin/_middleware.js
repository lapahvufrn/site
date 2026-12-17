// Tudo em /admin/* passa por aqui. O Cloudflare Access já pede o login antes;
// este código confere de novo a assinatura do Access, para que ninguém grave sem estar autorizado.
const b64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
let certs = null, certsEm = 0;

async function chaves(env) {
  if (certs && Date.now() - certsEm < 3600e3) return certs;
  const r = await fetch(`https://${env.TEAM_DOMAIN}/cdn-cgi/access/certs`);
  certs = (await r.json()).keys; certsEm = Date.now();
  return certs;
}

async function verifica(token, env) {
  const [h, p, sig] = token.split('.');
  if (!h || !p || !sig) return null;
  const head = JSON.parse(new TextDecoder().decode(b64url(h)));
  const body = JSON.parse(new TextDecoder().decode(b64url(p)));
  const jwk = (await chaves(env)).find(k => k.kid === head.kid);
  if (!jwk || head.alg !== 'RS256') return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(sig), new TextEncoder().encode(h + '.' + p));
  if (!ok) return null;
  const aud = Array.isArray(body.aud) ? body.aud : [body.aud];
  if (!aud.includes(env.POLICY_AUD)) return null;
  if (body.iss !== `https://${env.TEAM_DOMAIN}`) return null;
  if (!body.exp || body.exp * 1000 < Date.now()) return null;
  return body;
}

export async function onRequest(ctx) {
  const { request, env } = ctx;
  const host = new URL(request.url).hostname;

  // Só para testar no próprio computador (wrangler pages dev). Nunca vale no site publicado.
  if (env.DEV_SEM_LOGIN === '1' && (host === 'localhost' || host === '127.0.0.1')) {
    ctx.data.email = 'teste@local';
    return ctx.next();
  }

  const token = request.headers.get('cf-access-jwt-assertion');
  let quem = null;
  try { if (token && env.TEAM_DOMAIN && env.POLICY_AUD) quem = await verifica(token, env); } catch (e) { quem = null; }
  if (!quem || !quem.email) return new Response('Faça login para continuar.', { status: 401 });

  const lista = (env.ADMINS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (lista.length && !lista.includes(quem.email.toLowerCase())) return new Response('Este e-mail não pode administrar o site.', { status: 403 });

  ctx.data.email = quem.email;
  return ctx.next();
}
