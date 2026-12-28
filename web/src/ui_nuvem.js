/* MathTi 0.10 — sincronização. O mesmo motor cuida de dois caminhos, cada um com a sua cópia completa:
   o Dr Cloud (nuvem do dono) e uma pasta deste aparelho (ui_pasta.js). Cada folha é um arquivo. Pastas, Estante, respostas do
   copiloto, materiais, pacotes, estilo e a lista de folhas apagadas vão juntos num arquivo "geral", item por item: vale o mais novo.
   Folha mudada em dois aparelhos fica nas duas versões. Folha apagada vai para a lixeira de cada aparelho, por 30 dias. */
(function () {
  'use strict';
  const X = (FC.uiExt = FC.uiExt || {});
  const U = () => FC._ui;
  const KV = 'fcalc.nuvem', KG = 'fcalc.geral', AND = () => window.FcalcAndroid;
  const le = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const grava = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  /* docs: { id: { c: conteúdo na última vez que ficou igual ao caminho, h: marca do arquivo lá } }
     g, gs: marca do arquivo geral e resumo do que mandei; vistas: { id: últimas versões que já passaram por aqui } */
  const caminhoNovo = () => ({ ligado: false, ultimo: 0, docs: {}, g: null, gs: '' });
  const est = () => { const e = Object.assign(caminhoNovo(), { vistas: {} }, le(KV, {})); e.pasta = Object.assign(caminhoNovo(), { nome: '' }, e.pasta); delete e.nomes; return e; };
  const muda = (fn) => { const e = est(); fn(e); grava(KV, e); return e; };
  const situacao = { nuvem: { quem: '', msg: '' }, pasta: { quem: '', msg: '' } }; // quem: '' | 'rodando' | 'erro' | 'toque'

  /* ---------- ponte com o Android ---------- */
  const espera = new Map(); let seq = 0;
  window.fcalcResposta = (id, ok, msg) => { const f = espera.get(id); espera.delete(id); if (f) f({ ok, msg }); };
  const nativo = (fn, ...a) => new Promise((r) => { const id = 'n' + (++seq); espera.set(id, r); AND()[fn](id, ...a); });
  X.nativo = nativo;
  const DC = FC.criarDrCloud({
    app: 'MathTi', android: !!AND(), nativo: AND() && AND().drcloudPega ? (novo) => nativo('drcloudPega', novo) : null,
    ler: (k, d) => le('fcalc.nuvem.' + k, d), gravar: (k, v) => grava('fcalc.nuvem.' + k, v)
  });
  const podeAqui = () => !!AND() || location.protocol.startsWith('http');
  const arq = (id) => 'folha-' + id + '.fcalc';
  const nuvem = {
    async lista() { const folhas = new Map(); let geral = null; for (const [n, r] of await DC.lista()) { const m = /^folha-([a-z0-9]+)\.fcalc$/.exec(n); if (m) folhas.set(m[1], { h: r.h, t: r.t }); else if (n === 'geral.json') geral = r.h; } return { folhas, geral }; },
    ler: async (id) => (await DC.ler(arq(id))).text(),
    async gravar(id, nome, txt) { await DC.gravar(arq(id), new Blob([txt], { type: 'application/json' })); return FC.sha256(txt); },
    apagar: (id) => DC.apagar(arq(id)),
    lerGeral: async () => (await DC.ler('geral.json')).text(),
    async gravarGeral(txt) { await DC.gravar('geral.json', new Blob([txt], { type: 'application/json' })); return FC.sha256(txt); }
  };

  /* o que conta como mudança: nem a aba de ferramentas aberta, nem os números internos das regiões */
  function resumo(s) { let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822519) + 1 | 0; } return s.length.toString(36) + (a >>> 0).toString(36) + (b >>> 0).toString(36); }
  function conteudo(d) {
    // o app completa as regiões com os valores de fábrica ao abrir: isso também não é mudança
    const limpa = (r0) => { const f = U().DEFAULTS[r0.type], r = Object.assign(f ? f() : {}, r0), o = {}; for (const k of Object.keys(r).sort()) if (k !== 'id' && !k.startsWith('_') && !(k === 'postits' && !(r[k] || []).length)) o[k] = r[k]; return o; };
    return resumo(JSON.stringify([d.name || '', d.preset || '', d.myStyle || null, (d.regions || []).map(limpa)]));
  }
  const lidos = new Map(); // id → { txt, d, c }: não refaz a conta do que não mudou
  function daqui(id) { const txt = X.docs.texto(id), v = lidos.get(id); if (v && v.txt === txt) return v; let d = null; try { d = JSON.parse(txt || 'null'); } catch (e) { /* não abre */ } const n = { txt, d: d && Array.isArray(d.regions) ? d : null, c: d && Array.isArray(d.regions) ? conteudo(d) : '' }; lidos.set(id, n); return n; }
  // a folha de exemplo intocada e as vazias não sobem: cada aparelho novo tem a sua
  let doExemplo = null;
  const semNada = (d, c) => !(d.regions || []).some((r) => (r.type !== 'math' && r.type !== 'text') || String(r.src || '').trim() || (r.postits || []).length) || c === (doExemplo = doExemplo || conteudo(FC.EXAMPLE()));

  /* ---------- o arquivo geral: tudo o que não é folha, item por item ---------- */
  // chave → { m: quando mudou, x: o item, ou null se foi apagado }
  const geral = () => le(KG, {});
  const LISTAS = [['pasta:', 'fcalc.pastas', 'id'], ['estante:', 'fcalc.estante', 'id'], ['resposta:', 'fcalc.respostas', 'id'], ['material:', 'fcalc.materials', 'name'], ['pacote:', 'fcalc.packs', 'id']];
  const semUsos = (x) => { const o = Object.assign({}, x); delete o.usos; return o; }; // quantas vezes foi usado é de cada aparelho
  function itensDaqui() {
    const o = {};
    for (const [p, k, c] of LISTAS) for (const x of le(k, null) || []) if (x && x[c]) o[p + x[c]] = semUsos(x);
    const st = le('fcalc.mystyle', null); if (st) o['estilo:meu'] = st;
    for (const e of X.docs.noFichario()) if (e.pasta) o['em:' + e.id] = e.pasta;
    return o;
  }
  // compara com a última vez e anota a hora do que mudou
  function anota() {
    const G = geral(), A = itensDaqui(), agora = Date.now(), tenho = new Set(X.docs.todas()); let mudou = false;
    for (const k in A) if (!G[k] || JSON.stringify(G[k].x) !== JSON.stringify(A[k])) { G[k] = { m: agora, x: A[k] }; mudou = true; }
    for (const k in G) if (G[k].x !== null && !(k in A) && !k.startsWith('apagada:') && !(k.startsWith('em:') && !tenho.has(k.slice(3)))) { G[k] = { m: agora, x: null }; mudou = true; }
    if (mudou && !grava(KG, G)) throw new Error('faltou espaço neste aparelho');
    return G;
  }
  const marca = (chave, x) => { const G = geral(); G[chave] = { m: Date.now(), x }; grava(KG, G); };
  const apagada = (id) => (geral()['apagada:' + id] || {}).x || '';
  // junta o que veio do outro lado; põe em uso aqui o que for mais novo
  function junta(R) {
    const G = anota(), novas = [];
    for (const k in R) { const r = R[k]; if (!r || typeof r.m !== 'number' || !('x' in r) || !/^(pasta|estante|resposta|material|pacote|estilo|em|apagada):./.test(k)) continue; const g = G[k]; if (!g || r.m > g.m || (r.m === g.m && JSON.stringify(r.x) > JSON.stringify(g.x))) { G[k] = { m: r.m, x: r.x }; novas.push(k); } }
    if (!novas.length) return;
    for (const [p, chave, c] of LISTAS) {
      if (!novas.some((k) => k.startsWith(p))) continue;
      const velha = le(chave, null) || [], l = [], ja = new Set();
      for (const x of velha) { const g = G[p + x[c]]; if (g && g.x === null) continue; ja.add(x[c]); l.push(g ? Object.assign({}, g.x, x.usos ? { usos: x.usos } : {}) : x); }
      for (const k in G) if (k.startsWith(p) && G[k].x && !ja.has(k.slice(p.length))) l.push(G[k].x);
      if (!grava(chave, l)) throw new Error('faltou espaço neste aparelho');
    }
    if (novas.includes('estilo:meu') && G['estilo:meu'].x) grava('fcalc.mystyle', G['estilo:meu'].x);
    X.docs.arquivar(Object.fromEntries(novas.filter((k) => k.startsWith('em:')).map((k) => [k.slice(3), G[k].x || ''])));
    if (!grava(KG, G)) throw new Error('faltou espaço neste aparelho');
    if (novas.some((k) => k.startsWith('material:'))) X.loadLibrary();
    if (novas.some((k) => k.startsWith('pacote:'))) { X.loadPacks(); U().buildRibbon(); }
    if (novas.some((k) => /^(material|pacote):/.test(k)) && !U().state.editing) U().recalc();
    return true;
  }

  /* ---------- sincronizar um caminho ---------- */
  // sel(e): a parte do estado que é deste caminho
  async function acerta(M, sel) {
    const docs = () => sel(est()).docs, pula = new Set(); let mexeu = false;
    const viu = (e, id, c) => { e.vistas[id] = [c, ...(e.vistas[id] || []).filter((v) => v !== c)].slice(0, 20); };
    const fica = (id, c, h) => muda((e) => { sel(e).docs[id] = { c, h }; viu(e, id, c); });
    const manda = async (id) => { const v = daqui(id); fica(id, v.c, await M.gravar(id, v.d.name, v.txt)); };
    const traz = async (id) => { let d = null; const txt = await M.ler(id); try { d = JSON.parse(txt); } catch (e) { /* arquivo pela metade */ } return d && Array.isArray(d.regions) ? d : null; };
    const L = await M.lista((id) => (docs()[id] || {}).h);
    let R = null;
    anota();
    if (L.geral && L.geral !== sel(est()).g) { try { R = JSON.parse(await M.lerGeral()).itens || {}; } catch (e) { if (!(e instanceof SyntaxError)) throw e; R = {}; } mexeu = junta(R) || mexeu; muda((e) => { sel(e).g = L.geral; sel(e).gs = ''; }); }

    for (const id of X.docs.ids()) {
      const { d, c } = daqui(id); if (!d) continue;
      const b = docs()[id], r = L.folhas.get(id), mudei = !b || b.c !== c, x = apagada(id);
      if (x) { // apagada em outro aparelho. Se aqui ela mudou depois, ela volta para todos
        if (x === c || !mudei) { if (await X.docs.tirar(id)) mexeu = true; else { pula.add(id); agenda(4000); } continue; }
        marca('apagada:' + id, null);
      }
      if (!r) { if (!semNada(d, c)) await manda(id); continue; }
      if (b && r.h === b.h) { if (mudei) await manda(id); continue; }
      const v = await traz(id); if (!v) { await manda(id); continue; } // o arquivo de lá não abre: vale o daqui
      const cv = conteudo(v);
      if (cv === c) { fica(id, c, r.h); continue; }
      if (mudei && !semNada(d, c) && (est().vistas[id] || []).includes(cv)) { await manda(id); continue; } // o de lá é uma versão antiga desta
      if (!mudei || semNada(d, c)) {
        if (!X.docs.trocar(id, v, r.t)) { agenda(4000); continue; } // ela está sendo editada agora: tenta de novo daqui a pouco
        fica(id, cv, r.h); mexeu = true;
      } else {
        v.name = (v.name || 'folha') + ' (de outro aparelho)';
        const novo = X.docs.juntar(v, (geral()['em:' + id] || {}).x || ''); X.fechaInicio && X.fechaInicio();
        await manda(id); await manda(novo); mexeu = true;
        U().toast('Esta folha mudou nos dois aparelhos. A outra versão abriu numa aba nova.');
      }
    }
    // o que só existe lá: folha nova de outro aparelho, ou apagada aqui
    if (X.docs.principal) for (const [id, r] of L.folhas) {
      if (pula.has(id) || X.docs.todas().includes(id)) continue;
      const x = apagada(id), b = docs()[id];
      if (x && b && b.h === r.h) { await M.apagar(id); continue; }
      const v = await traz(id); if (!v) continue;
      const cv = conteudo(v);
      if (x) { if (x === cv || (est().vistas[id] || []).includes(cv)) { await M.apagar(id); continue; } marca('apagada:' + id, null); } // mudou lá depois de apagada aqui: volta
      if (semNada(v, cv)) continue;
      X.docs.receber(id, v, (geral()['em:' + id] || {}).x || '', r.t); fica(id, cv, r.h); mexeu = true;
    }
    if (X.docs.principal) {
      const G = anota(), s = resumo(JSON.stringify(G));
      if (sel(est()).gs !== s || !L.geral) {
        const igual = R && Object.keys(G).every((k) => R[k] && R[k].m === G[k].m && JSON.stringify(R[k].x) === JSON.stringify(G[k].x));
        const h = igual || !Object.keys(G).length ? L.geral : await M.gravarGeral(JSON.stringify({ app: 'mathti-geral', versao: 1, itens: G }));
        muda((e) => { sel(e).g = h; sel(e).gs = s; });
      }
    }
    muda((e) => { sel(e).ultimo = Date.now(); const abertas = new Set(X.docs.todas()); for (const k of Object.keys(sel(e).docs)) if (!abertas.has(k) && !apagada(k)) delete sel(e).docs[k]; });
    return mexeu;
  }

  let andando = null, depois = null, relogio = null;
  const algum = () => { const e = est(); return e.ligado || e.pasta.ligado; };
  X.nuvemSincroniza = function () {
    if (!algum()) return Promise.resolve(false);
    // já há uma em curso: pode ter lido antes da última mudança, então vai mais uma em seguida
    if (andando) return (depois = depois || andando.then(() => { depois = null; return X.nuvemSincroniza(); }));
    andando = roda().finally(() => { andando = null; mostra(); });
    return andando;
  };
  async function um(qual, M, sel) {
    const s = situacao[qual]; s.quem = 'rodando'; s.msg = 'Conferindo…'; mostra();
    try { const mexeu = await acerta(M, sel); s.quem = ''; s.msg = ''; return mexeu; } catch (e) { s.quem = 'erro'; s.msg = e.message; return false; }
  }
  async function roda() {
    X.folhas.guardar();
    let nuv = false, pas = false;
    if (est().ligado) nuv = await um('nuvem', nuvem, (e) => e);
    if (est().pasta.ligado) {
      const p = await X.pasta.estado().catch(() => 'sumiu');
      if (p === 'pronta') pas = await um('pasta', X.pasta.caminho(), (e) => e.pasta);
      else Object.assign(situacao.pasta, p === 'toque' ? { quem: 'toque', msg: 'O navegador pede um toque para liberar a pasta de novo.' } : { quem: 'erro', msg: 'A pasta não foi encontrada. Escolha de novo.' });
    }
    if (pas && est().ligado) await um('nuvem', nuvem, (e) => e); // o que entrou pela pasta também vai para a nuvem
    if ((nuv || pas) && X.atualizaInicio) X.atualizaInicio();
    return !(est().ligado && situacao.nuvem.quem) && !(est().pasta.ligado && situacao.pasta.quem);
  }
  const agenda = (ms) => { if (!algum()) return; clearTimeout(relogio); relogio = setTimeout(X.nuvemSincroniza, ms); };
  X.nuvemMudou = () => agenda(5000);
  X.nuvemApagou = (id) => { const { c } = daqui(id); marca('apagada:' + id, c || '-'); agenda(500); };
  X.nuvemVoltou = (id) => { marca('apagada:' + id, null); agenda(500); };
  X.sincSituacao = () => { const e = est(); return { nuvem: Object.assign({ ligado: e.ligado, ultimo: e.ultimo }, situacao.nuvem), pasta: Object.assign({ ligado: e.pasta.ligado, ultimo: e.pasta.ultimo, nome: e.pasta.nome }, situacao.pasta), podeNuvem: podeAqui(), podePasta: X.pasta.existe() }; };
  // ligar cada caminho. Devolvem '' se deu certo, ou o motivo
  X.ligaNuvem = async (diz) => { const r = await DC.escolher(diz); if (r.msg) return r.msg; muda((x) => { x.ligado = true; }); await X.nuvemSincroniza(); if (X.atualizaInicio) X.atualizaInicio(); return ''; };
  X.ligaPasta = async () => {
    let n; try { n = await X.pasta.escolher(); } catch (e) { return 'Não consegui usar esta pasta: ' + e.message; }
    if (!n) return 'Nenhuma pasta escolhida.';
    muda((x) => { x.pasta = Object.assign(caminhoNovo(), { ligado: true, nome: n }); }); await X.nuvemSincroniza(); if (X.atualizaInicio) X.atualizaInicio(); return ''; // pasta nova: confere tudo do começo
  };
  X.liberaPasta = async () => { if (await X.pasta.liberar()) await X.nuvemSincroniza(); };

  /* ---------- janela ---------- */
  let redesenha = null;
  function mostra() {
    const b = document.getElementById('hdrNuvem'), e = est(), ruim = (e.ligado && situacao.nuvem.quem === 'erro' && situacao.nuvem.msg) || (e.pasta.ligado && /erro|toque/.test(situacao.pasta.quem) && situacao.pasta.msg);
    if (b) { b.classList.toggle('erro', !!ruim); b.classList.toggle('ligada', algum()); b.title = ruim || 'Nuvem e atualização'; }
    if (X.sincMudou) X.sincMudou();
    if (redesenha) redesenha();
  }
  const hora = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  X.openNuvem = function () {
    const { h } = U(), d = X.dialog('Nuvem e atualização', 620), btn = X.dialogBtn;
    const passo = h('p', { class: 'note', role: 'status' }), passo2 = h('p', { class: 'note', role: 'status' }), nuv = h('div'), pas = h('div'), atu = h('p', { class: 'note', role: 'status' });
    const espere = (fn, onde) => async (ev) => { const b = ev.currentTarget; b.disabled = true; onde.textContent = ''; onde.textContent = await fn() || ''; b.disabled = false; mostra(); };
    function desenha() {
      const s = X.sincSituacao(), n = s.nuvem, p = s.pasta; nuv.innerHTML = ''; pas.innerHTML = '';
      if (n.ligado) nuv.append(h('p', { class: n.quem === 'erro' ? 'pkwarn' : 'pkok' }, n.quem ? n.msg : 'Dr Cloud ligado. ' + (n.ultimo ? 'Em dia às ' + hora(n.ultimo) + '.' : '')),
        h('div', { class: 'pkrow' }, btn('Sincronizar agora', () => X.nuvemSincroniza(), 'primary'), btn('Desligar neste aparelho', () => { muda((x) => { x.ligado = false; }); situacao.nuvem.quem = ''; passo.textContent = 'Desligado. As folhas continuam neste aparelho e na nuvem.'; mostra(); })));
      else {
        nuv.append(h('p', null, 'Tudo o que você cria no MathTi aparece sozinho nos seus outros aparelhos: folhas, pastas, post-its, Estante, respostas do copiloto, materiais e pacotes. Vai cifrado para os seus celulares servidores.'));
        nuv.append(s.podeNuvem ? h('div', { class: 'pkrow' }, btn('Usar o Dr Cloud', espere(() => X.ligaNuvem((t) => { passo.textContent = t; }), passo), 'primary')) : h('p', { class: 'pkwarn' }, 'No arquivo único (MathTi-web.html) isto não funciona. Use a versão instalável: tiagomouraufv-rgb.github.io/mathTi'));
      }
      if (p.ligado) pas.append(h('p', { class: /erro|toque/.test(p.quem) ? 'pkwarn' : 'pkok' }, p.quem ? p.msg : 'Pasta “' + p.nome + '” em uso. ' + (p.ultimo ? 'Em dia às ' + hora(p.ultimo) + '.' : '')),
        h('div', { class: 'pkrow' }, p.quem === 'toque' ? btn('Liberar a pasta', X.liberaPasta, 'primary') : btn('Conferir agora', () => X.nuvemSincroniza()), btn('Trocar de pasta', espere(X.ligaPasta, passo2)), btn('Parar de gravar nela', () => { muda((x) => { x.pasta.ligado = false; }); situacao.pasta.quem = ''; passo2.textContent = 'Os arquivos continuam na pasta.'; mostra(); })));
      else pas.append(h('p', null, 'A segunda cópia: cada folha vira um arquivo .fcalc nesta pasta, gravado sozinho. Para sincronizar à mão, copie os arquivos da pasta de um aparelho para a do outro; o MathTi lê o que chegar. Também serve com o Syncthing.'),
        s.podePasta ? h('div', { class: 'pkrow' }, btn('Escolher a pasta', espere(X.ligaPasta, passo2), 'primary')) : h('p', { class: 'pkwarn' }, 'Este navegador não deixa gravar numa pasta. Use o Chrome ou o Edge.'));
    }
    redesenha = () => { if (d.wrap.isConnected) desenha(); else redesenha = null; };
    desenha();
    d.body.append(h('h3', null, 'Dr Cloud'), nuv, passo, h('h3', null, 'Pasta neste aparelho'), pas, passo2, h('h3', null, 'Atualização'),
      h('div', { class: 'pkrow' }, h('span', null, 'MathTi ' + FC.VERSION), btn('Procurar atualização', async (ev) => { const b = ev.currentTarget; b.disabled = true; await procura((t) => { atu.textContent = t; }, d); b.disabled = false; })), atu);
    d.foot.append(btn('Fechar', d.close));
  };

  /* ---------- atualização ---------- */
  const maisNova = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  FC.maisNova = maisNova;
  async function procura(diz, d) {
    diz('Procurando…');
    try {
      if (!AND() && location.protocol.startsWith('http')) {
        const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
        const t = await (await fetch('./index.html', { cache: 'no-store' })).text(), m = /const VERSION = '([\d.]+)'/.exec(t);
        if (!m) throw new Error('o site não disse a versão');
        if (!maisNova(m[1], FC.VERSION)) return diz('Você já tem a versão mais nova.');
        FC.flush(); if (reg) await reg.update().catch(() => {});
        diz('Versão ' + m[1] + ' encontrada. Abrindo…'); setTimeout(() => location.reload(), 800); return;
      }
      const r = await fetch('https://api.github.com/repos/tiagomouraufv-rgb/mathTi/releases/latest', { cache: 'no-store' });
      if (!r.ok) throw new Error('o GitHub respondeu ' + r.status);
      const j = await r.json(), m = /^v(\d+\.\d+\.\d+)-b\d+$/.exec(j.tag_name || '');
      if (!m || !maisNova(m[1], FC.VERSION)) return diz('Você já tem a versão mais nova.');
      if (!AND()) { diz('Há a versão ' + m[1] + '. Baixe o MathTi-web.html novo na página de Releases do MathTi no GitHub.'); return; }
      const a = (j.assets || []).find((x) => x.name === 'MathTi.apk');
      if (!a || !AND().instala) return diz('Há a versão ' + m[1] + ', mas não consegui baixar por aqui.');
      diz('Baixando a versão ' + m[1] + '… Suas folhas continuam.'); FC.flush();
      const k = await nativo('instala', a.browser_download_url); diz(k.ok ? 'Baixada. Confirme na janela do Android.' : k.msg);
    } catch (e) { diz('Não consegui procurar: ' + e.message); }
  }

  X.nuvemInit = function () {
    const b = document.getElementById('hdrNuvem'); if (b) b.addEventListener('click', X.openNuvem);
    mostra(); agenda(2500);
    document.addEventListener('visibilitychange', () => agenda(document.visibilityState === 'visible' ? 500 : 0));
    window.addEventListener('focus', () => agenda(500));
    setInterval(() => { if (document.visibilityState === 'visible') agenda(0); }, 120000);
  };
})();
