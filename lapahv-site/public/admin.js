/* LaPaHV · painel de administração (Cloudflare Pages)
   Entrar = Cloudflare Access em /admin/ (código por e-mail para os endereços autorizados).
   Leitura pública: GET /api/conteudo. Gravação: /admin/api/... (protegido pelo Access e conferido no servidor).
   textos/<chave>  -> texto ou imagem trocada na página (a chave vem do conteúdo original, então não se perde se o código mudar)
   dados/<lista>   -> fichas de parasitos, quiz, plataformas e mapa */
{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const k in props) { if (k === 'class') e.className = props[k]; else if (k === 'text') e.textContent = props[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), props[k]); else e.setAttribute(k, props[k]); } kids.flat().forEach(c => c != null && e.append(c)); return e; };
const okSrc = s => typeof s === 'string' && (s.startsWith('/fotos/') || s.startsWith('https://') || s.startsWith('img/'));
let db = null, email = '', assets = null, admin = false, editando = false, textos = {}, dados = {}, LP = () => window.__lp || {};

/* ---------- 1. tudo o que é texto ou foto na página ganha uma chave ---------- */
const INLINE = new Set(['A', 'B', 'I', 'EM', 'STRONG', 'SPAN', 'BR', 'SMALL', 'SUB', 'SUP', 'MARK']);
const TEXTTAG = new Set(['H1', 'H2', 'H3', 'H4', 'P', 'LI', 'A', 'BUTTON', 'FIGCAPTION', 'SUMMARY', 'DT', 'DD', 'BLOCKQUOTE', 'TD', 'TH', 'SPAN', 'STRONG', 'SMALL', 'B', 'I', 'EM', 'LABEL']);
const SKIP = 'script,style,svg,noscript,dialog,select,textarea,input,#mp,#m-panel,#m-tourbox,#m-tipos,#m-legend,#fichas,#quiz,#pinfo,.phones,#lp-admin,#lp-bar,.lensfig,.m-tools,.m-views,#fout,#eq-coord,#eq-est,[data-view="admin"]';
const norm = s => s.replace(/\s+/g, ' ').trim();
const hash = s => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36); };
const inlineOnly = el => [...el.children].every(c => INLINE.has(c.tagName) && inlineOnly(c));
const directText = el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
const campos = [], fotos = [], porChave = {};
function scan(el) {
  if (el.matches && el.matches(SKIP)) return;
  if (el.tagName === 'IMG') { fotos.push(el); return; }
  if (el !== document.body && el.textContent.trim() && inlineOnly(el) && (directText(el) || TEXTTAG.has(el.tagName))) { campos.push(el); return; }
  [...el.children].forEach(scan);
}
scan(document.body);
const vistos = {};
const chave = (pref, base) => { const k = pref + hash(base); vistos[k] = (vistos[k] || 0) + 1; return k + '_' + vistos[k]; };
campos.forEach(el => { el.__orig = el.innerHTML; el.__k = chave('t', norm(el.innerHTML)); el.dataset.lpk = el.__k; porChave[el.__k] = el; });
fotos.forEach(el => { el.__orig = el.getAttribute('src'); el.__origAlt = el.getAttribute('alt') || ''; el.__k = chave('i', el.__orig + '|' + el.__origAlt); el.dataset.lpk = el.__k; porChave[el.__k] = el; });
/* chave de estrutura para qualquer elemento (ordem, tamanho, ocultar) */
const NAO = '#lp-bar,dialog,script,style,[data-view="admin"]';
const porEk = {};
(function marca(el, caminho) { [...el.children].forEach((c, i) => { if (c.matches(NAO)) return; const k = caminho + '.' + i; c.__ek = 'e' + hash(k); porEk[c.__ek] = c; marca(c, k); }); })(document.body, 'b');
const ZONAS = '#mp,#m-panel,#m-tourbox,#m-tipos,#fichas,#quiz,#pinfo,.phones,#eq-coord,#eq-est,.lensfig';
let layout = { ocultos: [], tam: {}, ordem: {} };
function aplicaLayout() {
  const L = layout || {};
  for (const pk in (L.ordem || {})) { const p = porEk[pk]; if (!p) continue; (L.ordem[pk] || []).forEach(ck => { const c = porEk[ck]; if (c && c.parentElement === p) p.appendChild(c); }); }
  const off = new Set(L.ocultos || []);
  Object.values(porEk).forEach(el => {
    const o = off.has(el.__ek); el.classList.toggle('lp-off', o && !editando); el.classList.toggle('lp-off-ed', o && editando);
    const f = (L.tam || {})[el.__ek]; el.style.zoom = f && f !== 1 ? String(f) : '';
  });
}
function guardaOrdem(p) { if (!p || !p.__ek) return; layout.ordem = layout.ordem || {}; layout.ordem[p.__ek] = [...p.children].map(c => c.__ek).filter(Boolean); }
let tLayout = null;
function salvaLayout() { clearTimeout(tLayout); status('Salvando…'); tLayout = setTimeout(() => db.doc('dados/layout').set(JSON.parse(JSON.stringify(layout))).then(() => status('Salvo'), () => status('Não foi possível salvar.')), 500); }

/* equipe */
function renderEquipe(lista) {
  const gr = { coord: document.getElementById('eq-coord'), est: document.getElementById('eq-est') };
  if (!gr.coord || !gr.est) return;
  gr.coord.textContent = ''; gr.est.textContent = '';
  (lista || []).forEach(p => {
    const ini = (p.nome || '').split(/\s+/).filter(Boolean); const sig = ((ini[0] || '')[0] || '') + ((ini.length > 1 ? ini[ini.length - 1] : '')[0] || '');
    const av = h('div', { class: 'av' }); if (okSrc(p.foto)) av.append(h('img', { src: p.foto, alt: '' })); else av.textContent = sig.toUpperCase();
    (gr[p.grupo] || gr.est).append(h('div', { class: 'ficha pessoa' }, av, h('div', {}, h('strong', { text: p.nome || '' }), h('p', { text: p.funcao || '' }))));
  });
  Object.entries(gr).forEach(([k, el]) => { const t = el.previousElementSibling; if (t && t.tagName === 'H3') t.classList.toggle('lp-off', !el.children.length && !editando); });
}
renderEquipe(window.__lpEquipe);

const vistaDe = el => { const s = el.closest('[data-view]'); return s ? s.dataset.view : (el.closest('footer') ? 'rodapé' : 'menu'); };

const limpa = html => window.DOMPurify ? DOMPurify.sanitize(html, { ALLOWED_TAGS: [...INLINE].map(t => t.toLowerCase()), ALLOWED_ATTR: ['href', 'target', 'rel', 'class'] }) : null;
function aplicaTextos() {
  for (const k in porChave) {
    const el = porChave[k], d = textos[k];
    if (el === document.activeElement) continue;
    if (el.tagName === 'IMG') {
      const src = d && okSrc(d.src) ? d.src : el.__orig;
      if (el.getAttribute('src') !== src) el.setAttribute('src', src);
      el.setAttribute('alt', d && typeof d.alt === 'string' ? d.alt : el.__origAlt);
      continue;
    }
    if (d && typeof d.html === 'string') { const c = limpa(d.html); if (c != null) { if (el.innerHTML !== c) el.innerHTML = c; } else el.textContent = new DOMParser().parseFromString(d.html, 'text/html').body.textContent; el.__mudou = true; }
    else if (el.__mudou) { el.innerHTML = el.__orig; el.__mudou = false; }
  }
}

/* ---------- 2. dados estruturados ---------- */
let mapaPadrao = null, bairros = [];
const mapaOriginal = () => mapaPadrao || (mapaPadrao = fetch('mapa-dados.json').then(r => r.json()));
let mapaPronto; const esperaMapa = new Promise(r => mapaPronto = r);
setTimeout(() => mapaPronto(), 6000);
window.__lpMapa = () => esperaMapa.then(() => dados.mapa ? JSON.parse(JSON.stringify(dados.mapa)) : mapaOriginal());

const PADRAO = {};
function guardaPadrao() {
  const L = LP();
  if (L.P && !PADRAO.parasitos) PADRAO.parasitos = JSON.parse(JSON.stringify(L.P));
  if (L.Q && !PADRAO.quiz) PADRAO.quiz = JSON.parse(JSON.stringify(L.Q));
  if (!PADRAO.equipe) PADRAO.equipe = JSON.parse(JSON.stringify(window.__lpEquipe || []));
  if (L.PL && !PADRAO.plataformas) PADRAO.plataformas = L.PL.map((p, i) => ({ ...JSON.parse(JSON.stringify(p)), telas: (document.querySelectorAll('.phone img')[i]?.dataset.s || '').split('|').filter(Boolean) }));
}
function aplicaDados(id) {
  const L = LP(), d = dados[id];
  if (id === 'equipe') renderEquipe(d ? d.itens : PADRAO.equipe);
  if (id === 'layout') { layout = d ? JSON.parse(JSON.stringify(d)) : { ocultos: [], tam: {}, ordem: {} }; aplicaLayout(); }
  if (id === 'parasitos' && L.P) { L.P.splice(0, L.P.length, ...(d ? d.itens : PADRAO.parasitos)); L.renderF && L.renderF(); }
  if (id === 'quiz' && L.Q) { L.Q.splice(0, L.Q.length, ...(d ? d.itens : PADRAO.quiz)); L.resetQ && L.resetQ(); }
  if (id === 'plataformas' && L.PL) {
    const it = d ? d.itens : PADRAO.plataformas;
    L.PL.splice(0, L.PL.length, ...it.map(p => ({ n: p.n, u: p.u, d: p.d, l: p.l, s: p.s })));
    document.querySelectorAll('.phone').forEach((ph, i) => {
      const p = it[i]; if (!p) return; const img = ph.querySelector('img'); const tl = (p.telas || []).filter(okSrc);
      if (tl.length) { img.dataset.s = tl.join('|'); img.src = tl[0]; }
      img.alt = 'Tela do ' + p.n + ' no celular'; ph.setAttribute('aria-label', 'Mostrar o ' + p.n);
    });
    L.showPlat && L.showPlat();
  }
}

/* ---------- 3. conexão ---------- */
const status = (t) => { document.querySelectorAll('#lp-status,#lp-bstatus').forEach(s => s.textContent = t); };
const API = (caminho, op = {}) => fetch(caminho, { credentials: 'same-origin', cache: 'no-store', redirect: 'manual', ...op, headers: { 'x-lapahv': '1', ...(op.headers || {}) } });
async function grava(col, id, dado) {
  const r = await API('/admin/api/' + col + '/' + encodeURIComponent(id), dado === null ? { method: 'DELETE' } : { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(dado) });
  if (!r.ok) throw new Error('recusado');
  if (col === 'textos') { if (dado === null) delete textos[id]; else textos[id] = dado; aplicaTextos(); }
  else { dados[id] = dado; aplicaDados(id); }
  renderAdmin();
}
db = { doc: p => { const [c, id] = p.split('/'); return { set: d => grava(c, id, d), delete: () => grava(c, id, null) }; } };
assets = { upload: async f => { const fd = new FormData(); fd.append('arquivo', f); const r = await API('/admin/api/foto', { method: 'POST', body: fd }); if (!r.ok) throw new Error(await r.text().catch(() => 'erro')); return r.json(); } };
async function conecta() {
  guardaPadrao();
  try {
    const r = await fetch('/api/conteudo', { cache: 'no-store' });
    if (r.ok) { const j = await r.json(); textos = j.textos || {}; dados = j.dados || {}; aplicaTextos(); ['parasitos', 'quiz', 'plataformas', 'mapa', 'equipe', 'layout'].forEach(id => { if (dados[id]) aplicaDados(id); }); }
  } catch (e) {}
  mapaPronto();
  try { const r = await API('/admin/api/eu'); if (r.ok && r.type === 'basic') { const j = await r.json(); admin = !!j.email; email = j.email || ''; } } catch (e) {}
  conectando = false;
  if (admin && !$('#nav a[href="#admin"]')) $('#nav').append(h('a', { href: '#admin', text: 'Administrar' }));
  renderAdmin();
}

/* ---------- 4. edição direto na página ---------- */
function liga(on) {
  editando = on; document.body.classList.toggle('lp-edit', on);
  try { sessionStorage.setItem('lp-edit', on ? '1' : ''); } catch (e) {}
  campos.forEach(el => { if (on) { el.setAttribute('contenteditable', 'true'); el.spellcheck = true; } else el.removeAttribute('contenteditable'); });
  $('#lp-bar').hidden = !on; if (!on) seleciona(null); aplicaLayout(); renderEquipe(dados.equipe ? dados.equipe.itens : PADRAO.equipe);
  if (on && location.hash === '#admin') location.hash = '#inicio';
  renderAdmin();
}
async function salvaCampo(el) {
  if (!db || !admin) return;
  const html = limpa(el.innerHTML) ?? el.textContent;
  const atual = textos[el.__k] ? textos[el.__k].html : el.__orig;
  if (norm(html) === norm(atual)) return;
  status('Salvando…');
  try {
    if (norm(html) === norm(el.__orig)) await db.doc('textos/' + el.__k).delete();
    else await db.doc('textos/' + el.__k).set({ html, orig: el.__orig, onde: vistaDe(el), em: new Date().toISOString() });
    status('Salvo');
  } catch (e) { status('Não foi possível salvar. Confira se você tem permissão de edição.'); }
}
async function trocaFoto(img) {
  if (!assets) { status('Sem permissão para enviar fotos.'); return; }
  const f = await escolheArquivo(); if (!f) return;
  status('Enviando a foto…');
  try {
    const up = await assets.upload(f);
    const alt = prompt2('Descrição da foto (para quem usa leitor de tela)', img.getAttribute('alt') || '');
    await db.doc('textos/' + img.__k).set({ src: up.url, alt: await alt, orig: img.__orig, onde: vistaDe(img), em: new Date().toISOString() });
    status('Foto trocada');
  } catch (e) { status('Não foi possível enviar: ' + (e && e.message || 'erro')); }
}
function escolheArquivo() { return new Promise(r => { const i = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' }); i.onchange = () => r(i.files[0] || null); i.click(); }); }
function prompt2(rotulo, valor) {
  return new Promise(res => {
    const d = h('dialog', { class: 'lp-dlg' }); const inp = h('textarea', { rows: 3 }); inp.value = valor;
    d.append(h('form', { method: 'dialog' }, h('label', {}, rotulo, inp), h('div', { class: 'lp-row' }, h('button', { class: 'btn solid', value: 'ok', text: 'Salvar' }))));
    d.addEventListener('close', () => { res(inp.value); d.remove(); }); document.body.append(d); d.showModal();
  });
}
let sel = null;
const SELETOR = '[data-lpk],.ico,svg,figure,.card,.ficha,.stat,.pessoa,details,li,.terms>div,.para,.btn,.pill-btn,.lp-pilula,.band,h1,h2,h3,p,ul,.cards,.gal,.stats,.cta,.split>div,.wrap';
const nomeDe = el => el.classList.contains('band') ? 'painel inteiro' : el.matches('img,figure') ? 'foto' : el.matches('svg,.ico') ? 'ícone' : el.matches(ZONAS) ? 'bloco interativo' : el.matches('h1,h2,h3,h4') ? 'título' : el.matches('a,button,.btn,.pill-btn') ? 'botão ou link' : el.matches('li') ? 'item de lista' : el.matches('.ficha,.card,.stat,.pessoa,.terms>div,details') ? 'cartão' : el.matches('p,figcaption,span,strong,dt,dd') ? 'texto' : 'bloco';
function seleciona(el) {
  if (sel) sel.classList.remove('lp-sel'); sel = el && el.__ek ? el : null;
  const t = $('#lp-tools'); if (!t) return; t.hidden = !sel; if (!sel) return;
  sel.classList.add('lp-sel');
  const irmaos = [...sel.parentElement.children].filter(c => c.__ek && !c.matches(NAO));
  const i = irmaos.indexOf(sel), oculto = (layout.ocultos || []).includes(sel.__ek), f = (layout.tam || {})[sel.__ek] || 1;
  $('#lp-what').textContent = 'Selecionado: ' + nomeDe(sel) + (f !== 1 ? ' · ' + Math.round(f * 100) + '%' : '');
  $('#lp-up').disabled = i <= 0; $('#lp-down').disabled = i < 0 || i >= irmaos.length - 1;
  $('#lp-parent').disabled = !sel.parentElement || !sel.parentElement.__ek || sel.parentElement.matches('section,main,body');
  $('#lp-hide').textContent = oculto ? 'Mostrar' : 'Ocultar';
}
function move(d) {
  if (!sel) return; const p = sel.parentElement; const irmaos = [...p.children].filter(c => c.__ek); const i = irmaos.indexOf(sel), j = i + d;
  if (j < 0 || j >= irmaos.length) return;
  if (d < 0) p.insertBefore(sel, irmaos[j]); else p.insertBefore(sel, irmaos[j].nextSibling);
  guardaOrdem(p); salvaLayout(); seleciona(sel); sel.scrollIntoView({ block: 'nearest' });
}
function tamanho(d) {
  if (!sel) return; layout.tam = layout.tam || {}; let f = (layout.tam[sel.__ek] || 1) + d; f = Math.round(Math.min(1.6, Math.max(0.4, f)) * 10) / 10;
  if (f === 1) delete layout.tam[sel.__ek]; else layout.tam[sel.__ek] = f;
  aplicaLayout(); salvaLayout(); seleciona(sel);
}
function oculta() {
  if (!sel) return; layout.ocultos = layout.ocultos || []; const k = sel.__ek; const i = layout.ocultos.indexOf(k);
  if (i < 0) layout.ocultos.push(k); else layout.ocultos.splice(i, 1);
  aplicaLayout(); salvaLayout(); seleciona(sel);
}
window.addEventListener('click', e => {
  if (!editando || e.target.closest('#lp-bar,.lp-dlg')) return;
  const zona = e.target.closest(ZONAS);
  const alvo = zona || e.target.closest(SELETOR);
  if (alvo && alvo.__ek && !alvo.closest('[data-view="admin"]')) seleciona(alvo);
  if (zona) { e.preventDefault(); e.stopPropagation(); return; }
  const img = e.target.closest('img[data-lpk]');
  if (img && e.detail >= 2) { e.preventDefault(); e.stopPropagation(); trocaFoto(img); return; }
  const el = e.target.closest('[data-lpk][contenteditable]');
  if (img || el || e.target.closest('a,button,summary')) { e.preventDefault(); e.stopPropagation(); }
}, true);
document.addEventListener('focusout', e => { const el = e.target.closest && e.target.closest('[data-lpk][contenteditable]'); if (el) salvaCampo(el); });
document.addEventListener('keydown', e => { if (editando && e.key === 'Enter' && e.target.closest && e.target.closest('[data-lpk][contenteditable]') && !e.shiftKey) { e.preventDefault(); e.target.blur(); } });
document.addEventListener('selectionchange', () => {
  if (!editando) return; const s = getSelection(); const n = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
  const a = n && n.closest('[data-lpk][contenteditable] a, a[data-lpk][contenteditable]'); const box = $('#lp-link');
  if (a) { box.hidden = false; box.__a = a; $('#lp-href').value = a.getAttribute('href') || ''; } else if (!(document.activeElement && document.activeElement.id === 'lp-href')) box.hidden = true;
});

/* barra de edição */
const VIEWS = [['inicio', 'Início'], ['laboratorio', 'O laboratório'], ['pesquisa', 'Pesquisa'], ['extensao', 'Extensão'], ['mapa', 'Mapa'], ['educacao', 'Educação em saúde'], ['equipe', 'Equipe'], ['contato', 'Contato']];
const bar = h('div', { id: 'lp-bar', hidden: '' },
  h('strong', { text: 'Editando a página' }),
  h('span', { class: 'lp-hint', text: 'Clique para selecionar e escrever. Dois cliques numa foto para trocar. Salva sozinho.' }),
  h('label', { class: 'lp-go' }, 'Ir para ', (() => { const s = h('select', { onchange: e => { location.hash = '#' + e.target.value; } }); VIEWS.forEach(([v, n]) => s.append(h('option', { value: v, text: n }))); return s; })()),
  h('span', { id: 'lp-link', hidden: '' }, h('label', {}, 'Endereço do link ', h('input', { id: 'lp-href', type: 'url', placeholder: 'https://… ou mailto:…', onchange: e => { const a = $('#lp-link').__a; const v = e.target.value.trim(); if (a && /^(https:\/\/|mailto:|#)/.test(v)) { a.setAttribute('href', v); const c = a.closest('[data-lpk]'); salvaCampo(c); } else status('Use um endereço que comece com https://, mailto: ou #'); } }))),
  h('span', { id: 'lp-bstatus', 'aria-live': 'polite' }),
  h('button', { class: 'btn solid', onclick: () => liga(false), text: 'Concluir' }),
  h('div', { id: 'lp-tools', hidden: '' }, h('span', { id: 'lp-what', class: 'lp-what' }),
    h('button', { id: 'lp-up', onclick: () => move(-1), text: '↑ Subir' }), h('button', { id: 'lp-down', onclick: () => move(1), text: '↓ Descer' }),
    h('button', { onclick: () => tamanho(-0.1), text: 'A− Menor' }), h('button', { onclick: () => tamanho(0.1), text: 'A+ Maior' }),
    h('button', { id: 'lp-parent', onclick: () => sel && seleciona(sel.parentElement), text: 'Selecionar o bloco de fora' }),
    h('button', { id: 'lp-hide', class: 'lp-hide', onclick: oculta, text: 'Ocultar' })));
document.body.append(bar);

/* ---------- 5. editores de listas ---------- */
const VIAS = [['oral', 'Via oral'], ['cutanea', 'Via cutânea']];
const SCHEMA = {
  parasitos: { titulo: 'Fichas de parasitos', nome: 'd', campos: [['d', 'Doença'], ['np', 'Nome popular'], ['s', 'Nome científico'], ['g', 'Grupo', 'sel', [['Protozoário', 'Protozoário'], ['Helminto', 'Helminto']]], ['cls', 'Classificação'], ['v', 'Vias de transmissão', 'multi', VIAS], ['o', 'Biologia', 'area'], ['fi', 'Forma infectante', 'area'], ['t', 'Mecanismo de transmissão', 'area'], ['c', 'Manifestações clínicas', 'area'], ['dx', 'Diagnóstico laboratorial', 'area'], ['p', 'Profilaxia', 'area']], novo: () => ({ d: 'Nova ficha', np: '', s: '', g: 'Helminto', cls: '', v: ['oral'], o: '', fi: '', t: '', c: '', dx: '', p: '' }) },
  quiz: { titulo: 'Quiz', nome: 'q', campos: [['q', 'Pergunta', 'area'], ['a', 'Alternativas (uma por linha)', 'lines'], ['r', 'Alternativa certa', 'idx'], ['e', 'Explicação', 'area']], novo: () => ({ q: 'Nova pergunta', a: ['', '', ''], r: 0, e: '' }) },
  equipe: { titulo: 'Equipe', nome: 'nome', campos: [['nome', 'Nome'], ['funcao', 'Função ou curso'], ['grupo', 'Grupo', 'sel', [['coord', 'Coordenação'], ['est', 'Estudantes']]], ['foto', 'Foto (opcional; sem foto aparecem as iniciais)', 'img']], novo: () => ({ nome: 'Novo integrante', funcao: '', grupo: 'est', foto: '' }) },
  plataformas: { titulo: 'Plataformas (celulares)', nome: 'n', fixo: true, campos: [['n', 'Nome'], ['u', 'Endereço do site'], ['d', 'Descrição', 'area'], ['l', 'Destaques (um por linha, no formato Título: texto)', 'pairs'], ['s', 'Nomes das telas (um por linha)', 'lines'], ['telas', 'Telas do celular (capturas na vertical)', 'imgs']] }
};
const MAPA = {
  projetos: { titulo: 'Projetos', nome: 'n', fixo: true, campos: [['n', 'Nome curto'], ['nome', 'Nome completo', 'area'], ['publico', 'Público']] },
  acoes: { titulo: 'Ações no mapa', nome: 'titulo', campos: [['titulo', 'Título'], ['projeto', 'Projeto', 'proj'], ['bairro', 'Bairro', 'bairro'], ['publico', 'Público'], ['texto', 'Descrição', 'area'], ['foto', 'Foto', 'img']], novo: () => ({ id: 'a' + Date.now().toString(36), titulo: 'Nova ação', projeto: 'ensinar', bairro: 'Lagoa Nova', publico: '', texto: '', foto: '' }) },
  roteiro: { titulo: 'Percurso guiado', nome: 't', campos: [['t', 'Título da parada'], ['acao', 'Ação mostrada', 'acao'], ['texto', 'Texto', 'area']], novo: () => ({ t: 'Nova parada', acao: '', texto: '' }) }
};

function campo(item, [k, rot, tipo, opts], ctx) {
  const id = 'f' + Math.random().toString(36).slice(2);
  const wrap = h('div', { class: 'lp-f' }, h('label', { for: id, text: rot }));
  const set = v => { item[k] = v; ctx.sujo(); };
  if (tipo === 'area') { const t = h('textarea', { id, rows: 3 }); t.value = item[k] || ''; t.oninput = () => set(t.value); wrap.append(t); }
  else if (tipo === 'sel' || tipo === 'proj' || tipo === 'bairro' || tipo === 'acao' || tipo === 'idx') {
    const s = h('select', { id });
    const o = tipo === 'sel' ? opts : tipo === 'proj' ? ctx.mapa.projetos.map(p => [p.id, p.n]) : tipo === 'bairro' ? [['', 'Macaíba (usa a posição do mapa)'], ...bairros.map(b => [b, b])] : tipo === 'acao' ? ctx.mapa.acoes.map(a => [a.id, a.titulo]) : (item.a || []).map((a, i) => [String(i), (i + 1) + 'ª: ' + (a || '(vazia)')]);
    o.forEach(([v, n]) => s.append(h('option', { value: v, text: n })));
    s.value = tipo === 'idx' ? String(item[k] || 0) : (item[k] || '');
    s.onchange = () => { if (tipo === 'idx') set(+s.value); else if (tipo === 'bairro') { if (s.value) { item.bairro = s.value; delete item.lonlat; } else { delete item.bairro; item.lonlat = item.lonlat || [-35.355, -5.86]; } ctx.sujo(); } else set(s.value); };
    wrap.append(s);
  }
  else if (tipo === 'multi') { opts.forEach(([v, n]) => { const c = h('input', { type: 'checkbox' }); c.checked = (item[k] || []).includes(v); c.onchange = () => set(opts.map(o => o[0]).filter(x => x === v ? c.checked : (item[k] || []).includes(x))); wrap.append(h('label', { class: 'lp-chk' }, c, n)); }); }
  else if (tipo === 'lines') { const t = h('textarea', { id, rows: 3 }); t.value = (item[k] || []).join('\n'); t.oninput = () => set(t.value.split('\n')); wrap.append(t); }
  else if (tipo === 'pairs') { const t = h('textarea', { id, rows: 4 }); t.value = (item[k] || []).map(p => p.join(': ')).join('\n'); t.oninput = () => set(t.value.split('\n').filter(x => x.trim()).map(x => { const i = x.indexOf(':'); return i < 0 ? [x.trim(), ''] : [x.slice(0, i).trim(), x.slice(i + 1).trim()]; })); wrap.append(t); }
  else if (tipo === 'img' || tipo === 'imgs') {
    const lista = () => tipo === 'img' ? (item[k] ? [item[k]] : []) : (item[k] || []);
    const box = h('div', { class: 'lp-imgs' });
    const desenha = () => { box.textContent = ''; lista().forEach((src, i) => { box.append(h('figure', {}, okSrc(src) ? h('img', { src, alt: '' }) : '', h('button', { type: 'button', class: 'btn', text: 'Trocar', onclick: () => sobe(i) }), tipo === 'imgs' ? h('button', { type: 'button', class: 'btn', text: 'Tirar', onclick: () => { const l = lista().slice(); l.splice(i, 1); set(l); desenha(); } }) : '')); }); if (tipo === 'imgs' || !lista().length) box.append(h('button', { type: 'button', class: 'btn', text: 'Adicionar foto', onclick: () => sobe(lista().length) })); };
    const sobe = async i => { if (!assets) return; const f = await escolheArquivo(); if (!f) return; status('Enviando…'); try { const up = await assets.upload(f); if (tipo === 'img') set(up.url); else { const l = lista().slice(); l[i] = up.url; set(l); } desenha(); status('Foto pronta. Salve a lista.'); } catch (e) { status('Não foi possível enviar.'); } };
    desenha(); wrap.append(box);
  }
  else { const t = h('input', { id, type: 'text' }); t.value = item[k] || ''; t.oninput = () => set(t.value); wrap.append(t); }
  return wrap;
}
function editorLista(sch, itens, ctx) {
  const box = h('div', { class: 'lp-list' });
  const desenha = () => {
    box.textContent = '';
    itens.forEach((it, i) => {
      const d = h('details', { class: 'lp-item' }, h('summary', { text: it[sch.nome] || '(sem título)' }));
      sch.campos.forEach(c => d.append(campo(it, c, { ...ctx, sujo: () => { d.querySelector('summary').textContent = it[sch.nome] || '(sem título)'; ctx.sujo(); } })));
      if (!sch.fixo) d.append(h('div', { class: 'lp-row' },
        h('button', { type: 'button', class: 'btn', text: 'Subir', onclick: () => { if (i) { [itens[i - 1], itens[i]] = [itens[i], itens[i - 1]]; ctx.sujo(); desenha(); } } }),
        h('button', { type: 'button', class: 'btn', text: 'Descer', onclick: () => { if (i < itens.length - 1) { [itens[i + 1], itens[i]] = [itens[i], itens[i + 1]]; ctx.sujo(); desenha(); } } }),
        h('button', { type: 'button', class: 'btn lp-del', text: 'Apagar', onclick: () => { itens.splice(i, 1); ctx.sujo(); desenha(); } })));
      box.append(d);
    });
    if (!sch.fixo) box.append(h('button', { type: 'button', class: 'btn', text: '+ Adicionar', onclick: () => { itens.push(sch.novo()); ctx.sujo(); desenha(); box.querySelectorAll('details')[itens.length - 1].open = true; } }));
  };
  desenha(); return box;
}

/* ---------- 6. a página do painel ---------- */
let aba = 'visao', rascunho = null, sujo = false, conectando = true;
const sec = $('[data-view="admin"] .wrap');
function trocaAba(a) { if (sujo && !confirmaSair()) return; aba = a; rascunho = null; sujo = false; renderAdmin(true); }
function confirmaSair() { status(''); return true; }
async function renderAdmin(forca) {
  if (!sec) return;
  if (!forca && (sujo || sec.contains(document.activeElement) && document.activeElement.matches('input,textarea,select'))) return;
  sec.textContent = '';
  sec.append(h('div', { class: 'sh' }, h('h2', { text: 'Área administrativa' }), h('p', { text: 'Edite os textos, as fotos e os dados do site do LaPaHV.' })));
  if (conectando) { sec.append(h('p', { class: 'lp-note', text: 'Conferindo sua conta…' })); return; }
  if (!admin) { sec.append(h('div', { class: 'lp-card' }, h('h3', { text: 'Entrar' }), h('p', { text: 'Só os e-mails autorizados pela equipe do LaPaHV podem administrar o site. Ao entrar, você recebe um código no seu e-mail.' }), h('a', { class: 'btn solid', href: '/admin/', text: 'Entrar com meu e-mail' }))); return; }
  const tabs = [['visao', 'Visão geral'], ['parasitos', 'Fichas'], ['quiz', 'Quiz'], ['equipe', 'Equipe'], ['plataformas', 'Plataformas'], ['mapa', 'Mapa'], ['backup', 'Cópia de segurança']];
  sec.append(h('div', { class: 'lp-who' }, h('span', { text: 'Conectada como ' }), h('strong', { text: email || 'administradora' }), h('a', { class: 'lp-pill', href: '/cdn-cgi/access/logout', text: 'Sair' })));
  sec.append(h('div', { class: 'lp-tabs', role: 'tablist' }, tabs.map(([v, n]) => h('button', { class: 'pill-btn', 'aria-pressed': String(aba === v), onclick: () => trocaAba(v), text: n }))));
  const corpo = h('div', { class: 'lp-body' }); sec.append(corpo);

  if (aba === 'visao') {
    corpo.append(h('div', { class: 'lp-card lp-hero' }, h('div', {}, h('h3', { text: 'Textos e fotos da página' }), h('p', { text: 'Ligue o modo de edição e clique em qualquer título, parágrafo, botão, legenda, item do menu ou do rodapé para reescrever. Clique numa foto para trocar. Tudo salva sozinho.' })), h('button', { class: 'btn solid', text: 'Editar a página', onclick: () => liga(true) })));
    const ks = Object.keys(textos).filter(k => porChave[k]).sort((a, b) => (textos[b].em || '').localeCompare(textos[a].em || ''));
    const orf = Object.keys(textos).filter(k => !porChave[k]);
    const lista = h('ul', { class: 'lp-changes' });
    ks.forEach(k => { const d = textos[k], el = porChave[k]; lista.append(h('li', {}, h('span', { class: 'lp-where', text: (VIEWS.find(v => v[0] === d.onde) || [0, d.onde])[1] || '' }), h('span', { class: 'lp-txt', text: d.src ? 'Foto trocada' : norm(new DOMParser().parseFromString(d.html || '', 'text/html').body.textContent).slice(0, 90) }), h('button', { class: 'btn', text: 'Ver', onclick: () => { location.hash = '#' + (d.onde && VIEWS.some(v => v[0] === d.onde) ? d.onde : 'inicio'); setTimeout(() => el.scrollIntoView({ block: 'center' }), 60); } }), h('button', { class: 'btn', text: 'Voltar ao original', onclick: () => db.doc('textos/' + k).delete().catch(() => status('Não foi possível desfazer.')) }))); });
    corpo.append(h('div', { class: 'lp-card' }, h('h3', { text: 'Alterações na página' }), ks.length ? lista : h('p', { text: 'Nenhum texto ou foto foi alterado ainda.' }), orf.length ? h('p', { class: 'lp-note', text: 'Algumas alterações antigas não encontram mais o texto original na página (o texto de base mudou). Elas ficam guardadas na cópia de segurança.' }) : ''));
    const ocl = (layout.ocultos || []).filter(k => porEk[k]), tml = Object.keys(layout.tam || {}).filter(k => porEk[k]);
    if (ocl.length || tml.length || Object.keys(layout.ordem || {}).length) {
      const ul = h('ul', { class: 'lp-changes' });
      ocl.forEach(k => ul.append(h('li', {}, h('span', { class: 'lp-where', text: 'Oculto' }), h('span', { class: 'lp-txt', text: nomeDe(porEk[k]) + ': ' + norm(porEk[k].textContent || '').slice(0, 70) }), h('span'), h('button', { class: 'btn', text: 'Mostrar de novo', onclick: () => { layout.ocultos = layout.ocultos.filter(x => x !== k); aplicaLayout(); salvaLayout(); renderAdmin(true); } }))));
      tml.forEach(k => ul.append(h('li', {}, h('span', { class: 'lp-where', text: Math.round(layout.tam[k] * 100) + '%' }), h('span', { class: 'lp-txt', text: nomeDe(porEk[k]) + ': ' + norm(porEk[k].textContent || '').slice(0, 70) }), h('span'), h('button', { class: 'btn', text: 'Tamanho original', onclick: () => { delete layout.tam[k]; aplicaLayout(); salvaLayout(); renderAdmin(true); } }))));
      corpo.append(h('div', { class: 'lp-card' }, h('h3', { text: 'Organização da página' }), h('p', { text: 'Elementos ocultos e com tamanho alterado. A ordem dos blocos fica guardada e pode ser desfeita toda de uma vez.' }), ul,
        h('div', { class: 'lp-row' }, h('button', { class: 'btn', text: 'Desfazer toda a organização', onclick: () => db.doc('dados/layout').delete().then(() => location.reload()) }))));
    }
    corpo.append(h('div', { class: 'lp-card' }, h('h3', { text: 'Quem pode editar' }), h('p', { text: 'Entra no painel quem está na lista de e-mails da aplicação do Cloudflare Access que protege /admin/. Para dar ou tirar acesso, edite essa lista no painel do Cloudflare (Zero Trust › Access › Applications).' })));
    corpo.append(h('p', { class: 'lp-note', text: 'As mudanças aparecem para os visitantes em até um minuto.' }));
    return;
  }
  if (aba === 'backup') {
    const tudo = () => JSON.stringify({ textos, dados }, null, 1);
    const ta = h('textarea', { rows: 8, placeholder: 'Cole aqui uma cópia de segurança para restaurar' });
    corpo.append(h('div', { class: 'lp-card' }, h('h3', { text: 'Copiar tudo' }), h('p', { text: 'Copia todas as alterações (textos, fotos, fichas, quiz, plataformas e mapa) num texto que você pode guardar num documento.' }), h('button', { class: 'btn solid', text: 'Copiar cópia de segurança', onclick: () => navigator.clipboard.writeText(tudo()).then(() => status('Copiado'), () => { ta.value = tudo(); status('Selecione o texto e copie'); }) })));
    corpo.append(h('div', { class: 'lp-card' }, h('h3', { text: 'Restaurar' }), ta, h('div', { class: 'lp-row' }, h('button', { class: 'btn', text: 'Restaurar esta cópia', onclick: async () => { try { const j = JSON.parse(ta.value); for (const k in (j.textos || {})) await db.doc('textos/' + k).set(j.textos[k]); for (const k in (j.dados || {})) if (j.dados[k]) await db.doc('dados/' + k).set(j.dados[k]); status('Cópia restaurada'); } catch (e) { status('O texto colado não é uma cópia de segurança válida.'); } } }))));
    corpo.append(h('p', { id: 'lp-status', class: 'lp-note', 'aria-live': 'polite' }));
    return;
  }
  /* listas */
  if (!rascunho) {
    if (aba === 'mapa') { const m = dados.mapa ? JSON.parse(JSON.stringify(dados.mapa)) : await mapaOriginal().then(x => JSON.parse(JSON.stringify(x))); if (!bairros.length) bairros = await fetch('mapa-geo.json').then(r => r.json()).then(g => g.bairros.map(b => b.n).sort((a, b) => a.localeCompare(b, 'pt'))).catch(() => []); rascunho = m; }
    else rascunho = { itens: JSON.parse(JSON.stringify(dados[aba] ? dados[aba].itens : PADRAO[aba] || [])) };
  }
  const salva = h('button', { class: 'btn solid', text: 'Salvar alterações', disabled: '' });
  const ctx = { mapa: rascunho, sujo: () => { sujo = true; salva.disabled = false; st.textContent = 'Alterações não salvas'; } };
  const st = h('span', { class: 'lp-note', id: 'lp-status', 'aria-live': 'polite' });
  salva.onclick = async () => { salva.disabled = true; st.textContent = 'Salvando…'; try { await db.doc('dados/' + aba).set(rascunho); sujo = false; st.textContent = 'Salvo'; } catch (e) { st.textContent = 'Não foi possível salvar.'; salva.disabled = false; } };
  const desfaz = h('button', { class: 'btn', text: 'Voltar ao original', onclick: async () => { await db.doc('dados/' + aba).delete().catch(() => {}); rascunho = null; sujo = false; renderAdmin(true); } });
  corpo.append(h('div', { class: 'lp-save' }, salva, desfaz, st));
  if (aba === 'mapa') { ['projetos', 'acoes', 'roteiro'].forEach(k => corpo.append(h('div', { class: 'lp-card' }, h('h3', { text: MAPA[k].titulo }), editorLista(MAPA[k], rascunho[k], ctx)))); corpo.append(h('p', { class: 'lp-note', text: 'O mapa mostra as mudanças na próxima vez que a página for aberta.' })); }
  else corpo.append(h('div', { class: 'lp-card' }, h('h3', { text: SCHEMA[aba].titulo }), editorLista(SCHEMA[aba], rascunho.itens, ctx)));
}

/* ---------- início ---------- */
renderAdmin();
conecta().finally(() => { conectando = false; renderAdmin(); }).then(() => { try { if (sessionStorage.getItem('lp-edit') && admin) liga(true); } catch (e) {} });
}
