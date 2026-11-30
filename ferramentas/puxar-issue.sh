#!/usr/bin/env bash
# Baixa o texto de uma fanfic escrita numa issue do GitHub e grava em originais/,
# exatamente como está na issue (sem acrescentar nem tirar nada).
#
# uso: ferramentas/puxar-issue.sh <número da issue> <arquivo em originais/>
# ex.: ferramentas/puxar-issue.sh 13 "originais/História completa — GTA Online, GTA V e GTA VI (issue 13).md"
#
# Depois rode ./build.sh --separar para refazer as partes e conferir a integridade.
# Precisa do gh (GitHub CLI) autenticado e de python3.
set -euo pipefail
cd "$(dirname "$0")/.."
numero=${1:?informe o número da issue}
destino=${2:?informe o arquivo de destino}
repo=${REPO:-Lucas-Belucci-Bellini/Cronicas-da-Baluarte-Onde-os-Deuses-Sangram}

json=$(mktemp)
trap 'rm -f "$json"' EXIT
gh api "repos/$repo/issues/$numero" > "$json"
python3 -I - "$json" "$destino" <<'PY'
import json, sys
dados = json.load(open(sys.argv[1], encoding="utf-8"))
texto = dados.get("body") or ""
# A API devolve as quebras de linha como o GitHub guardou; só normaliza \r\n para \n.
texto = texto.replace("\r\n", "\n")
if not texto.endswith("\n"):
    texto += "\n"
with open(sys.argv[2], "w", encoding="utf-8", newline="\n") as f:
    f.write(texto)
print(f"issue #{dados['number']} \"{dados['title']}\": {len(texto.encode('utf-8'))} bytes -> {sys.argv[2]}")
PY
