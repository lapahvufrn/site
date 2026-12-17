// Fotos enviadas pelo painel (guardadas no R2), servidas em /fotos/<nome>.
export async function onRequestGet({ env, params }) {
  const nome = (params.path || []).join('/');
  if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(nome)) return new Response('Não encontrado', { status: 404 });
  const obj = await env.FOTOS.get(nome);
  if (!obj) return new Response('Não encontrado', { status: 404 });
  const h = new Headers();
  obj.writeHttpMetadata(h);
  h.set('etag', obj.httpEtag);
  h.set('cache-control', 'public, max-age=31536000, immutable');
  h.set('x-content-type-options', 'nosniff');
  return new Response(obj.body, { headers: h });
}
