/* MathTi 0.10 — Estante: trechos que a pessoa guarda numa folha e chama em qualquer outra.
   Guarda a parte selecionada de uma equação ou a região inteira (gráfico, tabela, texto). Fica no aparelho (fcalc.estante). */
'use strict';
(function () {
  const FC = window.FC, X = FC.uiExt, U = () => FC._ui, KV = 'fcalc.estante';
  const le = () => { try { return JSON.parse(localStorage.getItem(KV) || '[]'); } catch (e) { return []; } };
  const grava = (l) => { try { localStorage.setItem(KV, JSON.stringify(l)); X.nuvemMudou(); return true; } catch (e) { U().toast('Não coube no aparelho.'); return false; } };
  X.estante = { ler: le, gravar: grava };
  const ICO = '<path d="M7 3h10v18l-5-4-5 4z"/>', LIVROS = '<path d="M5 4h4v16H5zM9 4h4v16H9z"/><path d="M14.5 5l3.8-1 4 15.2-3.8 1z"/>';
  const limpa = (r) => { const o = {}; for (const k in r) if (!k.startsWith('_') && k !== 'id' && k !== 'postits') o[k] = r[k]; return JSON.parse(JSON.stringify(o)); };
  // o que o trecho usa e não define: calcula sozinho, dá um valor ao que faltar e tenta de novo
  async function faltam(reg) {
    const f = [], regs = [reg];
    for (let k = 0; k < 8; k++) {
      let m; try { m = await X.calcula(X.prontas(regs), 6000); } catch (e) { break; }
      const g = /[“"]([^”"]+)[”"] não est[áa] definid/.exec(X.errosDe(m).join('\n')); if (!g || f.includes(g[1])) break;
      f.push(g[1]); const fn = /^A função/.test(X.errosDe(m).find((e) => e.includes(g[1])) || '') || new RegExp(g[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\(').test(reg.src || '');
      regs.unshift({ type: 'math', w: 'full', src: g[1] + (fn ? '(x) := x' : ' := 1') });
    }
    return f.sort();
  }
  const nomesDaFolha = () => new Set(U().state.regions.flatMap((r) => [r.name, ...[...String(r.src || '').matchAll(/([\p{L}_][\p{L}\p{N}_]*)\s*(?:\([^)]*\)|\[[^\]]*\])?\s*:=/gu)].map((m) => m[1])]).filter(Boolean));

  function guardar(reg) {
    const { h, toast, TYPE_LABEL } = U(), d = X.dialog('Guardar na Estante', 640);
    const chute = (/^\s*\/\/\s*(.+)/.exec(reg.src || '') || /^\s*([\p{L}_][\p{L}\p{N}_]*(?:\([^)]*\))?)\s*:=/u.exec(reg.src || '') || [])[1] || reg.title || TYPE_LABEL[reg.type];
    const nome = h('input', { type: 'text', value: chute.slice(0, 60), id: 'esNome' }), desc = h('input', { type: 'text', id: 'esDesc', placeholder: 'Ex.: converte comprimento de onda em energia' });
    const pv = h('div'), usa = h('p', { class: 'note' }); let falta = [];
    d.body.append(h('label', { class: 'cx' }, 'Nome', nome), h('label', { class: 'cx' }, 'Para que serve (opcional)', desc), h('div', { class: 'cx' }, 'O que vai ser guardado'), pv, usa);
    if (reg.src != null) pv.append(h('pre', { class: 'cod' }, reg.src)); else X.previa(pv, [reg]);
    faltam(reg).then((f) => { falta = f; if (f.length) usa.textContent = 'Este trecho usa ' + f.join(', ') + ', que ele não define. A Estante vai lembrar você disso ao inserir.'; });
    d.foot.append(X.dialogBtn('Cancelar', d.close), X.dialogBtn('Guardar', () => {
      const l = le(); l.unshift({ id: 'e' + Date.now().toString(36), nome: nome.value.trim() || chute, desc: desc.value.trim(), reg, falta, de: U().state.name, t: Date.now(), usos: 0 });
      if (grava(l)) { d.close(); toast('Guardado na Estante.'); pinta(); }
    }, 'primary'));
    setTimeout(() => nome.select(), 30);
  }
  X.guardarTrecho = function (r, ta) {
    const s = ta ? ta.value.slice(ta.selectionStart, ta.selectionEnd).trim() : '';
    if (!s && (r.type === 'math' || r.type === 'text') && !String(r.src || '').trim()) return U().toast('A região está vazia.');
    guardar(s ? { type: r.type, w: r.w, src: s } : limpa(r));
  };

  // nomes que o trecho usa como constantes do app (c, h, k_B…) e que a folha trocou por outra coisa
  function trocados(it, nomes) {
    const s = String(it.reg.src || '').replace(/\/\/.*$/gm, ''), dele = new Set(it.falta || []);
    for (const m of s.matchAll(/([\p{L}_][\p{L}\p{N}_]*)\s*(?:\(([^)]*)\)|\[[^\]]*\])?\s*:=/gu)) { dele.add(m[1]); (m[2] || '').split(',').forEach((x) => dele.add(x.trim())); }
    return [...new Set(s.match(/[\p{L}_][\p{L}\p{N}_]*/gu) || [])].filter((n) => nomes.has(n) && !dele.has(n));
  }

  function inserir(it) {
    const { state, insertAt, insertRegions, toast } = U();
    X.fechaInicio(); fechaPainel();
    const nomes = nomesDaFolha(), ta = state.editing && it.reg.type === 'math' ? document.querySelector('#' + CSS.escape(state.editing) + ' textarea.src') : null;
    const alvo = ta && state.regions.find((r) => r.id === state.editing);
    if (alvo && alvo.type === 'math') { const p = ta.selectionStart, antes = p && ta.value[p - 1] !== '\n' ? '\n' : ''; insertAt(ta, antes + it.reg.src, ''); }
    else insertRegions([it.reg]);
    const l = le(), e = l.find((x) => x.id === it.id); if (e) { e.usos = (e.usos || 0) + 1; grava(l); }
    const f = (it.falta || []).filter((x) => !nomes.has(x));
    const tr = trocados(it, nomes);
    toast(tr.length ? 'Inserido. Confira: esta folha já define ' + tr.join(', ') + ', que o trecho também usa.' : f.length ? 'Inserido. Falta definir antes: ' + f.join(', ') + '.' : 'Inserido na folha.');
  }
  function editar(it, depois) {
    const { h } = U(), d = X.dialog('Editar trecho', 640), nome = h('input', { type: 'text', value: it.nome }), desc = h('input', { type: 'text', value: it.desc || '' });
    const src = it.reg.src != null ? h('textarea', { class: 'src', rows: 6, spellcheck: 'false' }) : null; if (src) src.value = it.reg.src;
    d.body.append(h('label', { class: 'cx' }, 'Nome', nome), h('label', { class: 'cx' }, 'Para que serve', desc)); if (src) d.body.append(h('label', { class: 'cx' }, 'Código', src));
    d.foot.append(X.dialogBtn('Cancelar', d.close), X.dialogBtn('Salvar', async () => {
      const reg = Object.assign({}, it.reg, src ? { src: src.value } : {}), falta = src ? await faltam(reg) : it.falta;
      const l = le(), e = l.find((x) => x.id === it.id); if (e) Object.assign(e, { nome: nome.value.trim() || it.nome, desc: desc.value.trim(), reg, falta }); grava(l); d.close(); depois();
    }, 'primary'));
  }
  function apagar(it, depois) {
    const l = le(), k = l.findIndex((x) => x.id === it.id); if (k < 0) return; const [e] = l.splice(k, 1); grava(l); depois();
    X.avisoDesfazer('“' + e.nome + '” saiu da Estante.', () => { const m = le(); m.splice(k, 0, e); grava(m); depois(); });
  }
  X.avisoDesfazer = function (msg, fn) {
    const t = document.getElementById('toast'), b = U().h('button', { class: 'linkbtn', onclick: () => { fn(); t.classList.remove('show'); } }, 'Desfazer');
    U().toast(''); t.append(msg + ' ', b);
  };
  // a lista, igual no painel ao lado da folha e na página inicial
  X.listaEstante = function (alvo) {
    const { h, TYPE_LABEL, copyText } = U(), busca = h('input', { type: 'search', class: 'in-busca', placeholder: 'Procurar na Estante', 'aria-label': 'Procurar na Estante' }), lista = h('div', { class: 'es-lista' });
    const mostra = () => {
      const q = X.semAcento(busca.value.trim()), l = le().filter((i) => !q || X.semAcento([i.nome, i.desc, i.reg.src].join(' ')).includes(q)); lista.innerHTML = '';
      if (!l.length) lista.append(h('div', { class: 'in-vazio' }, h('p', null, q ? 'Nada com essas palavras.' : 'A Estante está vazia. Numa equação, selecione um trecho e toque em “Guardar trecho”. Para guardar uma região inteira, toque no marcador do cabeçalho dela.')));
      for (const i of l) {
        const pv = i.reg.src != null ? h('pre', { class: 'cod' }, i.reg.src) : h('p', { class: 'note' }, TYPE_LABEL[i.reg.type]);
        const ver = X.dialogBtn('Ver resultado', async () => { const c = h('div'); pv.replaceWith(c); ver.disabled = true; await X.previa(c, [i.reg]); });
        lista.append(h('article', { class: 'es-item' }, h('h3', null, i.nome), i.desc ? h('p', null, i.desc) : null, pv,
          (i.falta || []).length ? h('p', { class: 'note' }, 'Precisa de: ' + i.falta.join(', ')) : null,
          h('div', { class: 'es-bts' }, X.dialogBtn('Inserir na folha', () => inserir(i), 'primary'), (i.falta || []).length ? null : ver, i.reg.src != null ? X.dialogBtn('Copiar', () => copyText(i.reg.src, 'Código')) : null, X.dialogBtn('Editar', () => editar(i, mostra)), X.dialogBtn('Apagar', () => apagar(i, mostra)))));
      }
    };
    busca.addEventListener('input', mostra); alvo.append(busca, lista); mostra(); return mostra;
  };
  let painel = null, pinta = () => {};
  function fechaPainel() { if (!painel) return false; painel.remove(); painel = null; pinta = () => {}; return true; }
  X.fechaEstante = fechaPainel;
  X.abreEstante = function () {
    if (fechaPainel()) return; const { h, icon } = U(), c = h('div', { class: 'es-corpo' });
    painel = h('aside', { class: 'es-painel', 'aria-label': 'Estante' }, h('div', { class: 'hhead' }, 'Estante', h('button', { class: 'ib', 'aria-label': 'Fechar', onclick: fechaPainel }, icon('<path d="M6 6l12 12M18 6L6 18"/>'))), c);
    document.body.append(painel); pinta = X.listaEstante(c);
  };

  /* ---------- botões na folha: guardar em cada região, e os três fixos no canto ---------- */
  X.folhaPronta = function () {
    const { h, icon, state } = U();
    for (const r of state.regions) {
      const sec = document.getElementById(r.id); if (!sec) continue;
      const tools = sec.querySelector('.rtools');
      if (tools) tools.insertBefore(h('button', { class: 'ib', 'aria-label': 'Guardar a região na Estante', title: 'Guardar a região na Estante', onclick: () => X.guardarTrecho(r) }, icon(ICO, 17)), tools.querySelector('.wsel'));
      const ta = sec.querySelector('textarea.src'), bar = r.type === 'math' && sec.querySelector('.edbar');
      if (bar) {
        const b = h('button', { class: 'btn small es-guarda', title: 'Guarda o trecho selecionado (ou a região toda) na Estante' }, icon(ICO, 15), h('span', null, 'Guardar tudo'));
        b.addEventListener('pointerdown', (e) => e.preventDefault()); // não perde a seleção
        b.addEventListener('click', (e) => { e.stopPropagation(); X.guardarTrecho(r, ta); });
        const troca = () => { const s = ta.selectionEnd > ta.selectionStart; b.classList.toggle('primary', s); b.lastChild.textContent = s ? 'Guardar trecho' : 'Guardar tudo'; };
        for (const ev of ['select', 'keyup', 'pointerup', 'input', 'focus']) ta.addEventListener(ev, () => setTimeout(troca, 0));
        ta._troca = troca;
        bar.insertBefore(b, bar.lastChild);
      }
    }
    X.postits();
  };
  X.estanteInit = function () {
    document.addEventListener('selectionchange', () => { const a = document.activeElement; if (a && a._troca) a._troca(); });
    const { h, icon } = U(), bt = (cls, rot, svg, fn) => { const b = h('button', { class: cls, title: rot, 'aria-label': rot, onclick: fn }, icon(svg, 22)); b.addEventListener('pointerdown', (e) => e.preventDefault()); return b; };
    document.body.append(h('div', { class: 'canto', role: 'toolbar', 'aria-label': 'Post-it, Estante e copiloto' },
      bt('pi-novo', 'Colar um post-it', '<path d="M4 4h16v10l-6 6H4z"/><path d="M14 20v-6h6M8 9h8M8 13h3"/>', X.novoPostit),
      bt('hb-edit', 'Estante', LIVROS, X.abreEstante),
      bt('hb-edit', 'Copiloto', '<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/><path d="M19 16v5M16.5 18.5h5"/>', () => X.abreAjuda(''))));
  };
  X.ICO_ESTANTE = LIVROS;
})();
