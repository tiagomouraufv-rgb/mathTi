/* MathTi 0.10 — prévia calculada: mostra regiões prontas (exemplo, trecho da Estante, resposta do copiloto)
   com o mesmo cálculo e o mesmo desenho da folha, sem mexer na folha aberta. */
'use strict';
(function () {
  const FC = window.FC, X = (FC.uiExt = FC.uiExt || {}), U = () => FC._ui;
  let w = null, job = 0, fila = Promise.resolve();
  const opts = () => ({ materials: U().state.materials || [], tabCache: {}, packs: X.activePacks() });
  function trabalhador() {
    if (w) return w;
    try { const s = document.getElementById('fc-worker-src'); w = new Worker(URL.createObjectURL(new Blob([s.textContent], { type: 'text/javascript' }))); } catch (e) { w = null; }
    return w;
  }
  // calcula fora da folha; passa do limite de tempo: para e avisa (um laço sem fim não pode travar o app)
  function calculaJa(regs, ms) {
    return new Promise((res, rej) => {
      const t = trabalhador();
      if (!t) return rej(new Error('Não consegui abrir o cálculo da prévia.'));
      const n = ++job, relogio = setTimeout(() => { t.terminate(); w = null; rej(new Error('O cálculo passou de ' + Math.round(ms / 1000) + ' s e foi interrompido.')); }, ms);
      t.onerror = (e) => { if (e.preventDefault) e.preventDefault(); clearTimeout(relogio); w = null; rej(new Error('O cálculo da prévia falhou.')); };
      t.onmessage = (ev) => { const m = ev.data || {}; if (m.job !== n) return; if (m.type === 'done') { clearTimeout(relogio); res(m); } else if (m.type === 'fail') { clearTimeout(relogio); rej(new Error(m.err)); } };
      t.postMessage({ cmd: 'calc', job: n, regions: regs, opts: opts() });
    });
  }
  X.calcula = (regs, ms) => { const p = fila.then(() => calculaJa(regs, ms || 20000)); fila = p.catch(() => {}); return p; };
  let uid = 0;
  X.prontas = (regs) => (regs || []).filter((r) => r && U().DEFAULTS[r.type]).map((r) => Object.assign(U().DEFAULTS[r.type](), JSON.parse(JSON.stringify(r)), { id: 'pv' + (++uid) }));
  // erros de um resultado, em frases
  X.errosDe = (m) => { const o = []; for (const r of m.results) { if (r.err) o.push(r.err); for (const L of FC.flatLines(r.lines || [])) if (L.kind === 'error') o.push((L.raw ? L.raw.trim() + ': ' : '') + L.err); } return o; };
  X.previa = async function (alvo, regs) {
    const { regionEl, renderOutput } = U(), rs = X.prontas(regs);
    alvo.classList.add('previa'); alvo.inert = true; alvo.innerHTML = '';
    for (const r of rs) { const el = regionEl(r); el.querySelectorAll('.rhead, .editor, .actions, .form').forEach((x) => x.remove()); el.classList.add('calculando'); alvo.append(el); }
    let m;
    try { m = await X.calcula(rs); } catch (e) { alvo.innerHTML = ''; const p = U().h('p', { class: 'errmsg' }, e.message); alvo.append(p); return { erros: [e.message], regs: rs }; }
    const por = new Map(m.results.map((x) => [x.id, x]));
    for (const r of rs) {
      const x = por.get(r.id) || {}, el = document.getElementById(r.id); if (!el) continue;
      Object.assign(r, { _lines: x.lines || null, _data: x.data || null, _rows: x.rows || null, _err: x.err || null, _defs: x.defs || null, _sweep: x.sweep || null, _fit: x.fit || null, _warn: x.warn || null, _slider: x.slider || null });
      el.classList.remove('calculando'); renderOutput(r);
    }
    return { erros: X.errosDe(m), regs: rs };
  };
})();
