// Usa o MathTi num Android simulado: atualiza por cima da versão publicada (velho/MathTi.apk → novo/MathTi.apk) sem perder
// a folha, escolhe a pasta no seletor do sistema e confere a cópia de ida e volta. Roda no GitHub Actions (gerar.yml).
const { _android } = require('playwright-core'), { execFileSync } = require('child_process'), fs = require('fs');
const PKG = 'com.tiago.folhadecalculo', dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 5e7 });
let falhas = 0, n = 0, antigo = false; // antigo: WebView anterior ao 100, que não lê a biblioteca de gráficos
const ok = (c, t) => { if (!c) falhas++; console.log(c ? 'ok    ' : 'FALHOU', t); };
(async () => {
  fs.mkdirSync('telas', { recursive: true });
  const [d] = await _android.devices(); d.setDefaultTimeout(30000);
  const foto = (t) => fs.writeFileSync(`telas/${String(++n).padStart(2, '0')}-${t}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 5e7 }));
  const abre = async () => {
    adb('shell', 'am', 'force-stop', PKG); await dorme(1500);
    adb('shell', 'monkey', '-p', PKG, '-c', 'android.intent.category.LAUNCHER', '1');
    const p = await (await d.webView({ pkg: PKG })).page(); p.setDefaultTimeout(90000); p.on('pageerror', (e) => ok(antigo, 'erro na página: ' + e.message));
    await p.waitForFunction(() => window.FC && FC._ui && FC._ui.state && FC._ui.state.regions.length >= 0 && document.readyState === 'complete'); await dorme(2500); return p;
  };
  const pasta = () => adb('shell', 'ls', '/sdcard/Documents/MathTi').trim().split('\n').filter(Boolean);
  // toca num botão do sistema (fora da página), achado pelo texto
  const toca = async (re) => {
    for (let i = 0; i < 15; i++) {
      adb('shell', 'uiautomator', 'dump', '/sdcard/t.xml');
      for (const m of adb('shell', 'cat', '/sdcard/t.xml').matchAll(/<node [^>]*? text="([^"]*)"[^>]*? bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g)) if (re.test(m[1])) { adb('shell', 'input', 'tap', String((+m[2] + +m[4]) >> 1), String((+m[3] + +m[5]) >> 1)); await dorme(2000); return; }
      await dorme(1500);
    }
    throw new Error('não achei o botão ' + re);
  };
  try {
    adb('install', '-r', 'velho/MathTi.apk'); let p = await abre();
    const wv = await p.evaluate(() => [navigator.userAgent.match(/Chrome\/(\d+)/)[1], typeof Plotly]); antigo = +wv[0] < 100; console.log('ok     versão publicada', await p.evaluate(() => FC.VERSION), 'WebView e Plotly', wv);
    if (await p.locator('#inicio').count()) await p.click('.la-nova');
    if (!await p.locator('textarea.src:visible').count()) await p.locator('section.region .mout').first().click();
    await p.locator('textarea.src:visible').first().fill('m := 42 ='); await dorme(3000); foto('versao-publicada');

    adb('install', '-r', 'novo/MathTi.apk'); p = await abre(); foto('inicio');
    const srcs = () => p.evaluate(() => FC._ui.state.regions.map((r) => r.src || '').join('|'));
    console.log('ok     Plotly na nova:', await p.evaluate(() => typeof Plotly)); ok(await p.locator('#inicio').isVisible(), 'abre na página inicial'); await p.click('.co'); await dorme(1000);
    ok(/m := 42/.test(await srcs()), 'a folha da versão publicada continua lá'); foto('folha'); { const t0 = Date.now(); await p.click('#hdrInicio'); console.log('ok     voltar ao início levou', Date.now() - t0, 'ms'); }

    await p.click('.in-aviso >> text=Escolher a pasta'); await dorme(3000); foto('seletor');
    await toca(/^use this folder$/i); foto('permitir'); await toca(/^allow$/i);
    await p.waitForFunction(() => FC.uiExt.sincSituacao().pasta.ultimo > 0); await dorme(1000); foto('pasta-ligada');
    let l = pasta(); console.log(l); const arq = l.find((x) => x.endsWith('.fcalc')); ok(!!arq, 'arquivo da folha na pasta');
    ok(/m := 42/.test(adb('exec-out', 'cat', `"/sdcard/Documents/MathTi/${arq}"`)), 'com o conteúdo certo');

    // muda no app: o arquivo muda; copia um arquivo mudado para a pasta: a folha muda
    await p.click('.co'); await p.locator('section.region .mout').first().click(); await p.locator('textarea.src:visible').first().fill('m := 43 ='); await p.locator('section.region.editing button', { hasText: 'Concluir' }).click();
    await dorme(8000); ok(/m := 43/.test(adb('exec-out', 'cat', `"/sdcard/Documents/MathTi/${arq}"`)), 'a mudança chega à pasta sozinha');
    fs.writeFileSync('/tmp/a.fcalc', adb('exec-out', 'cat', `"/sdcard/Documents/MathTi/${arq}"`).replace('m := 43', 'm := 44')); adb('push', '/tmp/a.fcalc', '/sdcard/Documents/MathTi/' + arq);
    await p.click('#hdrInicio'); await p.click('.la-sinc'); await p.click('.overlay >> text=Conferir agora'); await dorme(3000); foto('conferir'); await p.click('.overlay button:text-is("Fechar")');
    ok(/m := 44/.test(await srcs()), 'arquivo copiado para a pasta entra no MathTi: ' + await srcs());

    // nome novo troca o arquivo; apagar tira da pasta; a permissão vale depois de fechar o app
    await p.click('.co'); await p.fill('#docName', 'Feixe é à ção'); await dorme(8000); l = pasta(); console.log(l); ok(l.filter((x) => x.includes('Feixe é à ção')).length === 1 && !l.includes(arq), 'mudar o nome troca o arquivo');
    p = await abre(); ok(await p.evaluate(() => FC.uiExt.nuvemSincroniza()), 'a pasta continua liberada depois de fechar o app');
    await p.click('[aria-label="Opções de Feixe é à ção"]'); await p.locator('.in-menu button', { hasText: 'Apagar' }).click(); await dorme(4000); foto('apagada'); l = pasta(); ok(!l.some((x) => x.includes('Feixe')), 'apagar tira da pasta: ' + l);
    await p.click('text=Lixeira'); await p.locator('.lx button').first().click(); await dorme(4000); l = pasta(); ok(l.some((x) => x.includes('Feixe')), 'voltar da lixeira põe de novo na pasta');
    p = await abre(); await p.click('.la-b[data-t=copiloto], .la nav >> text=Copiloto'); await p.fill('#cpPergunta', 'transformada de Fourier'); await p.click('.cp-op .btn'); await dorme(3000); foto('copiloto'); ok(await p.locator('.cp-saida .previa .region').count() > 0, 'copiloto responde');
  } catch (e) { falhas++; console.log('PAROU', e.message.slice(0, 900)); try { foto('parou'); adb('shell', 'uiautomator', 'dump', '/sdcard/t.xml'); console.log(adb('shell', 'cat', '/sdcard/t.xml').slice(0, 4000)); } catch (x) { /* sem tela */ } }
  await d.close(); console.log('falhas', falhas); process.exit(falhas ? 1 : 0);
})();
