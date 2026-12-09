#!/usr/bin/env python3
"""Baixa, sem recompressão, todas as imagens do manhwa listadas em manhwa/catalogo-imagens.md
para a pasta manhwa-originais/ (fora do site). Os arquivos ficam com o nome original do Higgsfield.

Uso: python3 ferramentas/manhwa/baixar-originais.py [pasta-destino]
"""
import pathlib, re, sys, urllib.request

RAIZ = pathlib.Path(__file__).resolve().parents[2]
destino = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / 'manhwa-originais'
destino.mkdir(parents=True, exist_ok=True)
urls = sorted(set(re.findall(r'https://d8j0ntlcm91z4\.cloudfront\.net/\S+?\.png',
                             (RAIZ / 'manhwa/catalogo-imagens.md').read_text(encoding='utf-8'))))
for i, u in enumerate(urls, 1):
    f = destino / u.rsplit('/', 1)[1]
    if f.exists() and f.stat().st_size > 0:
        continue
    print(f'[{i}/{len(urls)}] {f.name}')
    with urllib.request.urlopen(u, timeout=60) as r:
        f.write_bytes(r.read())
print(f'{len(urls)} imagens em {destino}')
