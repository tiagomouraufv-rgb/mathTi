/* MathTi 0.10 — página Exemplos: um assunto por página, com o resultado calculado na hora, o passo a passo e como funciona por dentro.
   As outras ferramentas da faixa aparecem com a explicação curta (help_tools.js), também calculadas. */
'use strict';
(function () {
  const FC = window.FC, X = FC.uiExt, U = () => FC._ui;
  X.semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const n = X.semAcento;
  // as ferramentas da faixa, por aba, com a ajuda curta de cada uma
  let guardadas = null;
  X.ferramentas = function () {
    if (guardadas) return guardadas;
    const vistos = new Set(), abas = [];
    for (const aba of U().TOOLS) {
      if (aba.id === 'greg' || !aba.groups) continue;
      const itens = [], grupos = typeof aba.groups === 'function' ? aba.groups() : aba.groups;
      for (const [g, its] of grupos) for (const [lab, ins, post, tip, extra] of its) {
        const hp = FC.toolHelp(lab, ins + (post || ''), tip, extra); if (!hp || vistos.has(lab)) continue;
        vistos.add(lab); itens.push({ id: 'f-' + aba.id + '-' + itens.length, lab, grupo: g, d: hp.d, e: hp.e, x: hp.x, chave: n(lab + ' ' + hp.d) });
      }
      if (itens.length) abas.push({ nome: aba.label, itens });
    }
    const bt = Object.entries(FC.TOOL_HELP).filter(([k]) => k.startsWith('btn:')).map(([k, v], i) => ({ id: 'f-b-' + i, lab: k.slice(4), grupo: 'Botões', d: v[0], e: v[1] === '—' ? '' : v[1], x: v[2], chave: n(k.slice(4) + ' ' + v[0]) }));
    abas.push({ nome: 'Gráficos, dados e arquivo', itens: bt });
    return (guardadas = abas);
  };
  const casa = (q, t) => q.split(/\s+/).every((p) => t.includes(p));

  X.telaExemplos = function (alvo) {
    const { h } = U();
    const busca = h('input', { type: 'search', class: 'in-busca', placeholder: 'Procurar: Fourier, integral, ajuste, polarização…', 'aria-label': 'Procurar nos exemplos' });
    const corpo = h('div');
    alvo.append(h('div', { class: 'in-tit' }, h('h1', null, 'Exemplos')), h('p', { class: 'in-sub' }, 'Cada página trata de uma coisa só: o resultado, o passo a passo, como funciona por dentro e o que pode dar errado. Qualquer exemplo abre como folha para você mexer.'), busca, corpo);
    const pinta = () => {
      const q = n(busca.value.trim()); corpo.innerHTML = '';
      const ex = [...X.respostas.ler(), ...FC.EXEMPLOS].filter((e) => !q || casa(q, n([e.nome, e.cat, e.resumo, ...e.chaves].join(' '))));
      for (const c of [...new Set(ex.map((e) => e.cat))]) corpo.append(h('h2', { class: 'in-h2' }, c), h('div', { class: 'ex-grade' }, ex.filter((e) => e.cat === c).map((e) => h('button', { class: 'ex-item', onclick: () => X.tela('exemplo', e.id) }, h('b', null, e.nome), h('span', { html: X.textHTML(e.resumo) })))));
      const abas = X.ferramentas().map((a) => ({ nome: a.nome, itens: a.itens.filter((i) => !q || casa(q, i.chave)) })).filter((a) => a.itens.length);
      if (abas.length) corpo.append(h('h2', { class: 'in-h2' }, 'Todas as ferramentas'), h('p', { class: 'in-sub' }, 'O que cada botão faz, com um exemplo calculado.'));
      for (const a of abas) corpo.append(h('details', { class: 'fe-aba', open: !!q }, h('summary', null, a.nome, h('small', null, String(a.itens.length))), h('div', { class: 'fe-lista' }, a.itens.map((i) => h('button', { onclick: () => X.tela('ferramenta', i.id), title: i.d }, i.lab)))));
      if (!ex.length && !abas.length) corpo.append(h('div', { class: 'in-vazio' }, h('p', null, 'Nenhum exemplo com essas palavras.'), h('button', { class: 'btn', onclick: () => X.abreAjuda(busca.value) }, 'Perguntar ao copiloto')));
    };
    busca.addEventListener('input', pinta); pinta();
  };
  const volta = () => U().h('button', { class: 'in-volta', onclick: () => X.tela('exemplos') }, '← Exemplos');

  // o texto explicado, usado aqui e no copiloto com o tutor marcado
  X.explica = function (e) {
    const { h } = U(), T = (s) => h('div', { class: 'ex-txt', html: X.textHTML(s) });
    return h('div', { class: 'ex-explica' },
      e.como && e.como.length ? [h('h3', null, 'Como fazer'), h('ol', { class: 'ex-passos' }, e.como.map((p) => h('li', { html: X.textHTML(p) })))] : null,
      e.funciona ? [h('h3', null, 'Como funciona'), T(e.funciona)] : null,
      e.cuidados && e.cuidados.length ? [h('h3', null, 'Cuidados'), h('ul', { class: 'ex-cuid' }, e.cuidados.map((p) => h('li', { html: X.textHTML(p) })))] : null,
      e.tente ? [h('h3', null, 'Tente mudar'), T(e.tente)] : null);
  };
  X.telaExemplo = function (alvo, id) {
    const { h } = U(), todos = [...X.respostas.ler(), ...FC.EXEMPLOS], k = todos.findIndex((x) => x.id === id), e = todos[k]; if (!e) return X.tela('exemplos');
    const pv = h('div'), ant = todos[k - 1], prox = todos[k + 1];
    alvo.append(volta(), h('div', { class: 'in-tit' }, h('h1', null, e.nome), h('button', { class: 'btn primary', onclick: () => { X.folhaDe(e.nome, e.regioes); } }, 'Abrir como folha'), e.minha ? h('button', { class: 'btn', onclick: () => { X.respostas.tirar(e); X.tela('exemplos'); } }, 'Apagar') : null),
      h('div', { class: 'in-sub grande', html: X.textHTML(e.resumo) }), pv, X.explica(e),
      h('nav', { class: 'ex-nav' }, ant ? h('button', { class: 'btn', onclick: () => X.tela('exemplo', ant.id) }, '← ' + ant.nome) : h('span'), prox ? h('button', { class: 'btn', onclick: () => X.tela('exemplo', prox.id) }, prox.nome + ' →') : null));
    X.previa(pv, e.regioes);
  };
  X.telaFerramenta = function (alvo, id) {
    const { h } = U(); let i = null; for (const a of X.ferramentas()) i = i || a.itens.find((x) => x.id === id); if (!i) return X.tela('exemplos');
    const pv = h('div'), fundo = FC.EXEMPLOS.filter((e) => e.regioes.some((r) => (r.src || '').includes(i.lab + '('))).slice(0, 3);
    alvo.append(volta(), h('div', { class: 'in-tit' }, h('h1', null, i.lab), i.x ? h('button', { class: 'btn primary', onclick: () => X.folhaDe(i.lab, [{ type: 'math', w: 'full', src: i.x }]) }, 'Abrir como folha') : null),
      h('p', { class: 'in-sub grande' }, i.d), i.e ? h('div', { class: 'ex-explica' }, h('h3', null, 'O que entra'), h('p', null, i.e)) : null,
      i.x ? h('div', { class: 'fe-par' }, h('pre', { class: 'cod' }, i.x), pv) : null,
      fundo.length ? h('div', { class: 'ex-explica' }, h('h3', null, 'Aparece a fundo em'), h('div', { class: 'fe-lista' }, fundo.map((e) => h('button', { onclick: () => X.tela('exemplo', e.id) }, e.nome)))) : null);
    if (i.x) X.previa(pv, [{ type: 'math', w: 'full', src: i.x }]);
  };
  X.folhaDe = function (nome, regs) {
    X.newTab({ app: 'fcalc', version: 1, name: nome, regions: JSON.parse(JSON.stringify(regs)) });
    X.fechaInicio(); U().toast('Folha criada: ' + nome);
  };
})();
