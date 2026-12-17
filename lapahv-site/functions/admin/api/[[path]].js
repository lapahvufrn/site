// Gravação do painel. Só chega aqui quem passou pelo _middleware.js (login conferido).
const TIPOS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const ID = /^[A-Za-z0-9_-]{1,80}$/;
const erro = (msg, status) => new Response(msg, { status });

export async function onRequest({ request, env, params, data }) {
  const partes = params.path || [];
  const metodo = request.method;

  // Toda gravação precisa deste cabeçalho: um site de fora não consegue mandá-lo (proteção contra CSRF).
  if (metodo !== 'GET' && request.headers.get('x-lapahv') !== '1') return erro('Pedido recusado.', 403);

  if (partes[0] === 'eu' && metodo === 'GET') return Response.json({ email: data.email });

  if (partes[0] === 'foto' && metodo === 'POST') {
    const form = await request.formData();
    const f = form.get('arquivo');
    if (!f || typeof f === 'string') return erro('Envie uma foto.', 400);
    const ext = TIPOS[f.type];
    if (!ext) return erro('Use uma foto em JPG, PNG ou WebP.', 415);
    if (f.size > 10 * 1024 * 1024) return erro('A foto passa de 10 MB.', 413);
    const nome = crypto.randomUUID() + '.' + ext;
    await env.FOTOS.put(nome, f.stream(), { httpMetadata: { contentType: f.type } });
    return Response.json({ url: '/fotos/' + nome });
  }

  if ((partes[0] === 'textos' || partes[0] === 'dados') && partes.length === 2 && ID.test(partes[1])) {
    const col = partes[0], id = partes[1];
    const tudo = (await env.CONTEUDO.get(col, 'json')) || {};
    if (metodo === 'PUT') {
      const txt = await request.text();
      if (txt.length > 400000) return erro('Conteúdo grande demais.', 413);
      let corpo; try { corpo = JSON.parse(txt); } catch (e) { return erro('JSON inválido.', 400); }
      if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) return erro('JSON inválido.', 400);
      corpo.por = data.email;
      tudo[id] = corpo;
    } else if (metodo === 'DELETE') {
      delete tudo[id];
    } else return erro('Método não permitido.', 405);
    await env.CONTEUDO.put(col, JSON.stringify(tudo));
    return Response.json({ ok: true });
  }

  return erro('Não encontrado.', 404);
}
