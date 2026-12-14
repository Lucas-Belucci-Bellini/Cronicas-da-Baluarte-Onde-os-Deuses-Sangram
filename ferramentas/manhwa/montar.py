#!/usr/bin/env python3
"""Junta o roteiro de painéis (manhwa/arco-XX/paineis.json) com as imagens geradas
(manhwa/arco-XX/imagens.tsv: índice do painel ainda não gerado -> nome do arquivo no Higgsfield)
e grava site/public/manhwa/indice.json, que a página #/manhwa lê.

Uso: python3 ferramentas/manhwa/montar.py
"""
import json, re, pathlib

RAIZ = pathlib.Path(__file__).resolve().parents[2]
CDN = 'https://d8j0ntlcm91z4.cloudfront.net/user_3GLJ0VC6u4V6kqLFynqOOOC0qwr/'

def textos(s):
    out = []
    for parte in re.split(r'\s+/\s+', s.strip().lstrip('/').strip()):
        parte = parte.strip()
        if not parte:
            continue
        m = re.match(r'^(N|SFX|Caixa[^:]*|Alto-falante|Caixa do Slayer)\s*:\s*"?(.*?)"?$', parte)
        if m:
            k = m.group(1)
            tipo = 'n' if k == 'N' else 'sfx' if k == 'SFX' else 'pensa' if 'Slayer' in k else 'caixa'
            out.append({'tipo': tipo, 'txt': m.group(2)})
            continue
        m = re.match(r'^([^:"]{1,60}?)\s*:\s*"(.*)"$', parte)
        if m:
            quem = m.group(1).strip()
            nota = re.search(r'\(([^)]*)\)', quem)
            quem_limpo = re.sub(r'\s*\([^)]*\)', '', quem).strip()
            tipo = 'grito' if nota and 'serrilhado' in nota.group(1) else 'tele' if nota and 'telep' in nota.group(1) else 'f'
            out.append({'tipo': tipo, 'quem': quem_limpo, 'txt': m.group(2)})
        else:
            out.append({'tipo': 'n', 'txt': parte.strip('"')})
    return out

def main():
    arcos, testes = [], []
    for pasta in sorted((RAIZ / 'manhwa').glob('arco-*')):
        meta = json.loads((pasta / 'arco.json').read_text(encoding='utf-8'))
        paineis = json.loads((pasta / 'paineis.json').read_text(encoding='utf-8'))
        imgs = {}
        tsv = pasta / 'imagens.tsv'
        if tsv.exists():
            for linha in tsv.read_text(encoding='utf-8').splitlines():
                if linha.strip():
                    i, nome = linha.split('\t')[:2]
                    imgs[int(i)] = nome.strip()
        piloto = meta.get('piloto', {})
        caps, k = {}, 0
        for p in paineis:
            if p.get('gerado'):
                nome = piloto.get(p['id'])
            else:
                nome = imgs.get(k)
                k += 1
            cap = re.match(r'c(\w+?)p\d+$', p['id']).group(1)
            texto = p['texto']
            if not p['cena'] and texto:
                pass
            fora = meta.get('fora', {}).get(p['id'], '')
            caps.setdefault(cap, []).append({
                'id': p['id'], 'ar': p['ar'],
                'img': (CDN + nome + '.png') if nome and not fora else None,
                'fora': fora,
                'textos': textos(texto) if texto else [],
            })
        lista = []
        for cap, ps in caps.items():
            lista.append({'id': cap, 'titulo': meta['caps'].get(cap, f'Capítulo {cap.lstrip("0")}'),
                          'paineis': ps, 'prontos': sum(1 for x in ps if x['img'])})
        arcos.append({'n': meta['n'], 'titulo': meta['titulo'], 'caps': lista})
        # Página de teste: só painéis que já existem, com o texto copiado do capítulo original.
        for t in sorted(pasta.glob('teste-cap-*.json')) + sorted(pasta.glob('cap-*/pagina.json')):
            dados = json.loads(t.read_text(encoding='utf-8'))
            por_id = {x['id']: x for ps in caps.values() for x in ps}
            tps = []
            for q in dados['paineis']:
                base = por_id.get(q['id'], {'ar': q.get('ar', '16:9'), 'img': None, 'fora': ''})
                img = (CDN + q['img'] + '.png') if q.get('img') else base['img']
                tps.append({'id': q['id'], 'ar': q.get('ar', base['ar']),
                            'img': None if q.get('fora') or base['fora'] else img,
                            'fora': q.get('fora', ''), 'textos': q['textos']})
            testes.append({'arco': meta['n'], 'id': t.stem.replace('teste-cap-', '') if t.stem != 'pagina' else t.parent.name,
                           'titulo': dados['titulo'], 'nota': dados.get('nota', ''), 'paineis': tps})
    destino = RAIZ / 'site/public/manhwa/indice.json'
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps({'arcos': arcos, 'testes': testes}, ensure_ascii=False), encoding='utf-8')
    tot = sum(len(c['paineis']) for a in arcos for c in a['caps'])
    ok = sum(c['prontos'] for a in arcos for c in a['caps'])
    print(f'{destino.relative_to(RAIZ)}: {len(arcos)} arco(s), {ok}/{tot} painéis com imagem')

if __name__ == '__main__':
    main()
