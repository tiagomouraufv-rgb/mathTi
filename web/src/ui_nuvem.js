/* MathTi 0.9.9 — folhas na nuvem do dono (Dr Cloud), opcional e desligada de início, e o botão de atualização.
   Cada folha aberta é um arquivo "folha-<id>.fcalc" na área do MathTi. As mesmas folhas, abertas em outro aparelho,
   seguem juntas. Se as duas foram mudadas, ficam as duas versões. Fechar uma aba não apaga a folha da nuvem. */
(function () {
  'use strict';
  const X = (FC.uiExt = FC.uiExt || {});
  const U = () => FC._ui;
  const KV = 'fcalc.nuvem', AND = () => window.FcalcAndroid;
  const le = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const grava = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem espaço: tenta na próxima */ } };
  // docs: { id: { c: conteúdo na última vez que ficou igual à nuvem, h: resumo do arquivo lá, fora: apagada da nuvem } }
  const est = () => Object.assign({ ligado: false, ultimo: 0, docs: {}, nomes: {} }, le(KV, {}));
  const muda = (fn) => { const e = est(); fn(e); grava(KV, e); return e; };
  const arq = (id) => 'folha-' + id + '.fcalc';
  const situacao = { quem: '', msg: '' }; // quem: '' | 'rodando' | 'erro'

  /* ---------- ponte com o Android ---------- */
  const espera = new Map(); let seq = 0;
  window.fcalcResposta = (id, ok, msg) => { const f = espera.get(id); espera.delete(id); if (f) f({ ok, msg }); };
  const nativo = (fn, ...a) => new Promise((r) => { const id = 'n' + (++seq); espera.set(id, r); AND()[fn](id, ...a); });
  const DC = FC.criarDrCloud({
    app: 'MathTi', android: !!AND(), nativo: AND() && AND().drcloudPega ? (novo) => nativo('drcloudPega', novo) : null,
    ler: (k, d) => le('fcalc.nuvem.' + k, d), gravar: (k, v) => grava('fcalc.nuvem.' + k, v)
  });
  const podeAqui = () => !!AND() || location.protocol.startsWith('http');

  /* o que conta como mudança: nem a aba de ferramentas aberta, nem os números internos das regiões */
  function conteudo(d) {
    // o app completa as regiões com os valores de fábrica ao abrir: isso também não é mudança
    const limpa = (r0) => { const f = U().DEFAULTS[r0.type], r = Object.assign(f ? f() : {}, r0), o = {}; for (const k of Object.keys(r).sort()) if (k !== 'id' && !k.startsWith('_')) o[k] = r[k]; return o; };
    const s = JSON.stringify([d.name || '', d.preset || '', d.myStyle || null, (d.regions || []).map(limpa)]);
    let a = 0x811c9dc5, b = 0x1b873593;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822519) + 1 | 0; }
    return s.length.toString(36) + (a >>> 0).toString(36) + (b >>> 0).toString(36);
  }
  // a folha de exemplo intocada e as vazias não sobem: cada aparelho novo tem a sua
  const semNada = (d) => !(d.regions || []).some((r) => (r.type !== 'math' && r.type !== 'text') || String(r.src || '').trim()) || conteudo(d) === conteudo(FC.EXAMPLE());

  /* ---------- sincronizar ---------- */
  let andando = null, depois = null, relogio = null;
  X.nuvemSincroniza = function () {
    if (!est().ligado) return Promise.resolve(false);
    // já há uma em curso: pode ter lido a nuvem antes da última mudança, então vai mais uma em seguida
    if (andando) return (depois = depois || andando.then(() => { depois = null; return X.nuvemSincroniza(); }));
    andando = roda().finally(() => { andando = null; mostra(); });
    return andando;
  };
  async function manda(id, doc) {
    const texto = JSON.stringify(doc), h = await FC.sha256(texto);
    await DC.gravar(arq(id), new Blob([texto], { type: 'application/json' }));
    muda((e) => { e.docs[id] = { c: conteudo(doc), h }; e.nomes[h] = doc.name; });
  }
  const traz = async (id) => { const d = JSON.parse(await (await DC.ler(arq(id))).text()); if (!d || !Array.isArray(d.regions)) throw new Error('a folha da nuvem não abriu'); return d; };
  async function roda() {
    situacao.quem = 'rodando'; situacao.msg = 'Conversando com a nuvem…'; mostra();
    try {
      const L = await DC.lista();
      for (const id of X.docs.ids()) {
        const d = X.docs.ler(id); if (!d) continue;
        const b = est().docs[id], c = conteudo(d), r = L.get(arq(id)), mudei = !b || b.c !== c;
        if (!r) {
          if (b && !b.fora && !mudei) muda((e) => { e.docs[id].fora = true; }); // apagada da nuvem em outro aparelho: aqui continua aberta
          else if (mudei && !semNada(d)) await manda(id, d);
          continue;
        }
        if (b && r.h === b.h) { if (mudei) await manda(id, d); continue; }
        const v = await traz(id), cv = conteudo(v);
        if (cv === c) { muda((e) => { e.docs[id] = { c, h: r.h }; }); continue; }
        if (!mudei || semNada(d)) {
          if (!X.docs.trocar(id, v)) { agenda(3000); continue; } // ela está sendo editada agora: tenta de novo daqui a pouco
          muda((e) => { e.docs[id] = { c: cv, h: r.h }; });
        } else {
          v.name = (v.name || 'folha') + ' (de outro aparelho)';
          const novo = X.docs.juntar(v);
          await manda(id, d); await manda(novo, v);
          U().toast('Esta folha mudou nos dois aparelhos. A outra versão abriu numa aba nova.');
        }
      }
      muda((e) => { e.ultimo = Date.now(); const abertas = new Set(X.docs.todas()); for (const k of Object.keys(e.docs)) if (!abertas.has(k)) delete e.docs[k]; const hs = new Set([...L.values()].map((x) => x.h)); for (const k of Object.keys(e.nomes)) if (!hs.has(k) && !Object.values(e.docs).some((x) => x.h === k)) delete e.nomes[k]; });
      situacao.quem = ''; situacao.msg = '';
      return true;
    } catch (e) { situacao.quem = 'erro'; situacao.msg = e.message; return false; }
  }
  const agenda = (ms) => { if (!est().ligado) return; clearTimeout(relogio); relogio = setTimeout(X.nuvemSincroniza, ms); };
  X.nuvemMudou = () => agenda(8000);
  // a folha está igual à da nuvem? (para o aviso ao fechar a aba)
  X.nuvemGuarda = (id, doc) => { const e = est(), b = e.docs[id]; return !!(e.ligado && b && !b.fora && doc && b.c === conteudo(doc)); };

  /* ---------- janela ---------- */
  let redesenha = null;
  function mostra() {
    const b = document.getElementById('hdrNuvem');
    if (b) { b.classList.toggle('erro', situacao.quem === 'erro'); b.classList.toggle('ligada', est().ligado); b.title = !est().ligado ? 'Nuvem e atualização' : situacao.quem === 'erro' ? 'Nuvem: ' + situacao.msg : 'Folhas na nuvem (Dr Cloud) e atualização'; }
    if (redesenha) redesenha();
  }
  const hora = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  X.openNuvem = function () {
    const { h } = U(), d = X.dialog('Nuvem e atualização', 620), btn = X.dialogBtn;
    const passo = h('p', { class: 'note', role: 'status' }), corpo = h('div'), lista = h('div', { class: 'nvlista' }), atu = h('p', { class: 'note', role: 'status' });
    async function lista_() {
      if (!est().ligado) { lista.innerHTML = ''; return; }
      let L; try { L = await DC.lista(); } catch (e) { return; }
      const abertas = new Set(X.docs.todas()), itens = [];
      for (const [n, r] of L) {
        const m = /^folha-([a-z0-9]+)\.fcalc$/.exec(n); if (!m) continue;
        let nome = est().nomes[r.h];
        if (nome === undefined) { try { nome = (await traz(m[1])).name || 'sem_titulo'; } catch (e) { continue; } muda((e) => { e.nomes[r.h] = nome; }); }
        itens.push({ id: m[1], nome, t: r.t });
      }
      itens.sort((a, b) => b.t - a.t);
      lista.innerHTML = '';
      lista.append(h('h3', null, 'Folhas na nuvem'));
      if (!itens.length) lista.append(h('p', { class: 'note' }, 'Nenhuma ainda. As folhas abertas sobem sozinhas; a de exemplo e as vazias, não.'));
      for (const i of itens) lista.append(h('div', { class: 'nvitem' }, h('span', null, h('b', null, i.nome || 'sem_titulo'), h('small', null, hora(i.t) + (abertas.has(i.id) ? ' · aberta aqui' : ''))),
        abertas.has(i.id) ? null : btn('Abrir', async () => {
          try { const v = await traz(i.id); X.docs.juntar(v, i.id); const r = (await DC.lista()).get(arq(i.id)); muda((e) => { e.docs[i.id] = { c: conteudo(v), h: r ? r.h : '' }; }); d.close(); U().toast('Folha aberta: ' + (v.name || '')); } catch (e) { U().toast('Não consegui abrir: ' + e.message); }
        }, 'primary'),
        btn('Apagar', async () => {
          if (!window.confirm('Apagar “' + i.nome + '” da nuvem? Nos aparelhos em que ela está aberta, a folha continua lá.')) return;
          try { await DC.apagar(arq(i.id)); muda((e) => { if (e.docs[i.id]) e.docs[i.id].fora = true; }); } catch (e) { U().toast('Não consegui apagar: ' + e.message); }
          lista_();
        })));
    }
    function desenha() {
      const e = est(); corpo.innerHTML = '';
      if (e.ligado) {
        corpo.append(h('p', { class: situacao.quem === 'erro' ? 'pkwarn' : 'pkok' }, situacao.quem ? situacao.msg : 'Dr Cloud ligado. ' + (e.ultimo ? 'Em dia às ' + hora(e.ultimo) + '.' : '')),
          h('div', { class: 'pkrow' }, btn('Sincronizar agora', async () => { await X.nuvemSincroniza(); lista_(); }, 'primary'), btn('Desligar neste aparelho', () => { muda((x) => { x.ligado = false; }); situacao.quem = ''; passo.textContent = 'Desligado. As folhas continuam neste aparelho e na nuvem.'; mostra(); lista_(); })));
      } else {
        corpo.append(h('p', null, 'Opcional. Com o Dr Cloud ligado, as folhas abertas ficam também na sua nuvem, cifradas, e seguem iguais em todos os seus aparelhos. O Salvar em arquivo continua como sempre.'));
        if (!podeAqui()) corpo.append(h('p', { class: 'pkwarn' }, 'No arquivo único (MathTi-web.html) isto não funciona. Use a versão instalável: tiagomouraufv-rgb.github.io/mathTi'));
        else corpo.append(h('div', { class: 'pkrow' }, btn('Usar o Dr Cloud', async (ev) => {
          const b = ev.currentTarget; b.disabled = true; passo.textContent = '';
          const r = await DC.escolher((t) => { passo.textContent = t; });
          b.disabled = false;
          if (r.msg) { passo.textContent = r.msg; return; }
          passo.textContent = ''; muda((x) => { x.ligado = true; }); await X.nuvemSincroniza(); lista_();
        }, 'primary')));
      }
    }
    redesenha = () => { if (d.wrap.isConnected) desenha(); else redesenha = null; };
    desenha(); lista_();
    d.body.append(h('h3', null, 'Dr Cloud'), corpo, passo, lista, h('h3', null, 'Atualização'),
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
