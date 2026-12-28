/* Só na prévia publicada: folhas de amostra, o copiloto falando com o Claude pela página, e avisos do que a prévia não faz. */
'use strict';
(function () {
  const FC = window.FC, K = 'fcalc.previa1', ex = (id) => FC.EXEMPLOS.find((e) => e.id === id), dia = 864e5;
  let novo = false; try { novo = !localStorage.getItem(K); } catch (e) { novo = true; }
  if (novo) try {
    const agora = Date.now(), pastas = [['kp', 'Pinças ópticas', '#1f5fae'], ['ka', 'Aulas de Física', '#1d6b3a'], ['kd', 'Difração e holografia', '#b45309']];
    localStorage.setItem('fcalc.pastas', JSON.stringify(pastas.map(([id, nome, cor]) => ({ id, nome, cor }))));
    const F = [['Vórtice LG com l = 2', 'vortice', 'kp', 0.02], ['Profundidade da armadilha', 'pinca', 'kp', 1.1], ['Foco da objetiva 1.2', 'foco', 'kp', 6], ['Pêndulo de grande amplitude', 'edo', 'ka', 2.2], ['Modos acoplados', 'matriz', 'ka', 9], ['Furo circular', 'difracao', 'kd', 3.3], ['Ajuste do espectro', 'ajuste', '', 4.2]];
    const lista = F.map(([nome, id, pasta, d], i) => {
      const doc = { app: 'fcalc', version: 1, name: nome, regions: JSON.parse(JSON.stringify(ex(id).regioes)) };
      if (!i) doc.regions[1].postits = [{ id: 'pa1', t: 'Medir o raio do anel na câmera e comparar com $w_0\\sqrt{l/2}$', cor: 'amarelo', x: 0.52, y: 60 }];
      localStorage.setItem('fcalc.d.dp' + i, JSON.stringify(doc)); return { id: 'dp' + i, name: nome, win: i < 2 ? 'main' : '', t: 0, m: agora - d * dia, pasta };
    });
    localStorage.setItem('fcalc.tabs', JSON.stringify({ list: lista, active: { main: 'dp0' } }));
    localStorage.setItem('fcalc.estante', JSON.stringify([
      { id: 'es1', nome: 'Energia do fóton', desc: 'De comprimento de onda para eV', reg: { type: 'math', w: 'half', src: '// energia do fóton\nE_f(λ) := h·c/λ\nE_f(1064 nm) to eV =' }, falta: [], t: agora, usos: 3 },
      { id: 'es2', nome: 'Raio do feixe em z', desc: 'Feixe gaussiano, com w_0 e λ_0 da folha', reg: { type: 'math', w: 'half', src: 'z_R := π·w_0^2/λ_0\nw(z) := w_0·sqrt(1 + (z/z_R)^2)' }, falta: ['w_0', 'λ_0'], t: agora, usos: 1 }]));
    localStorage.setItem(K, '1');
  } catch (e) { /* sem armazenamento: a prévia abre com a folha de exemplo */ }

  // o copiloto pergunta ao Claude pela conta de quem abriu a página
  if (window.claude && window.claude.use) window.claude.use('sample').then((s) => { if (s) FC.IA = (p, ouve, signal) => s(p, { onText: (o) => ouve(o.text), signal, modelTier: 'default' }).then((r) => { if (r.truncated) throw new Error('a resposta veio cortada'); return r.text; }); }, () => {});
  // baixar arquivo não funciona dentro da página
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('a[download]')) setTimeout(() => FC.toast('Na prévia o arquivo não é gravado. No app, sim.'), 30); }, true);
  // a lista de pastas e folhas daqui é inventada
  const t = FC.uiExt.tela; FC.uiExt.tela = function (n, a) { t(n, a); if (n === 'inicio') document.querySelector('.in-pag').append(FC._ui.h('p', { class: 'in-sub' }, 'Esta é uma prévia da versão 0.10. As folhas e pastas acima são de amostra; o que você criar fica só neste navegador.')); };
})();
