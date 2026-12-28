#!/usr/bin/env python3
"""Gera web/dist/previa/index.html: o app da pasta src com as folhas de amostra (previa.js). Rode depois de build.py."""
import pathlib
A = pathlib.Path(__file__).resolve().parent
D = A.parent / 'dist'
h = (D / 'folha-de-calculo.html').read_text(encoding='utf-8')
h = h.replace('<title>MathTi</title>', '<title>MathTi 0.10: prévia</title>\n<meta name="claude:search" content="Prévia navegável da próxima versão do MathTi, uma folha de cálculo no estilo Mathcad: página inicial com pastas, exemplos explicados, copiloto, post-its e a Estante de trechos de código.">', 1)
v = "const VERSION = '0.9.9'"
assert h.count(v) == 1
h = h.replace(v, "const VERSION = '0.10 (prévia)'")
fim = '<script>FC.init();</script>'
assert h.count(fim) == 1
h = h.replace(fim, '<script>\n' + (A / 'previa.js').read_text(encoding='utf-8') + '\n</script>\n' + fim)
# a página publicada não aceita o caractere U+FFFD solto; só aparece numa regex de biblioteca
h = h.replace('\ufffd', '\\uFFFD')
(D / 'previa').mkdir(exist_ok=True)
(D / 'previa' / 'index.html').write_text(h, encoding='utf-8')
print(round(len(h.encode()) / 1e6, 2), 'MB')
