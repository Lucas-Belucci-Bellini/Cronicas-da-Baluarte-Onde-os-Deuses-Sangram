"""Imagens dos itens de ficção do Arsenal (Jaegers, Halo, Warhammer, Godzilla...).

Pedido do Lucas: o site é de fanfic, então os itens de ficção também ganham imagem, com o
crédito do dono da franquia. Os direitos continuam com eles: a imagem vai pequena (640 px),
com "© dono · uso de fã" e link para a página de origem, e sai se o dono pedir.

Fonte: a imagem principal da página na wiki oficial da franquia na Fandom (arte/still do
filme ou do jogo). Grava no mesmo site/public/arsenal/fotos.json de imagens.py, sem mexer
nas fotos de licença livre que já estão lá.

Uso:  python3 ferramentas/arsenal/ficcao.py
"""

import io
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "site" / "public" / "arsenal"
UA = "BibliotecaBaluarte/1.0 (site pessoal de fanfic; ferramentas/arsenal/ficcao.py)"
LARGURA = 640

# wiki da Fandom -> (nome da wiki, dono dos direitos)
WIKIS = {
    "pacificrim": ("Pacific Rim Wiki", "Legendary Pictures"),
    "warhammer40k": ("Warhammer 40k Wiki", "Games Workshop"),
    "titanfall": ("Titanfall Wiki", "Respawn Entertainment / EA"),
    "halo": ("Halo Wiki", "Microsoft / Halo Studios"),
    "armedassault": ("ARMA Wiki", "Bohemia Interactive"),
    "godzilla": ("Godzilla Wiki", "Toho / Legendary Pictures"),
    "godeater": ("God Eater Wiki", "Bandai Namco"),
    "doom": ("Doom Wiki", "id Software / Bethesda"),
}

# Nome do item no arsenal -> (wiki, busca)
ITENS = {
    "Gipsy Danger & Gipsy Avenger": ("pacificrim", "Gipsy Danger"),
    "Striker Eureka": ("pacificrim", "Striker Eureka"),
    "Cherno Alpha": ("pacificrim", "Cherno Alpha"),
    "Crimson Typhoon": ("pacificrim", "Crimson Typhoon"),
    "Coyote Tango & Tacit Ronin": ("pacificrim", "Coyote Tango"),
    "Classe Imperator (Magnificat Bellum)": ("warhammer40k", "Imperator Titan"),
    "Classes Warlord e Reaver": ("warhammer40k", "Warlord Titan"),
    "Classe Warhound": ("warhammer40k", "Warhound Titan"),
    "Thunderhawk Gunships": ("warhammer40k", "Thunderhawk"),
    "Orion Assault Transports (Adeptus Custodes)": ("warhammer40k", "Orion Assault Dropship"),
    "Stormhawk Interceptors": ("warhammer40k", "Stormhawk Interceptor"),
    "BT-7274": ("titanfall", "BT-7274"),
    "Canhões MAC de Super-Densidade": ("halo", "Magnetic Accelerator Cannon"),
    "Baterias de Mísseis Archer (Saturação Global)": ("halo", "Archer missile"),
    "Fragatas de Classe Strident (UNSC)": ("halo", "Strident-class heavy frigate"),
    "D77-TC Pelicans": ("halo", "D77-TC Pelican"),
    "Cápsulas SOEIV (Human Entry Vehicles)": ("halo", "Single Occupant Exoatmospheric Insertion Vehicle"),
    "M12 Warthog (FAV)": ("halo", "M12 Force Application Vehicle"),
    "M274 Mongoose": ("halo", "M274 Ultra-Light All-Terrain Vehicle"),
    "M808 Scorpion": ("halo", "M808 Scorpion"),
    "M850 Grizzly": ("halo", "M850 Grizzly"),
    "M850 Grizzly (Apoio de Infantaria)": ("halo", "M850 Grizzly"),
    "M510 Mammoth": ("halo", "M510 Mammoth"),
    "MA5D Individual Combat Weapon System (UNSC)": ("halo", "MA5D Individual Combat Weapon System"),
    "BR55 Battle Rifle (Halo)": ("halo", "BR55 Battle Rifle"),
    "Lançadores M41 SPNKr": ("halo", "M41 rocket launcher"),
    "Granadas de Plasma (Covenant Tech)": ("halo", "Type-1 Antipersonnel Grenade"),
    "Cortana (Defesa e Tática)": ("halo", "Cortana"),
    "Hunter (MRAP)": ("armedassault", "Hunter MRAP"),
    "Ifrit": ("armedassault", "Ifrit"),
    "Strider": ("armedassault", "Strider"),
    "T-100 Varsuk": ("armedassault", "T-100 Varsuk"),
    "MBT-52 Kuma": ("armedassault", "MBT-52 Kuma"),
    "AMV-7 Marshall": ("armedassault", "AMV-7 Marshall"),
    "AFV Gorgon": ("armedassault", "AFV-4 Gorgon"),
    "IFV-6c Panther": ("armedassault", "IFV-6c Panther"),
    "Godzilla": ("godzilla", "Godzilla (MonsterVerse)"),
    "Kong": ("godzilla", "Kong (MonsterVerse)"),
    "Shimo": ("godzilla", "Shimo"),
    "Mothra": ("godzilla", "Mothra (MonsterVerse)"),
    "God Arcs Adaptativas (New-Type)": ("godeater", "God Arc"),
    "Modelos Adaptativos (New-Type)": ("godeater", "New-type God Arc"),
    "Armas Especiais do Slayer": ("doom", "BFG 9000"),
    "Super Shotgun (Slayer)": ("doom", "Super Shotgun"),
    "O Crisol (Doom Slayer)": ("doom", "Crucible"),
    "O Crisol e a Lâmina de Sentinela": ("doom", "Crucible"),
    "VEGA (Processamento de Dados)": ("doom", "VEGA"),
}


def baixar(url: str) -> bytes:
    for tentativa in range(5):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503) or tentativa == 4:
                raise
            time.sleep(10 * (tentativa + 1))
    raise RuntimeError("inalcançável")


def slug(nome: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", nome.lower()).strip("-")


def buscar(wiki: str, termo: str) -> tuple[str, str, str] | None:
    """(url da imagem principal, url da página, título) do melhor resultado da busca na wiki."""
    params = {
        "action": "query", "generator": "search", "gsrsearch": termo, "gsrlimit": "3",
        "prop": "pageimages|info", "piprop": "original", "inprop": "url", "format": "json",
    }
    r = json.loads(baixar(f"https://{wiki}.fandom.com/api.php?{urllib.parse.urlencode(params)}"))
    paginas = sorted(r.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 99))
    for p in paginas:
        if p.get("original"):
            return p["original"]["source"], p["fullurl"], p["title"]
    return None


def main() -> None:
    SAIDA.mkdir(parents=True, exist_ok=True)
    mapa_json = SAIDA / "fotos.json"
    fotos: dict[str, dict] = json.loads(mapa_json.read_text(encoding="utf-8")) if mapa_json.exists() else {}
    faltou = []
    cache: dict[tuple[str, str], tuple[str, str, str] | None] = {}
    for item, (wiki, termo) in ITENS.items():
        if item in fotos and (SAIDA / fotos[item]["arquivo"]).exists():
            continue
        if (wiki, termo) not in cache:
            cache[(wiki, termo)] = buscar(wiki, termo)
            time.sleep(1)
        achado = cache[(wiki, termo)]
        if not achado:
            faltou.append(f"{item} ({wiki}: {termo})")
            continue
        img_url, pagina, titulo = achado
        print(f"  {item} <- {wiki}: {titulo}")
        destino = SAIDA / f"ficcao-{slug(termo)}.webp"
        if not destino.exists():
            try:
                bruto = baixar(img_url)
            except urllib.error.URLError as e:
                faltou.append(f"{item}: download falhou ({e})")
                continue
            img = Image.open(io.BytesIO(bruto)).convert("RGBA")
            fundo = Image.new("RGBA", img.size, (255, 255, 255, 255))
            img = Image.alpha_composite(fundo, img).convert("RGB")
            img.thumbnail((LARGURA, LARGURA))
            img.save(destino, "WEBP", quality=72, method=6)
            time.sleep(1)
        nome_wiki, dono = WIKIS[wiki]
        fotos[item] = {
            "arquivo": destino.name,
            "autor": f"{nome_wiki} (Fandom)",
            "licenca": f"© {dono} · uso de fã, sem fins comerciais",
            "fonte": pagina,
        }
    mapa_json.write_text(json.dumps(fotos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(fotos)} itens do arsenal com imagem")
    for f in faltou:
        print("  sem imagem:", f)


if __name__ == "__main__":
    main()
