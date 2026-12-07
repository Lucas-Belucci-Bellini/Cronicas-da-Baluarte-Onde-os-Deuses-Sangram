"""Fotos reais para o Arsenal da Baluarte (só itens que existem no mundo real).

Busca no Wikimedia Commons a imagem principal do artigo da Wikipédia (em inglês) de cada
item, e só aceita licença livre (domínio público, CC0, CC BY, CC BY-SA). Converte em WebP
em site/public/arsenal/ e grava site/public/arsenal/fotos.json com autor, licença e link,
para o crédito aparecer no cartão. Itens de ficção (Jaegers, Halo, Warhammer...) ficam de
fora: a arte deles tem direitos autorais.

Uso:  python3 ferramentas/arsenal/imagens.py
Rodar de novo só baixa o que falta. Para trocar uma foto, apague o .webp e a entrada no json.
"""

import html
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
API = "https://en.wikipedia.org/w/api.php"
UA = "BibliotecaBaluarte/1.0 (site pessoal de fanfic; ferramentas/arsenal/imagens.py)"
LARGURA = 960
LIVRE = re.compile(r"public domain|^pd|cc0|cc[ -]by|^ogl", re.I)

# Nome do item no arsenal -> artigo da Wikipédia em inglês.
ARTIGOS = {
    "Equipe ECHO (Multifuncional)": "Lockheed Martin F-35 Lightning II",
    "Equipe FOXTROTT (Superioridade)": "Lockheed Martin F-22 Raptor",
    "Equipe GOLF (Ataque ao Solo)": "Fairchild Republic A-10 Thunderbolt II",
    "Equipe HOTEL (Interceptação)": "Sukhoi Su-57",
    "Lockheed Martin F-35C (Versão para porta-aviões)": "Lockheed Martin F-35 Lightning II",
    "Lockheed Martin F-22 Raptor": "Lockheed Martin F-22 Raptor",
    'Fairchild Republic A-10C "Warthog"': "Fairchild Republic A-10 Thunderbolt II",
    'Sukhoi Su-57 "Felon"': "Sukhoi Su-57",
    "UH-60 Black Hawks": "Sikorsky UH-60 Black Hawk",
    "UH-60 Black Hawk": "Sikorsky UH-60 Black Hawk",
    "AH-64 Apache Guardian": "Boeing AH-64 Apache",
    "V-22 Osprey": "Bell Boeing V-22 Osprey",
    "CH-47 Chinook": "Boeing CH-47 Chinook",
    "AH-1Z Viper": "Bell AH-1Z Viper",
    "Little Bird": "MD Helicopters MH-6 Little Bird",
    "Drones Ala (Loyal Wingman)": "Boeing MQ-28 Ghost Bat",
    "M1114 (Blindagem Reforçada)": "Humvee",
    "M1117 Guardian (ASV)": "M1117 armored security vehicle",
    "HMMWV Avenger (Defesa Aérea)": "AN/TWQ-1 Avenger",
    "HMMWV Avenger": "AN/TWQ-1 Avenger",
    "Oshkosh M-ATV": "Oshkosh M-ATV",
    "M1120 HEMTT (Cavalos Mecânicos)": "Heavy Expanded Mobility Tactical Truck",
    "M1A2 Abrams SEPv4": "M1 Abrams",
    "T-14 Armata": "T-14 Armata",
    'T-90MS "Proryv"': "T-90",
    "M104 Wolverine": "M104 Wolverine",
    "Veículos de Recuperação M88A2": "M88 Recovery Vehicle",
    "M2A4 Bradley (EUA)": "M2 Bradley",
    "Stryker ICV": "Stryker",
    "BMP-3 (Rússia)": "BMP-3",
    "BTR-82A": "BTR-80",
    "Sistemas M6 Linebacker": "M6 Linebacker",
    "HK416 & M4A1 (Mod. Baluarte)": "Heckler & Koch HK416",
    "AK-12 / AK-15": "AK-12",
    "FN FAL / ParaFAL": "FN FAL",
    "SCAR-H (7.62mm)": "FN SCAR",
    "Barrett M82 / M107 (.50 BMG)": "Barrett M82",
    "CheyTac M200 Intervention": "CheyTac Intervention",
    "L115A3 (AWM)": "Accuracy International AWM",
    "M249 SAW & M240B": "M249 light machine gun",
    "M134 Minigun": "M134 Minigun",
    "M32 MGL (Lançador Múltiplo)": "Milkor MGL",
    "M320 GL": "M320 Grenade Launcher Module",
    "Granadas de Fragmentação M67": "M67 grenade",
    "Flashbangs e Fumígenas": "Stun grenade",
    "Cargas de C4 (Composição 4)": "C-4 (explosive)",
    "Minas Terrestres e Sensores de Proximidade": "M18 Claymore mine",
    "GPNVG-18 (Visão Quádrupla)": "Night-vision device",
    "B-2 Spirit": "Northrop B-2 Spirit",
    "B-52H Stratofortress": "Boeing B-52 Stratofortress",
    "B-21 Raider": "Northrop Grumman B-21 Raider",
    'Classe AC-130 "Starship"': "Lockheed AC-130",
    "Submarinos de Ataque e Escolta": "Virginia-class submarine",
    "SDV": "SEAL Delivery Vehicle",
    "UUV - Drones Subaquáticos": "Unmanned underwater vehicle",
    "Mustang GT Baluarte Edition": "Ford Mustang (sixth generation)",
    "Bugatti Bolide (Baluarte Spec)": "Bugatti Bolide",
    "Koenigsegg Jesko Absolut": "Koenigsegg Jesko",
    "Rimac Nevera (Elétrico/Argent)": "Rimac Nevera",
    "Lamborghini Urus (Militarizada)": "Lamborghini Urus",
    "Agricultura Hidropônica": "Vertical farming",
}


def baixar(url: str) -> bytes:
    """GET educado: se a Wikimedia pedir calma (429/503), espera e tenta de novo."""
    for tentativa in range(6):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503) or tentativa == 5:
                raise
            time.sleep(int(e.headers.get("Retry-After") or 0) or 10 * (tentativa + 1))
    raise RuntimeError("inalcançável")


def api(**params) -> dict:
    params |= {"format": "json", "formatversion": "2", "maxlag": "5"}
    return json.loads(baixar(f"{API}?{urllib.parse.urlencode(params)}"))


def texto(valor: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", valor or "")).strip()


def slug(nome: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", nome.lower()).strip("-")


def main() -> None:
    SAIDA.mkdir(parents=True, exist_ok=True)
    mapa_json = SAIDA / "fotos.json"
    fotos: dict[str, dict] = json.loads(mapa_json.read_text(encoding="utf-8")) if mapa_json.exists() else {}
    artigos = sorted(set(ARTIGOS.values()))

    # 1) imagem principal de cada artigo
    imagem_de: dict[str, str] = {}
    for i in range(0, len(artigos), 40):
        r = api(action="query", titles="|".join(artigos[i : i + 40]), prop="pageimages", piprop="name", redirects="1")
        destino = {x["from"]: x["to"] for x in r["query"].get("redirects", [])}
        destino |= {x["from"]: x["to"] for x in r["query"].get("normalized", [])}
        nomes = {p["title"]: p.get("pageimage") for p in r["query"]["pages"]}
        for a in artigos[i : i + 40]:
            t = destino.get(a, a)
            t = destino.get(t, t)
            if nomes.get(t):
                imagem_de[a] = nomes[t]
        time.sleep(1)

    # 2) licença, autor e miniatura de cada arquivo
    info: dict[str, dict] = {}
    arquivos = sorted(set(imagem_de.values()))
    for i in range(0, len(arquivos), 40):
        r = api(
            action="query",
            titles="|".join(f"File:{a}" for a in arquivos[i : i + 40]),
            prop="imageinfo",
            iiprop="url|extmetadata",
            iiurlwidth=str(LARGURA),
        )
        for p in r["query"]["pages"]:
            if p.get("imageinfo"):
                info[p["title"].split(":", 1)[1].replace(" ", "_")] = p["imageinfo"][0]
        time.sleep(1)

    recusadas = []
    for item, artigo in ARTIGOS.items():
        if item in fotos and (SAIDA / fotos[item]["arquivo"]).exists():
            continue
        arq = imagem_de.get(artigo)
        ii = info.get((arq or "").replace(" ", "_"))
        if not ii:
            recusadas.append(f"{item}: artigo sem imagem")
            continue
        meta = ii.get("extmetadata", {})
        licenca = texto(meta.get("LicenseShortName", {}).get("value", ""))
        if not LIVRE.search(licenca):
            recusadas.append(f"{item}: licença '{licenca}'")
            continue
        destino = SAIDA / f"{slug(artigo)}.webp"
        if not destino.exists():
            img = Image.open(io.BytesIO(baixar(ii["thumburl"]))).convert("RGBA")
            fundo = Image.new("RGBA", img.size, (255, 255, 255, 255))  # PNG transparente: fundo branco, não preto
            img = Image.alpha_composite(fundo, img).convert("RGB")
            img.thumbnail((LARGURA, LARGURA))
            img.save(destino, "WEBP", quality=74, method=6)
            time.sleep(1.5)
        fotos[item] = {
            "arquivo": destino.name,
            "autor": texto(meta.get("Artist", {}).get("value", ""))[:120] or "Wikimedia Commons",
            "licenca": licenca,
            "fonte": ii["descriptionurl"],
        }

    mapa_json.write_text(json.dumps(fotos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(fotos)} itens do arsenal com foto livre em {SAIDA.relative_to(RAIZ)}")
    for r in recusadas:
        print("  sem foto:", r)


if __name__ == "__main__":
    main()
