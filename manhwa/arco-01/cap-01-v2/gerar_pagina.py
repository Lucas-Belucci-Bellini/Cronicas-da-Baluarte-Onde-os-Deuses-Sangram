#!/usr/bin/env python3
"""Monta pagina.json do cap 1 v2 a partir do roteiro.json e de feitos.txt (id arquivo)."""
import json, sys
from pathlib import Path
aqui = Path(__file__).parent
r = json.loads((aqui / 'roteiro.json').read_text())
feitos = {}
for linha in (aqui / 'feitos.txt').read_text().split('\n'):
    if linha.strip():
        i, f = linha.split()[:2]
        feitos[i] = f
pag = {'titulo': 'Cap 1 (versão realista, para avaliação): Círculo de Fogo: A Chegada do Caos',
       'nota': 'Quadros novos em estilo manhwa semi-realista, gerados a partir do capítulo 1 original. Falas e narração copiadas do texto, sem alteração. Quadros bloqueados mostram só o texto e o motivo.',
       'paineis': []}
falta = []
for p in r['paineis']:
    q = {'id': 'cap01v2-' + p['id'], 'ar': p['ar'], 'textos': p['textos']}
    if p.get('bloqueio'):
        q['fora'] = p['bloqueio']
    elif p['id'] in feitos:
        q['img'] = feitos[p['id']]
    else:
        q['fora'] = 'Quadro ainda não gerado.'
        falta.append(p['id'])
    pag['paineis'].append(q)
(aqui / 'pagina.json').write_text(json.dumps(pag, ensure_ascii=False, indent=1) + '\n')
print('faltando:', falta)
