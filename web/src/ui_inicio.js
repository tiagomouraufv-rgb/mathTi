/* MathTi 0.10 — página inicial: continuar a última folha, exemplos, pastas e todas as folhas do aparelho.
   Pastas em fcalc.pastas; a pasta de cada folha fica na lista de folhas (ui_docs.js). */
'use strict';
(function () {
  const FC = window.FC, X = FC.uiExt, U = () => FC._ui;
  const le = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const grava = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); X.nuvemMudou(); } catch (e) { U().toast('Não coube no aparelho.'); } };
  const pastas = () => le('fcalc.pastas', []);
  const CORES = ['#1f5fae', '#1d6b3a', '#b45309', '#a3324a', '#5b4a9e', '#0f6e7a'];
  const I = {
    casa: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', livro: '<path d="M4 5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2z"/><path d="M4 20a2 2 0 0 0 2 2h14v-4M9 8h7M9 12h5"/>',
    estrela: '<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/><path d="M19 16v5M16.5 18.5h5"/>', eng: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    nuvem: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.6 4.5 4.5 0 0 0 7 18.5z"/>', pasta: '<path d="M3 6h7l2 2.5h9V19H3z"/>', mais: '<path d="M12 5v14M5 12h14"/>', menu: '<circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/>'
  };
  let raiz = null, alvo = null, tela = '', arg = null, filtro = '', mini = null;
  const aberta = () => !!raiz && !raiz.hidden;
  X.noInicio = aberta;
  const quando = (t) => {
    if (!t) return ''; const d = new Date(t), hj = new Date(), dia = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), k = Math.round((dia(hj) - dia(d)) / 864e5), h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return k === 0 ? 'hoje, ' + h : k === 1 ? 'ontem, ' + h : k < 7 ? 'há ' + k + ' dias' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: d.getFullYear() === hj.getFullYear() ? undefined : 'numeric' });
  };
  // uma linha que lembra o que há na folha
  const NOMES = { xy: 'gráfico', heat: 'mapa', surf: 'superfície', table: 'tabela', data: 'dados', sweep: 'varredura', fit: 'ajuste', slider: 'controle', anim: 'animação' };
  function lembra(d) {
    const rs = d.regions || [], m = rs.find((r) => r.type === 'text' && r.src), eq = rs.filter((r) => r.type === 'math').flatMap((r) => String(r.src || '').split('\n')).find((l) => /:=/.test(l) && !/prog\s*$/.test(l));
    const c = {}; for (const r of rs) if (NOMES[r.type]) c[r.type] = (c[r.type] || 0) + 1;
    const p = Object.entries(c).map(([k, v]) => v + ' ' + (v === 1 ? NOMES[k] : k === 'anim' ? 'animações' : k === 'data' ? 'dados' : NOMES[k] + 's')).join(', ');
    return [(eq || (m && m.src.replace(/[#*]/g, '').split('\n')[0]) || '').trim().slice(0, 70), p].filter(Boolean).join('  ·  ');
  }
  const abre = (id) => { X.folhas.abrir(id); X.fechaInicio(); };

  /* ---------- menus e diálogos ---------- */
  function menu(b, itens) {
    document.querySelectorAll('.in-menu').forEach((m) => m.remove()); const { h } = U(), m = h('div', { class: 'in-menu', role: 'menu' }, itens.map(([t, fn, c]) => h('button', { role: 'menuitem', class: c || null, onclick: () => { m.remove(); fn(); } }, t)));
    document.body.append(m); const r = b.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth)) + 'px'; m.style.top = (r.bottom + m.offsetHeight + 8 > innerHeight ? Math.max(8, r.top - m.offsetHeight - 4) : r.bottom + 4) + 'px'; m.firstChild.focus();
    const fora = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('pointerdown', fora, true); } }; document.addEventListener('pointerdown', fora, true);
  }
  function pedeNome(titulo, valor, ok, extra) {
    const { h } = U(), d = X.dialog(titulo, 440), i = h('input', { type: 'text', value: valor || '' }), vai = () => { const v = i.value.trim(); if (!v) return i.focus(); d.close(); ok(v); };
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') vai(); }); d.body.append(h('label', { class: 'cx' }, 'Nome', i), extra || ''); d.foot.append(X.dialogBtn('Cancelar', d.close), X.dialogBtn('Salvar', vai, 'primary')); setTimeout(() => i.select(), 30);
  }
  function novaPasta(depois, p) {
    const { h } = U(); let cor = p ? p.cor : CORES[pastas().length % CORES.length];
    const cs = h('div', { class: 'in-cores', role: 'group', 'aria-label': 'Cor' }, CORES.map((c) => { const b = h('button', { style: 'background:' + c, 'aria-label': 'Cor ' + c, 'aria-pressed': String(c === cor), onclick: () => { cor = c; cs.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); } }); return b; }));
    pedeNome(p ? 'Editar pasta' : 'Nova pasta', p ? p.nome : '', (nome) => { const l = pastas(); if (p) Object.assign(l.find((x) => x.id === p.id), { nome, cor }); else l.push(p = { id: 'k' + Date.now().toString(36), nome, cor }); grava('fcalc.pastas', l); if (depois) depois(p.id); X.tela(tela, arg); }, cs);
  }
  function mover(f) {
    const { h } = U(), d = X.dialog('Mover “' + f.nome + '” para', 440), vai = (id) => { d.close(); X.folhas.mover([f.id], id); X.tela(tela, arg); };
    d.body.append(h('div', { class: 'in-mover' }, pastas().map((p) => h('button', { onclick: () => vai(p.id), 'aria-current': f.pasta === p.id ? 'true' : null }, h('i', { style: 'background:' + p.cor }), p.nome)), h('button', { onclick: () => vai('') }, h('i'), 'Sem pasta')));
    d.foot.append(X.dialogBtn('Nova pasta', () => { d.close(); novaPasta((id) => X.folhas.mover([f.id], id)); }));
  }
  function linha(f, ps) {
    const { h, icon, IC } = U(), p = ps.find((x) => x.id === f.pasta), m = h('button', { class: 'ib', 'aria-label': 'Opções de ' + f.nome, onclick: () => menu(m, [['Abrir', () => abre(f.id)], ['Mudar o nome', () => pedeNome('Mudar o nome', f.nome, (v) => { X.folhas.renomear(f.id, v); X.tela(tela, arg); })], ['Mover para uma pasta', () => mover(f)], ['Duplicar', () => { X.folhas.copiar(f.id); X.tela(tela, arg); }], ['Apagar', async () => { let z; try { z = await X.folhas.apagar(f.id); } catch (e) { return U().toast('Não consegui apagar: ' + e.message); } X.tela(tela, arg); if (z) X.avisoDesfazer('“' + f.nome + '” foi para a lixeira.', async () => { await z(); X.tela(tela, arg); }); }, 'danger']]) }, icon(I.menu));
    return h('div', { class: 'fo-linha' }, h('button', { class: 'fo-abre', onclick: () => abre(f.id) }, icon(IC.file, 20), h('span', { class: 'fo-n' }, h('b', null, f.nome || 'sem_titulo'), h('small', null, lembra(f.doc))), h('span', { class: 'fo-p' }, p ? [h('i', { style: 'background:' + p.cor }), p.nome] : ''), h('time', null, quando(f.m))), m);
  }

  /* ---------- início ---------- */
  // miniatura da folha aberta: uma cópia parada do que está desenhado
  function miniatura() {
    if (!mini || !mini.isConnected) return;
    const s = document.getElementById('sheet'), W = 1060, c = s.cloneNode(true);
    c.removeAttribute('id'); c.querySelectorAll('section[id]').forEach((e) => e.removeAttribute('id')); c.querySelectorAll('.rhead, .editor, .actions, .form, .cp, .pi-barra').forEach((e) => e.remove()); c.classList.add('mini-folha'); c.style.width = W + 'px';
    mini.innerHTML = ''; mini.append(c); const k = mini.clientWidth / W; c.style.transform = 'scale(' + k + ')';
    // os gráficos foram desenhados na largura da tela: ajusta cada um à largura dele na miniatura
    const orig = s.querySelectorAll('.plot'); c.querySelectorAll('.plot').forEach((p, i) => { const v = p.firstElementChild, w = orig[i] && orig[i].offsetWidth; if (v && w) { p.style.height = 'auto'; p.style.minHeight = '0'; v.style.width = w + 'px'; v.style.height = orig[i].offsetHeight + 'px'; v.style.zoom = p.clientWidth / w; } });
  }
  X.calculado = () => { if (aberta() && tela === 'inicio') requestAnimationFrame(miniatura); };
  function vortice(cv) { // capa dos exemplos: a fase e a intensidade de um feixe LG com l = 3
    const n = cv.width, x = cv.getContext('2d'), d = x.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * 5, b = (j / n - 0.5) * 5, r = Math.hypot(a, b), I0 = Math.pow(r * r / 1.5, 3) * Math.exp(3 - 2 * r * r), f = (Math.cos(3 * Math.atan2(b, a) + 1.1 * r * r) + 1) / 2, q = 4 * (j * n + i), v = Math.min(1, I0); d.data[q] = 27 + v * (60 + 168 * f); d.data[q + 1] = 36 + v * (90 + 110 * f); d.data[q + 2] = 48 + v * (185 - 60 * f); d.data[q + 3] = 255; }
    x.putImageData(d, 0, 0);
  }
  function telaInicio(el) {
    const { h, icon } = U(), fs = X.folhas.lista(), ps = pastas(), ult = fs[0];
    const cur = X.currentDocId(), mostra = ult && ult.id === cur;
    mini = h('div', { class: 'co-mini', 'aria-hidden': 'true' });
    const cont = ult ? h('button', { class: 'co', onclick: () => abre(ult.id) }, h('span', { class: 'co-txt' }, h('small', null, 'Continuar'), h('b', null, ult.nome || 'sem_titulo'), h('span', null, 'Você escreveu ' + quando(ult.m)), h('em', null, 'Abrir a folha →')), mini)
      : h('button', { class: 'co', onclick: nova }, h('span', { class: 'co-txt' }, h('small', null, 'Começar'), h('b', null, 'Sua primeira folha'), h('span', null, 'Ela é guardada sozinha neste aparelho.'), h('em', null, 'Nova folha →')));
    avisoCopias(el);
    const cv = h('canvas', { width: 220, height: 220, 'aria-hidden': 'true' });
    el.append(h('div', { class: 'in-topo' }, cont, h('button', { class: 'co exs', onclick: () => X.tela('exemplos') }, cv, h('span', { class: 'co-txt' }, h('b', null, 'Exemplos'), h('span', null, 'Tudo o que o MathTi faz, um assunto por página, com explicação a fundo.'), h('em', null, 'Ver os exemplos →')))));
    vortice(cv);
    if (mostra) requestAnimationFrame(miniatura); else if (ult) X.previa(mini, (ult.doc.regions || []).slice(0, 6)).then(() => { mini.classList.add('pv-mini'); }).catch(() => {});
    const cont2 = (id) => fs.filter((f) => f.pasta === id);
    const todas = h('input', { type: 'search', class: 'in-busca menor', placeholder: 'Procurar folha', 'aria-label': 'Procurar folha', value: filtro });
    el.append(h('div', { class: 'in-tit' }, h('h2', null, 'Pastas'), X.dialogBtn('Nova pasta', () => novaPasta())),
      h('div', { class: 'pa-grade' }, ps.map((p) => { const l = cont2(p.id); return h('button', { class: 'pa', style: '--c:' + p.cor, onclick: () => X.tela('pasta', p.id) }, h('span', { class: 'pa-ic' }, icon(I.pasta, 26)), h('b', null, p.nome), h('small', null, l.length + (l.length === 1 ? ' folha' : ' folhas') + (l[0] ? ' · ' + quando(l[0].m) : ''))); }),
        ps.length ? null : h('button', { class: 'pa vazia', onclick: () => novaPasta() }, h('b', null, 'Criar a primeira pasta'), h('small', null, 'Uma por disciplina, artigo ou montagem'))));
    const lista = h('div', { class: 'fo-lista' }), pinta = () => { filtro = todas.value; const q = X.semAcento(filtro.trim()); lista.innerHTML = ''; const v = fs.filter((f) => !q || X.semAcento([f.nome, ...f.doc.regions.map((r) => r.src || '')].join(' ')).includes(q)); lista.append(...v.map((f) => linha(f, ps))); if (!v.length) lista.append(h('p', { class: 'in-sub' }, q ? 'Nenhuma folha com essas palavras.' : 'Nenhuma folha ainda.')); };
    todas.addEventListener('input', pinta); el.append(h('div', { class: 'in-tit' }, h('h2', null, 'Folhas recentes'), todas), lista, h('button', { class: 'in-volta lixo', onclick: () => X.tela('lixeira') }, 'Lixeira')); pinta();
  }
  // enquanto faltar a nuvem ou a pasta, um aviso discreto no alto
  function avisoCopias(el) {
    const { h } = U(), s = X.sincSituacao(), fl = [];
    if (s.pasta.quem === 'toque') return el.append(h('div', { class: 'in-aviso' }, h('span', null, 'O navegador precisa de um toque para voltar a gravar na pasta “' + s.pasta.nome + '”.'), X.dialogBtn('Liberar a pasta', X.liberaPasta, 'primary')));
    if (le('fcalc.semAviso', false)) return;
    if (!s.nuvem.ligado && s.podeNuvem) fl.push(['Ligar o Dr Cloud', X.openNuvem]);
    if (!s.pasta.ligado && s.podePasta) fl.push(['Escolher a pasta', async () => { const m = await X.ligaPasta(); U().toast(m || 'Pronto: cada folha também fica na pasta.'); if (aberta()) X.tela(tela, arg); }]);
    if (!fl.length) return;
    el.append(h('div', { class: 'in-aviso' }, h('span', null, fl.length > 1 ? 'Suas folhas estão só dentro do MathTi. Guarde uma cópia numa pasta deste aparelho e outra na sua nuvem.' : s.nuvem.ligado ? 'Falta a segunda cópia, numa pasta deste aparelho.' : 'O Dr Cloud está desligado neste aparelho.'),
      fl.map(([t, fn]) => X.dialogBtn(t, fn, 'primary')), h('button', { class: 'linkbtn', onclick: () => { grava('fcalc.semAviso', true); X.tela(tela, arg); } }, 'Agora não')));
  }
  async function telaLixeira(el) {
    const { h } = U(), l = await X.lixeira.lista();
    el.append(h('button', { class: 'in-volta', onclick: () => X.tela('inicio') }, '← Início'), h('div', { class: 'in-tit' }, h('h1', null, 'Lixeira'), l.length ? X.dialogBtn('Esvaziar', async () => { if (window.confirm('Apagar de vez ' + l.length + (l.length === 1 ? ' folha' : ' folhas') + ' deste aparelho? Não dá para desfazer.')) { await X.lixeira.esvazia(); X.tela('lixeira'); } }) : null),
      h('p', { class: 'in-sub' }, 'As folhas apagadas ficam aqui por 30 dias. Voltar uma folha a traz também nos outros aparelhos.'),
      h('div', { class: 'fo-lista' }, l.length ? l.map((f) => h('div', { class: 'fo-linha lx' }, h('span', { class: 'fo-n' }, h('b', null, f.nome || 'sem_titulo'), h('small', null, 'Apagada ' + quando(f.quando))), X.dialogBtn('Voltar', async () => { await X.lixeira.volta(f.id); X.tela('lixeira'); U().toast('“' + f.nome + '” voltou.'); }))) : h('p', { class: 'in-sub' }, 'Vazia.')));
  }
  function telaPasta(el, id) {
    const { h, icon } = U(), ps = pastas(), p = ps.find((x) => x.id === id); if (!p) return X.tela('inicio');
    const fs = X.folhas.lista().filter((f) => f.pasta === id), m = h('button', { class: 'ib', 'aria-label': 'Opções da pasta', onclick: () => menu(m, [['Mudar nome ou cor', () => novaPasta(null, p)], ['Desfazer a pasta', () => { const ids = fs.map((f) => f.id); X.folhas.mover(ids, ''); grava('fcalc.pastas', ps.filter((x) => x.id !== id)); X.tela('inicio'); X.avisoDesfazer('Pasta desfeita. As folhas continuam guardadas.', () => { grava('fcalc.pastas', ps); X.folhas.mover(ids, id); X.tela('inicio'); }); }, 'danger']]) }, icon(I.menu));
    el.append(h('button', { class: 'in-volta', onclick: () => X.tela('inicio') }, '← Início'), h('div', { class: 'in-tit' }, h('h1', null, h('i', { class: 'bola', style: 'background:' + p.cor }), p.nome), h('button', { class: 'btn primary', onclick: () => { X.newTab(null, id); X.fechaInicio(); } }, 'Nova folha aqui'), m),
      h('div', { class: 'fo-lista' }, fs.length ? fs.map((f) => linha(f, [])) : h('p', { class: 'in-sub' }, 'Pasta vazia. Crie uma folha aqui ou use “Mover para uma pasta” no menu de uma folha.')));
  }

  /* ---------- sincronização e configurações ---------- */
  function resumoSinc() {
    const s = X.sincSituacao(), n = s.nuvem, p = s.pasta;
    if ((n.ligado && n.quem === 'erro') || (p.ligado && /erro|toque/.test(p.quem))) return 'precisa de atenção';
    return n.ligado && p.ligado ? 'Dr Cloud e pasta' : n.ligado ? 'só Dr Cloud' : p.ligado ? 'só pasta' : 'desligada';
  }
  X.sincMudou = () => { const s = raiz && raiz.querySelector('.la-sinc small'); if (s) s.textContent = resumoSinc(); };
  function configuracoes() {
    const { h } = U(), d = X.dialog('Configurações', 620), ini = h('select', null, h('option', { value: 'inicio' }, 'Na página inicial'), h('option', { value: 'folha' }, 'Na última folha')); ini.value = le('fcalc.abrirem', 'inicio'); ini.addEventListener('change', () => grava('fcalc.abrirem', ini.value));
    const li = (t, s, c) => h('div', { class: 'si' }, h('span', null, h('b', null, t), h('small', null, s)), c), vai = (fn) => () => { d.close(); fn(); };
    d.body.append(li('Ao abrir o MathTi', 'Onde o app começa.', ini),
      li('Copiloto', 'Usa os exemplos do app e as respostas que você trouxer do Claude.', X.dialogBtn('Abrir', vai(() => X.abreAjuda('')))),
      li('Meu estilo de figura', 'Largura, fonte e proporção dos gráficos.', X.dialogBtn('Editar', vai(U().openMyStyle))),
      li('Pacotes de extensão', 'Instalar, ligar e desligar.', X.dialogBtn('Abrir', vai(X.openPackManager))),
      li('Cópia de segurança', 'Um arquivo com todas as folhas, as pastas, a Estante e as respostas do copiloto.', X.dialogBtn('Salvar', copia)),
      li('Voltar uma cópia', 'Junta o que está no arquivo com o que já existe aqui.', X.dialogBtn('Escolher', volta_)),
      li('Sincronização', 'Dr Cloud e pasta neste aparelho.', X.dialogBtn('Abrir', vai(X.openNuvem))),
      li('Atualização', 'MathTi ' + FC.VERSION, X.dialogBtn('Procurar', vai(X.openNuvem))));
  }
  function copia() {
    X.folhas.guardar(); const o = { app: 'mathti-copia', versao: 1, em: new Date().toISOString(), pastas: pastas(), estante: X.estante.ler(), respostas: X.respostas.ler(), folhas: X.folhas.lista().map((f) => ({ nome: f.nome, m: f.m, pasta: f.pasta, doc: f.doc })) }, d = new Date(), z = (n) => String(n).padStart(2, '0');
    U().saveFile('MathTi_copia_' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '.json', 'application/json', JSON.stringify(o));
  }
  function volta_() {
    const i = U().h('input', { type: 'file', accept: '.json,application/json' }); i.addEventListener('change', async () => {
      try {
        const o = JSON.parse(await i.files[0].text()); if (o.app !== 'mathti-copia' || !Array.isArray(o.folhas)) throw new Error('não é uma cópia do MathTi');
        const ps = pastas(); for (const p of o.pastas || []) if (!ps.some((x) => x.id === p.id)) ps.push(p); grava('fcalc.pastas', ps);
        const es = X.estante.ler(); for (const e of o.estante || []) if (!es.some((x) => x.id === e.id)) es.push(e); X.estante.gravar(es);
        for (const e of [...(o.respostas || [])].reverse()) X.respostas.por(e);
        const tem = new Set(X.folhas.lista().map((f) => JSON.stringify(f.doc.regions))); let n = 0;
        for (const f of o.folhas) if (f.doc && Array.isArray(f.doc.regions) && !tem.has(JSON.stringify(f.doc.regions))) { X.folhas.juntar(f.doc, f.pasta, f.m); n++; }
        U().toast(n + (n === 1 ? ' folha voltou.' : ' folhas voltaram.')); if (aberta()) X.tela('inicio');
      } catch (e) { U().toast('Não consegui ler: ' + e.message); }
    }); i.click();
  }

  /* ---------- moldura ---------- */
  const nova = () => { X.newTab(); X.fechaInicio(); setTimeout(() => { const r = U().state.regions[0]; if (r) U().startEdit(r.id); }, 60); };
  X.tela = function (t, a) {
    tela = t; arg = a == null ? null : a; if (!raiz) return; const estava = aberta(); raiz.hidden = false; document.body.classList.add('no-inicio');
    if (!estava) { X.folhas.guardar(); X.fechaEstante(); }
    alvo.innerHTML = ''; const c = U().h('div', { class: 'in-pag t-' + t }); alvo.append(c); alvo.scrollTop = 0;
    ({ inicio: telaInicio, pasta: telaPasta, lixeira: telaLixeira, exemplos: X.telaExemplos, exemplo: X.telaExemplo, ferramenta: X.telaFerramenta, estante: (el) => { el.append(U().h('div', { class: 'in-tit' }, U().h('h1', null, 'Estante')), U().h('p', { class: 'in-sub' }, 'Os trechos que você guardou. “Inserir na folha” põe na última folha aberta.')); X.listaEstante(el); } }[t] || telaInicio)(c, a);
    const g = { exemplo: 'exemplos', ferramenta: 'exemplos', pasta: 'inicio', lixeira: 'inicio' }[t] || t; raiz.querySelectorAll('[data-t]').forEach((b) => { if (b.dataset.t === g) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    X.sincMudou();
  };
  // chegou coisa de outro aparelho: redesenha, se a pessoa não estiver no meio de algo
  let espera = null;
  X.atualizaInicio = () => {
    clearTimeout(espera); if (!aberta() || !/^(inicio|pasta|estante)$/.test(tela)) return;
    const a = document.activeElement; if (document.querySelector('.in-menu') || (a && a.matches('input, textarea') && a.closest('#inicio'))) { espera = setTimeout(X.atualizaInicio, 3000); return; }
    const y = alvo.scrollTop; X.tela(tela, arg); alvo.scrollTop = y;
  };
  X.abreInicio = () => X.tela('inicio');
  X.fechaInicio = () => { if (!aberta()) return false; raiz.hidden = true; mini = null; alvo.innerHTML = ''; document.body.classList.remove('no-inicio'); return true; };
  // botão voltar do Android e Esc
  X.voltar = () => { if (X.fechaPostit() || X.fechaEstante()) return true; if (!aberta()) return false; if (tela !== 'inicio') { X.tela(tela === 'exemplo' || tela === 'ferramenta' ? 'exemplos' : 'inicio'); return true; } return false; };
  X.inicioInit = function () {
    const { h, icon } = U(), foto = document.querySelector('.brand .avatar'), nav = (t, r, i, fn) => h('button', { class: 'la-b', 'data-t': t, onclick: fn || (() => X.tela(t)) }, icon(i, 20), h('span', null, r));
    alvo = h('main', { class: 'in-main' });
    raiz = h('div', { id: 'inicio', hidden: true }, h('aside', { class: 'la' }, h('div', { class: 'la-marca' }, foto ? h('img', { src: foto.src, alt: '' }) : null, h('b', null, 'MathTi')),
      h('button', { class: 'la-nova', onclick: nova }, icon(I.mais, 20), 'Nova folha'), h('button', { class: 'la-b', onclick: () => X.openDoc() }, icon(U().IC.open, 20), h('span', null, 'Abrir arquivo')),
      h('nav', { 'aria-label': 'Partes do MathTi' }, nav('inicio', 'Início', I.casa), nav('exemplos', 'Exemplos', I.livro), nav('estante', 'Estante', X.ICO_ESTANTE), nav('copiloto', 'Copiloto', I.estrela, () => X.abreAjuda(''))),
      h('div', { class: 'la-pe' }, h('button', { class: 'la-b la-sinc', 'aria-label': 'Sincronização e atualização', onclick: () => X.openNuvem() }, icon(I.nuvem, 20), h('span', null, 'Sincronização', h('small'))), h('button', { class: 'la-b', 'aria-label': 'Configurações', onclick: configuracoes }, icon(I.eng, 20), h('span', null, 'Configurações')))), alvo);
    document.body.append(raiz); const casa = document.getElementById('hdrInicio'); casa.addEventListener('click', X.abreInicio); casa.hidden = !X.docs.principal; // as janelas extras mostram só a folha delas
    addEventListener('resize', () => X.calculado());
    document.addEventListener('keydown', (e) => { // Esc fecha o que está por cima
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const m = document.querySelector('.in-menu'), d = [...document.querySelectorAll('.overlay')].pop(), a = document.getElementById('help');
      if (m) m.remove(); else if (d) { const b = d.querySelector('.close'); if (b) b.click(); } else if (!a.hidden) a.hidden = true; else if (!X.fechaEstante()) return;
      e.preventDefault();
    });
    if (!new URLSearchParams(location.search).get('janela') && le('fcalc.abrirem', 'inicio') === 'inicio') X.abreInicio();
  };
})();
