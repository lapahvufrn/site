// Conteúdo editado no painel, lido por todos os visitantes.
export async function onRequestGet({ env }) {
  const [textos, dados] = await Promise.all([
    env.CONTEUDO.get('textos', 'json'),
    env.CONTEUDO.get('dados', 'json'),
  ]);
  return Response.json(
    { textos: textos || {}, dados: dados || {} },
    { headers: { 'cache-control': 'public, max-age=30' } }
  );
}
