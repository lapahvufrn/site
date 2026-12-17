/* Mapa LaPaHV: os bairros de Natal e Macaíba sob o microscópio.
   Fora da lente: o mapa e as ações dos projetos de extensão. Dentro da lente: os bairros, com nome.
   Sem números por enquanto: os resultados da pesquisa entram por bairro quando forem publicados. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let G, D, P = {}, svg, vb, full, lens = { x: 0, y: 0 }, projetos = new Set(), revelar = false, sel = null, tour = -1;

  const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const proj = ([lon, lat]) => [(lon - G.proj.minx) * G.proj.k * G.proj.sc, (G.proj.maxy - lat) * G.proj.sc];
  const onde = a => a.bairro ? a.bairro + ', Natal' : 'Macaíba';

  function posAcao(a) {
    if (a.lonlat) return proj(a.lonlat);
    const b = G.bairros.find(b => b.n === a.bairro);
    if (!b) return [G.natal.c[0], G.natal.c[1]];
    const same = D.acoes.filter(x => x.bairro === a.bairro);
    const j = same.indexOf(a);
    return [b.c[0] + j * 7, b.c[1] - j * 5];
  }

  function shapePath(t, x, y, r) {
    if (t === 'square') return `M${x - r * .85},${y - r * .85}h${r * 1.7}v${r * 1.7}h${-r * 1.7}z`;
    if (t === 'diamond') return `M${x},${y - r * 1.15}L${x + r * 1.15},${y}L${x},${y + r * 1.15}L${x - r * 1.15},${y}z`;
    return `M${x - r},${y}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`;
  }
  const sym = id => `<svg viewBox="-12 -12 24 24" width="16" height="16" aria-hidden="true"><path d="${shapePath(P[id].forma, 0, 0, 8)}"/></svg>`;

  /* ---------- desenho ---------- */
  function build() {
    svg = $('#mp');
    full = { x: 0, y: 0, w: G.W, h: G.H };
    const w0 = svg.clientWidth < 600 ? 400 : 580; vb = { x: 785 - w0 / 2, y: 280 - w0 / 2 * G.H / G.W, w: w0, h: w0 * G.H / G.W };
    svg.innerHTML = '';
    const defs = el('defs', {}, svg);
    const cp = el('clipPath', { id: 'lensClip' }, defs); el('circle', { id: 'lcClip' }, cp);

    el('rect', { x: -500, y: -500, width: G.W + 1000, height: G.H + 1000, class: 'm-land' }, svg);
    el('path', { d: G.sea, class: 'm-sea' }, svg);
    const ctx = el('g', { class: 'm-ctx' }, svg);
    G.ctx.forEach(c => { el('path', { d: c.d }, ctx); });

    const base = el('g', { class: 'm-base' }, svg);
    el('path', { d: G.macaiba.d, 'data-b': 'Macaíba' }, base);
    el('path', { d: G.natal.d, class: 'm-natal' }, base);
    G.bairros.forEach(b => el('path', { d: b.d, 'data-b': b.n }, base));

    /* dentro da lente: bairros destacados, com nome */
    const lensG = el('g', { id: 'choro', class: 'm-choro', 'clip-path': 'url(#lensClip)' }, svg);
    el('path', { d: G.macaiba.d, 'data-b': 'Macaíba' }, lensG);
    G.bairros.forEach(b => el('path', { d: b.d, 'data-b': b.n }, lensG));
    const bn = el('g', { class: 'm-bnames' }, lensG);
    G.bairros.forEach(b => { const t = el('text', { x: b.c[0], y: b.c[1], class: 'm-bname' }, bn); t.textContent = b.n; });
    const tmz = el('text', { x: G.macaiba.c[0], y: G.macaiba.c[1], class: 'm-bname' }, bn); tmz.textContent = 'Macaíba';

    const names = el('g', { class: 'm-names', id: 'names' }, svg);
    G.ctx.forEach(c => { const t = el('text', { x: c.c[0], y: c.c[1], class: 'm-ctxname' }, names); t.textContent = c.n; });
    const tm = el('text', { x: G.macaiba.c[0], y: G.macaiba.c[1] + 40, class: 'm-munname' }, names); tm.textContent = 'MACAÍBA';
    const tn = el('text', { x: G.regioes.Norte.c[0] + 40, y: G.regioes.Norte.c[1] - 52, class: 'm-munname' }, names); tn.textContent = 'NATAL';

    el('g', { id: 'pins' }, svg);

    const lg = el('g', { id: 'lens', class: 'm-lens', tabindex: 0, role: 'slider', 'aria-label': 'Lente do microscópio: arraste ou use as setas para mover' }, svg);
    el('circle', { class: 'ring' }, lg);
    for (let i = 0; i < 4; i++) el('line', { class: 'tick', 'data-i': i }, lg);
    paint(); drawPins(); setVB(vb, true);
    lens.x = G.regioes.Oeste.c[0]; lens.y = G.regioes.Oeste.c[1]; placeLens();
  }

  /* bairros com ações visíveis ficam num verde mais forte dentro da lente */
  function paint() {
    const com = new Set(visiveis().map(a => a.bairro || 'Macaíba'));
    document.querySelectorAll('#choro path').forEach(p => {
      const b = p.dataset.b;
      p.classList.toggle('tem', com.has(b));
      p.classList.toggle('sel', sel === 'b:' + b);
    });
  }

  function visiveis() { return D.acoes.filter(a => projetos.has(a.projeto)); }

  function drawPins() {
    const g = $('#pins'); g.innerHTML = '';
    const r = 7 * upx();
    visiveis().forEach(a => {
      const [x, y] = posAcao(a);
      const pg = el('g', { class: 'm-pin p-' + a.projeto + (sel === a.id ? ' on' : ''), tabindex: 0, role: 'button', 'aria-label': `${a.titulo}, ${P[a.projeto].n}, ${onde(a)}`, 'data-id': a.id }, g);
      el('path', { d: shapePath(P[a.projeto].forma, x, y, r) }, pg);
    });
    paint();
  }

  /* ---------- lente e viewBox ---------- */
  function upx() { const r = svg.getBoundingClientRect(); return r.width ? Math.max(vb.w / r.width, vb.h / r.height) : vb.w / 800; }
  function lensR() { const pw = svg.clientWidth || 600; return Math.min(vb.w * .28, (pw < 560 ? 78 : 110) * vb.w / pw); }
  function placeLens() {
    const r = revelar ? 1e5 : lensR();
    const c = $('#lcClip'); c.setAttribute('cx', lens.x); c.setAttribute('cy', lens.y); c.setAttribute('r', r);
    const lg = $('#lens'); lg.style.display = revelar ? 'none' : '';
    const ring = lg.querySelector('.ring'); ring.setAttribute('cx', lens.x); ring.setAttribute('cy', lens.y); ring.setAttribute('r', r);
    ring.setAttribute('stroke-width', 4 * upx());
    lg.querySelectorAll('.tick').forEach(t => {
      const i = +t.dataset.i, a = i * Math.PI / 2, r1 = r + 3 * upx(), r2 = r + 12 * upx();
      t.setAttribute('x1', lens.x + Math.cos(a) * r1); t.setAttribute('y1', lens.y + Math.sin(a) * r1);
      t.setAttribute('x2', lens.x + Math.cos(a) * r2); t.setAttribute('y2', lens.y + Math.sin(a) * r2);
      t.setAttribute('stroke-width', 2.5 * upx());
    });
  }

  function setVB(v, now) {
    const from = { ...vb }, to = clampVB(v), t0 = performance.now(), dur = now || reduce ? 0 : 450;
    const step = t => {
      const k = dur ? Math.min(1, (t - t0) / dur) : 1, e = 1 - Math.pow(1 - k, 3);
      vb = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e };
      svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
      svg.style.setProperty('--u', upx());
      placeLens();
      if (k < 1) requestAnimationFrame(step); else drawPins();
    };
    requestAnimationFrame(step);
  }
  function clampVB(v) {
    const ratio = G.H / G.W, w = Math.max(160, Math.min(full.w, v.w)), h = w * ratio;
    return { w, h, x: Math.max(-40, Math.min(full.w - w + 40, v.x)), y: Math.max(-40, Math.min(full.h - h + 40, v.y)) };
  }
  function focusOn(x, y, w) { setVB({ x: x - w / 2, y: y - w * G.H / G.W / 2, w }); }
  function toSVG(e) { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }

  /* ---------- painel ---------- */
  const item = a => `<li><button data-go="${a.id}"><span class="m-sym p-${a.projeto}">${sym(a.projeto)}</span><span><strong>${esc(a.titulo)}</strong><small>${esc(onde(a))}</small></span></button></li>`;

  function panelIntro() {
    const v = visiveis();
    const grupos = D.projetos.filter(p => projetos.has(p.id)).map(p => {
      const lista = v.filter(a => a.projeto === p.id);
      return lista.length ? `<p class="m-kicker m-gk"><span class="m-sym p-${p.id}">${sym(p.id)}</span>${esc(p.nome)}</p><ul class="m-list">${lista.map(item).join('')}</ul>` : '';
    }).join('');
    $('#m-panel').innerHTML = `<p class="m-kicker">Como usar</p><h3>Arraste a lente</h3><p>Dentro do círculo aparecem os bairros com o nome; os de verde mais forte receberam ações. Toque num bairro ou num marcador para ver os detalhes.</p>${grupos || '<p>Escolha ao menos um projeto acima.</p>'}`;
  }

  function panelBairro(b) {
    const lista = visiveis().filter(a => (a.bairro || 'Macaíba') === b);
    const nome = b === 'Macaíba' ? 'Macaíba' : `${b}, Natal`;
    $('#m-panel').innerHTML = `<p class="m-kicker">Bairro</p><h3>${esc(nome)}</h3>
      ${lista.length ? `<p class="m-kicker" style="margin-top:6px">Ações de extensão aqui</p><ul class="m-list">${lista.map(item).join('')}</ul>` : '<p>Ainda não há ações de extensão marcadas neste bairro.</p>'}
      <div class="m-soon"><strong>Pesquisa</strong><p>Os resultados da pesquisa por bairro entram aqui quando forem publicados.</p></div>${voltar()}`;
  }

  function panelAcao(a) {
    const p = P[a.projeto];
    $('#m-panel').innerHTML = `<p class="m-kicker m-gk"><span class="m-sym p-${a.projeto}">${sym(a.projeto)}</span>${esc(p.n)}</p><h3>${esc(a.titulo)}</h3>
      ${a.foto ? `<img src="${esc(a.foto)}" alt="" class="m-photo">` : ''}
      <p>${esc(a.texto)}</p>
      <dl class="m-dl"><dt>Projeto</dt><dd>${esc(p.nome)}</dd><dt>Onde</dt><dd>${esc(onde(a))}</dd><dt>Público</dt><dd>${esc(a.publico)}</dd></dl>${voltar()}`;
  }
  const voltar = () => `<button class="btn m-back" data-back>Ver todas as ações</button>`;

  function selectAcao(id, zoom) {
    const a = D.acoes.find(x => x.id === id); if (!a) return;
    sel = id; panelAcao(a); drawPins();
    if (zoom) { const [x, y] = posAcao(a); focusOn(x, y, a.lonlat ? 420 : 300); }
  }

  /* ---------- controles ---------- */
  function controls() {
    document.querySelectorAll('#m-tipos button').forEach(b => {
      const id = b.dataset.t; projetos.add(id);
      b.innerHTML = `<span class="m-sym p-${id}">${sym(id)}</span>` + esc(b.textContent);
      b.title = P[id].nome;
      b.addEventListener('click', () => {
        projetos.has(id) ? projetos.delete(id) : projetos.add(id);
        b.setAttribute('aria-pressed', projetos.has(id)); drawPins(); if (!sel) panelIntro();
      });
    });
    $('#m-rev').addEventListener('change', e => { revelar = e.target.checked; placeLens(); });
    $('#m-natal').addEventListener('click', () => focusOn(785, 280, 580));
    $('#m-tudo').addEventListener('click', () => setVB(full));
    $('#m-mais').addEventListener('click', () => focusOn(vb.x + vb.w / 2, vb.y + vb.h / 2, vb.w / 1.6));
    $('#m-menos').addEventListener('click', () => focusOn(vb.x + vb.w / 2, vb.y + vb.h / 2, vb.w * 1.6));
    $('#m-tour').addEventListener('click', () => { tour = 0; showTour(); });
    $('#m-panel').addEventListener('click', e => {
      const g = e.target.closest('[data-go]'); if (g) selectAcao(g.dataset.go, true);
      if (e.target.closest('[data-back]')) { sel = null; drawPins(); panelIntro(); }
    });
    $('#m-tourbox').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t === 'prox') tour++; else if (b.dataset.t === 'ant') tour--; else tour = -1;
      if (tour >= D.roteiro.length) tour = -1;
      showTour();
    });

    /* arrastar: lente ou mapa */
    let drag = null;
    svg.addEventListener('pointerdown', e => {
      const p = toSVG(e), onLens = !revelar && Math.hypot(p.x - lens.x, p.y - lens.y) < lensR() * 1.05;
      drag = { lens: onLens, sx: e.clientX, sy: e.clientY, vb0: { ...vb }, moved: false };
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', e => {
      if (!drag) return;
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 4) drag.moved = true;
      if (!drag.moved) return;
      if (drag.lens) { const p = toSVG(e); lens.x = p.x; lens.y = p.y; placeLens(); }
      else {
        const s = drag.vb0.w / svg.clientWidth;
        vb = clampVB({ x: drag.vb0.x - (e.clientX - drag.sx) * s, y: drag.vb0.y - (e.clientY - drag.sy) * s, w: drag.vb0.w });
        svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`); svg.style.setProperty('--u', upx()); placeLens();
      }
    });
    svg.addEventListener('pointerup', e => {
      const d = drag; drag = null; if (!d || d.moved) return;
      const pin = e.target.closest('.m-pin');
      if (pin) { selectAcao(pin.dataset.id); return; }
      const ar = e.target.closest('[data-b]');
      if (ar) { const b = ar.dataset.b; sel = 'b:' + b; drawPins(); panelBairro(b); if (!revelar) { const p = toSVG(e); lens.x = p.x; lens.y = p.y; placeLens(); } }
    });
    svg.addEventListener('keydown', e => {
      const pin = e.target.closest && e.target.closest('.m-pin');
      if (pin && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectAcao(pin.dataset.id); return; }
      if (e.target.id === 'lens') {
        const st = vb.w / 30, m = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
        if (m) { e.preventDefault(); lens.x += m[0]; lens.y += m[1]; placeLens(); }
      }
    });
    new ResizeObserver(() => { svg.style.setProperty('--u', upx()); drawPins(); placeLens(); }).observe(svg);
  }

  function showTour() {
    const box = $('#m-tourbox');
    if (tour < 0) { box.hidden = true; return; }
    const s = D.roteiro[tour]; box.hidden = false;
    box.innerHTML = `<p class="m-kicker">Percurso</p><h3>${esc(s.t)}</h3><p>${esc(s.texto)}</p>
      <div class="m-tbtn">${tour > 0 ? '<button class="btn" data-t="ant">Anterior</button>' : ''}<button class="btn solid" data-t="prox">${tour < D.roteiro.length - 1 ? 'Próxima parada' : 'Terminar'}</button><button class="btn" data-t="sair">Sair</button></div>`;
    if (s.acao) { selectAcao(s.acao, true); const [x, y] = posAcao(D.acoes.find(a => a.id === s.acao)); lens.x = x + 40; lens.y = y - 30; }
    placeLens();
  }

  /* ---------- início ---------- */
  let ready = false;
  window.initMapa = function () {
    if (ready) { placeLens(); return; }
    ready = true;
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', carrega); return; }
    carrega();
  };
  function carrega() {
    Promise.all([fetch('mapa-geo.json').then(r => r.json()), (window.__lpMapa ? window.__lpMapa() : fetch('mapa-dados.json').then(r => r.json()))]).then(([g, d]) => {
      G = g; D = d; D.projetos.forEach(p => P[p.id] = p);
      build(); controls(); drawPins(); panelIntro();
      $('#m-legend').innerHTML = D.projetos.map(p => `<span><span class="m-sym p-${p.id}">${sym(p.id)}</span>${esc(p.n)}</span>`).join('')
        + `<span><i style="background:#82ae86"></i>Bairro com ações</span><span><i style="background:#e6efe3"></i>Bairro sem ações</span>`;
    }).catch(() => { $('#m-panel').innerHTML = '<p>Não foi possível carregar o mapa agora. Recarregue a página.</p>'; });
  }
})();
