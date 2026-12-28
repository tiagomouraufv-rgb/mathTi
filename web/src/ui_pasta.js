/* MathTi 0.10 — a segunda cópia: uma pasta deste aparelho, escolhida pela pessoa, com um arquivo por folha.
   É de ida e volta: arquivo novo ou mais novo na pasta (copiado de outro aparelho à mão, ou pelo Syncthing) entra no MathTi.
   Android: a pasta vem do seletor do sistema (MainActivity/Pasta.java). Computador: File System Access API. */
'use strict';
(function () {
  const X = FC.uiExt, AND = () => window.FcalcAndroid;
  const GERAL = 'MathTi-geral.json';
  const limpo = (s) => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+|\.+$/g, '').slice(0, 60) || 'folha';
  const arq = (nome, id) => limpo(nome) + ' [' + id + '].fcalc';
  const numero = (n) => (/ \[([a-z0-9]+)\]\.fcalc$/.exec(n) || [])[1];
  let dir = null; // computador: a pasta aberta

  const nat = (fn, ...a) => X.nativo(fn, ...a).then((r) => { if (!r.ok) throw new Error(r.msg || 'a pasta não respondeu'); return r.msg; });
  const abreTexto = (b) => new TextDecoder().decode(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)));
  const disco = {
    async lista() {
      if (AND()) return JSON.parse(abreTexto(await nat('pastaLista')));
      const o = []; for await (const [n, h] of dir.entries()) if (h.kind === 'file' && /\.(fcalc|json)$/.test(n)) { const f = await h.getFile(); o.push([n, f.lastModified, f.size]); } return o;
    },
    async ler(n) { return AND() ? abreTexto(await nat('pastaLe', n)) : (await (await dir.getFileHandle(n)).getFile()).text(); },
    // devolve a marca do arquivo gravado (hora e tamanho)
    async gravar(n, txt) {
      if (AND()) return nat('pastaGrava', n, txt);
      const h = await dir.getFileHandle(n, { create: true }), w = await h.createWritable(); await w.write(txt); await w.close(); const f = await h.getFile(); return f.lastModified + ':' + f.size;
    },
    async apagar(n) { if (AND()) await nat('pastaApaga', n); else await dir.removeEntry(n); }
  };

  X.pasta = {
    existe: () => (AND() ? !!AND().pastaEscolhe : typeof window.showDirectoryPicker === 'function'),
    // devolve o nome da pasta, ou '' se a pessoa desistiu
    async escolher() {
      if (AND()) { const r = await X.nativo('pastaEscolhe'); if (!r.ok && r.msg) throw new Error(r.msg); return r.ok ? r.msg : ''; }
      let d; try { d = await window.showDirectoryPicker({ id: 'mathti', mode: 'readwrite', startIn: 'documents' }); } catch (e) { if (e.name === 'AbortError') return ''; throw e; }
      if (d.name !== 'MathTi') d = await d.getDirectoryHandle('MathTi', { create: true });
      await X.bd.poe('cfg', 'pasta', d); dir = d; return d.name;
    },
    // 'pronta', 'toque' (o navegador pede um toque para liberar de novo) ou 'sumiu'
    async estado() {
      if (AND()) return (await X.nativo('pastaEstado')).ok ? 'pronta' : 'sumiu';
      if (!dir) try { dir = await X.bd.pega('cfg', 'pasta') || null; } catch (e) { dir = null; }
      if (!dir) return 'sumiu';
      const p = dir.queryPermission ? await dir.queryPermission({ mode: 'readwrite' }) : 'granted'; return p === 'granted' ? 'pronta' : 'toque';
    },
    async liberar() { return !!dir && (await dir.requestPermission({ mode: 'readwrite' })) === 'granted'; },
    /* o caminho, na forma que o motor de sincronização usa (ui_nuvem.js) */
    caminho() {
      let nomes = new Map(); // número da folha → nomes dos arquivos dela
      return {
        async lista(sei) { // sei(id): a marca que já conheço; com dois arquivos da mesma folha, vale o que mudou
          const folhas = new Map(); let geral = null; nomes = new Map();
          for (const [n, t, s] of await disco.lista()) {
            const h = t + ':' + s; if (n === GERAL) { geral = h; continue; }
            const id = numero(n); if (!id) continue; nomes.set(id, [...(nomes.get(id) || []), n]);
            const a = folhas.get(id); if (!a || (h !== sei(id) && (a.h === sei(id) || t > a.t))) folhas.set(id, { h, t, n });
          }
          this.folhas = folhas; return { folhas, geral };
        },
        ler(id) { return disco.ler(this.folhas.get(id).n); },
        async gravar(id, nome, txt) {
          const n = arq(nome, id), h = await disco.gravar(n, txt);
          for (const v of nomes.get(id) || []) if (v !== n) await disco.apagar(v).catch(() => {});
          nomes.set(id, [n]); return h;
        },
        async apagar(id) { for (const v of nomes.get(id) || []) await disco.apagar(v); nomes.delete(id); },
        lerGeral: () => disco.ler(GERAL), gravarGeral: (txt) => disco.gravar(GERAL, txt)
      };
    }
  };
})();
