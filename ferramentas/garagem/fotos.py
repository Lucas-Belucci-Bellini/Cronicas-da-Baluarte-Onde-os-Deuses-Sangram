"""Fotos da Garagem da 141 para o site (página Arsenal).

Lê docs/catalogo-imagens-gta.json e converte só as prints marcadas como boas para o site
(sem dados da conta na tela) em WebP leves, em site/public/garagem/. Grava também
site/public/garagem/fotos.json: nome do veículo -> lista de arquivos (a melhor foto primeiro).

Uso (as prints ficam na branch imagens-gta-online do heistcrew, fora deste repositório):
    python3 ferramentas/garagem/fotos.py "<pasta com as prints>"

Rodar de novo quando chegarem prints novas: só converte o que ainda não existe.
Se a melhor foto de um veículo mudar, apague os .webp dele antes (os nomes seguem a ordem).
Uma print com "recorte_esquerda" no catálogo (ex.: 0.23) perde essa fração da largura
à esquerda: tira avisos do jogo com valores de cofre, mantendo o veículo. Com
"recorte_topo" (ex.: 0.12) perde a faixa de cima, onde ficam nome, rank e dinheiro.
Com "borrar" (lista de caixas [x0, y0, x1, y1] em frações da print original) essas áreas
ficam borradas: tira o nome do jogador do cartão do veículo sem perder o carro.
"""

import json
import re
import sys
import unicodedata
from pathlib import Path

from PIL import Image, ImageFilter

RAIZ = Path(__file__).resolve().parents[2]
CATALOGO = RAIZ / "docs" / "catalogo-imagens-gta.json"
SAIDA = RAIZ / "site" / "public" / "garagem"
LARGURA = 1280
QUALIDADE = 72


def slug(nome: str) -> str:
    s = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    pasta = Path(sys.argv[1])
    catalogo = json.loads(CATALOGO.read_text(encoding="utf-8"))
    SAIDA.mkdir(parents=True, exist_ok=True)
    recortes = {p["arquivo"]: (p.get("recorte_esquerda", 0), p.get("recorte_topo", 0)) for p in catalogo["prints"] if p.get("recorte_esquerda") or p.get("recorte_topo")}
    borroes = {p["arquivo"]: p["borrar"] for p in catalogo["prints"] if p.get("borrar")}
    mapa: dict[str, list[str]] = {}
    faltando = []
    for v in catalogo["veiculos"]:
        boas = list(v.get("fotos_boas") or [])
        if v.get("melhor_foto") in boas:
            boas.remove(v["melhor_foto"])
            boas.insert(0, v["melhor_foto"])
        arquivos = []
        for i, foto in enumerate(boas, 1):
            destino = SAIDA / f"{slug(v['nome'])}-{i}.webp"
            if not destino.exists():
                origem = pasta / foto
                if not origem.exists():
                    faltando.append(foto)
                    continue
                with Image.open(origem) as img:
                    img = img.convert("RGB")
                    for x0, y0, x1, y1 in borroes.get(foto, []):
                        caixa = (round(img.width * x0), round(img.height * y0), round(img.width * x1), round(img.height * y1))
                        img.paste(img.crop(caixa).filter(ImageFilter.GaussianBlur(40)), caixa[:2])
                    if foto in recortes:
                        esq, topo = recortes[foto]
                        img = img.crop((round(img.width * esq), round(img.height * topo), img.width, img.height))
                    img.thumbnail((LARGURA, LARGURA))
                    img.save(destino, "WEBP", quality=QUALIDADE, method=6)
            arquivos.append(destino.name)
        if arquivos:
            mapa[v["nome"]] = arquivos
    (SAIDA / "fotos.json").write_text(json.dumps(mapa, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    total = sum(len(a) for a in mapa.values())
    print(f"{len(mapa)} veículos com foto, {total} imagens em {SAIDA.relative_to(RAIZ)}")
    if faltando:
        print(f"{len(faltando)} prints não encontradas na pasta: {', '.join(faltando[:10])}")


if __name__ == "__main__":
    main()
