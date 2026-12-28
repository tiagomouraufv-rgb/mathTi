/* MathTi 0.10 — post-its. Cada um mora dentro da região que está embaixo dele (r.postits), então acompanha a região quando ela
   muda de lugar, é copiada ou desfeita, e vai junto no arquivo e na nuvem. pos: x = fração da largura da região, y = px a partir do topo dela.
   Mouse em cima, ou um toque: fica transparente. Clique, ou toque e segure: edita. Arrastar: muda de lugar. */
'use strict';
(function () {
  const FC = window.FC, X = FC.uiExt, U = () => FC._ui;
  const CORES = { amarelo: '#ffe98a', azul: '#bfe0ff', verde: '#c9efb8', rosa: '#ffc9d6' };
  const SEGURA = 380;
  let abre = null, arr = null;
  const folha = () => document.getElementById('sheet');
  const acha = (id) => { for (const r of U().state.regions) { const p = (r.postits || []).find((q) => q.id === id); if (p) return { r, p }; } return null; };

  function elemento(r, p) {
    const { h, icon, IC } = U();
    const txt = h('div', { class: 'pi-txt' });
    if (p.t) txt.innerHTML = X.textHTML(p.t); else txt.append(h('span', { class: 'pi-vazio' }, 'Escreva aqui'));
    const el = h('div', { class: 'pi', 'data-pi': p.id, tabindex: '0', role: 'note', 'aria-label': 'Post-it: ' + (p.t || 'vazio') + '. Enter edita.', style: '--pi:' + (CORES[p.cor] || CORES.amarelo) }, txt);
    liga(el);
    el.addEventListener('keydown', (e) => { if (e.target === el && e.key === 'Enter') { e.preventDefault(); edita(p.id); } });
    if (abre === p.id) {
      const ta = h('textarea', { class: 'pi-ta', 'aria-label': 'Texto do post-it', placeholder: 'Escreva. Aceita $\\lambda$ e **negrito**.' }); ta.value = p.t || '';
      const cresce = () => { ta.style.height = 'auto'; ta.style.height = Math.max(64, ta.scrollHeight) + 'px'; };
      ta.addEventListener('input', () => { p.t = ta.value; cresce(); U().markDirty(false); });
      ta.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecha(); } });
      const cores = Object.entries(CORES).map(([k, c]) => h('button', { class: 'pi-cor', 'aria-label': 'Cor ' + k, 'aria-pressed': String((p.cor || 'amarelo') === k), style: 'background:' + c, onclick: () => { p.cor = k; U().markDirty(false); X.postits(); } }));
      el.classList.add('editando');
      el.append(ta, h('div', { class: 'pi-barra' }, h('span', { class: 'pi-cores' }, cores),
        h('button', { class: 'pi-b', 'aria-label': 'Apagar post-it', title: 'Apagar', onclick: () => apaga(p.id) }, icon(IC.trash, 17)),
        h('button', { class: 'pi-b', 'aria-label': 'Concluir', title: 'Concluir', onclick: fecha }, icon(IC.check, 18))));
      txt.remove(); setTimeout(() => { cresce(); ta.focus({ preventScroll: true }); }, 0);
    }
    return el;
  }
  X.postits = function () {
    folha().querySelectorAll('.pi').forEach((e) => e.remove());
    for (const r of U().state.regions) { const sec = document.getElementById(r.id); if (sec) for (const p of r.postits || []) { const el = elemento(r, p); sec.append(el); poe(el, sec, p); } }
  };
  function poe(el, sec, p) { // nunca sai da largura da folha
    const S = folha().getBoundingClientRect(), R = sec.getBoundingClientRect(); if (!R.width) return;
    const l = Math.max(S.left - R.left + 4, Math.min(S.right - R.left - el.offsetWidth - 4, p.x * R.width));
    el.style.left = Math.round(l) + 'px'; el.style.top = Math.round(Math.max(p.y, S.top - R.top + 4)) + 'px';
  }
  const arruma = () => folha().querySelectorAll('.pi').forEach((el) => { const a = acha(el.dataset.pi); if (a && !(arr && arr.el === el)) poe(el, el.parentNode, a.p); });
  function edita(id) { if (abre === id) return; abre = id; X.postits(); }
  function fecha() { if (!abre) return; const a = acha(abre); abre = null; if (a && !String(a.p.t || '').trim()) { a.r.postits.splice(a.r.postits.indexOf(a.p), 1); U().markDirty(false); } X.postits(); }
  function apaga(id) {
    const a = acha(id); if (!a) return; abre = null;
    a.r.postits.splice(a.r.postits.indexOf(a.p), 1); U().markDirty(false); X.postits();
    X.avisoDesfazer('Post-it apagado.', () => { const r = U().state.regions.find((q) => q.id === a.r.id); if (!r || acha(id)) return; (r.postits = r.postits || []).push(a.p); U().markDirty(false); X.postits(); });
  }
  // a região embaixo do ponto; fora de todas, a mais perto
  function regiaoEm(x, y) {
    let m = null;
    for (const r of U().state.regions) { const e = document.getElementById(r.id); if (!e) continue; const c = e.getBoundingClientRect(), d = Math.hypot(Math.max(c.left - x, 0, x - c.right), Math.max(c.top - y, 0, y - c.bottom)); if (!m || d < m.d) m = { d, r, c }; }
    return m;
  }
  X.novoPostit = function () {
    const { state, toast, markDirty } = U(); fecha();
    if (!state.regions.length) return toast('Crie uma região primeiro; o post-it cola na folha.');
    const M = document.querySelector('main').getBoundingClientRect(), k = state.regions.reduce((s, r) => s + (r.postits || []).length, 0) % 5;
    const x = M.left + M.width / 2 - 100 + k * 18, y = M.top + M.height * 0.3 + k * 18, m = regiaoEm(x + 100, y + 30);
    const p = { id: 'p' + Date.now().toString(36) + k, t: '', cor: 'amarelo', x: (x - m.c.left) / m.c.width, y: Math.round(y - m.c.top) };
    (m.r.postits = m.r.postits || []).push(p); abre = p.id; markDirty(false); X.postits();
  };

  /* ---------- transparente, segurar e arrastar ---------- */
  const claro = (el, on) => el.classList.toggle('claro', on && !el.classList.contains('editando'));
  function liga(el) {
    let relogio = null, segura = false;
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !arr) claro(el, true); });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') claro(el, false); });
    el.addEventListener('pointerdown', (e) => {
      if (e.button || e.target.closest('textarea, button')) return;
      e.stopPropagation(); const c = el.getBoundingClientRect();
      arr = { el, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: e.clientX - c.left, dy: e.clientY - c.top, mouse: e.pointerType === 'mouse', andou: false, x: e.clientX, y: e.clientY };
      segura = arr.mouse || el.classList.contains('editando');
      if (arr.mouse) { e.preventDefault(); return; }
      if (!segura) { const estava = el.classList.contains('claro'); document.querySelectorAll('.pi.claro').forEach((o) => claro(o, false)); claro(el, !estava); }
      relogio = setTimeout(() => { if (!arr || arr.el !== el) return; segura = true; claro(el, false); el.classList.add('preso'); try { navigator.vibrate && navigator.vibrate(15); } catch (x) { /* sem vibração */ } }, SEGURA);
    });
    el.addEventListener('touchmove', (e) => { if (segura && !e.target.closest('textarea') && e.cancelable) e.preventDefault(); }, { passive: false });
    el.addEventListener('contextmenu', (e) => { if (!e.target.closest('textarea')) e.preventDefault(); });
    el._fim = () => { clearTimeout(relogio); const s = segura; segura = false; el.classList.remove('preso'); return s; };
    el._segura = () => segura;
  }
  function anda() { const a = arr, R = a.el.parentNode.getBoundingClientRect(); a.el.style.left = a.x - a.dx - R.left + 'px'; a.el.style.top = a.y - a.dy - R.top + 'px'; }
  function rola() { // perto da borda, a folha anda junto
    if (!arr || !arr.andou) return;
    const m = document.querySelector('main'), M = m.getBoundingClientRect(), v = arr.y < M.top + 50 ? arr.y - M.top - 50 : arr.y > M.bottom - 50 ? arr.y - M.bottom + 50 : 0;
    if (v) { m.scrollTop += v / 4; anda(); } requestAnimationFrame(rola);
  }
  X.postitInit = function () {
    addEventListener('pointermove', (e) => {
      const a = arr; if (!a || e.pointerId !== a.id) return; a.x = e.clientX; a.y = e.clientY;
      if (!a.andou) { if (Math.hypot(a.x - a.x0, a.y - a.y0) < 6) return; if (!a.el._segura()) { a.el._fim(); arr = null; return; } a.andou = true; claro(a.el, false); a.el.classList.add('indo'); requestAnimationFrame(rola); }
      anda();
    });
    const fim = (e) => {
      const a = arr; if (!a || e.pointerId !== a.id) return; arr = null; const seg = a.el._fim(); a.el.classList.remove('indo');
      const q = acha(a.el.dataset.pi); if (!q || e.type === 'pointercancel') return a.andou && X.postits();
      if (!a.andou) { if (seg) edita(q.p.id); return; }
      const c = a.el.getBoundingClientRect(), m = regiaoEm(c.left + c.width / 2, c.top + 14);
      q.r.postits.splice(q.r.postits.indexOf(q.p), 1);
      q.p.x = +((c.left - m.c.left) / m.c.width).toFixed(4); q.p.y = Math.round(c.top - m.c.top);
      (m.r.postits = m.r.postits || []).push(q.p); U().markDirty(false); X.postits();
    };
    addEventListener('pointerup', fim); addEventListener('pointercancel', fim);
    document.addEventListener('pointerdown', (e) => { if (e.target.closest('.pi')) return; document.querySelectorAll('.pi.claro').forEach((o) => claro(o, false)); if (abre && !e.target.closest('#hdrUndo, #hdrRedo, .pi-novo')) fecha(); }, true);
    new ResizeObserver(arruma).observe(folha());
  };
  X.fechaPostit = () => { if (!abre) return false; fecha(); return true; };
})();
