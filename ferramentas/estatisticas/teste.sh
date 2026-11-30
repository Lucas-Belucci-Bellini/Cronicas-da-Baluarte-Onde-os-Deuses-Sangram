#!/usr/bin/env bash
# Confere a contagem em Assembly contra uma contagem independente (Python) em cada parte.
set -euo pipefail
cd "$(dirname "$0")"
raiz=../../historias
saida=$(mktemp)
./estatisticas "$raiz" "$saida" > /dev/null
falhas=0
for f in "$raiz"/*/*.md; do
  case "$f" in *imagens*) continue ;; esac
  id=$(basename "$(dirname "$f")"); arq=$(basename "$f")
  # bytes.split() separa em espaço, \t \n \v \f \r: a mesma regra de contador.S
  esperado=$(python3 -I -c 'import sys;print(len(open(sys.argv[1],"rb").read().split()))' "$f")
  obtido=$(node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log(j.historias[process.argv[2]].partes[process.argv[3]].palavras)' "$saida" "$id" "$arq")
  if [ "$esperado" != "$obtido" ]; then echo "DIFERENTE $id/$arq: wc=$esperado asm=$obtido"; falhas=1; fi
done
rm -f "$saida"
[ $falhas = 0 ] && echo "contagem em Assembly confere em todas as partes"
exit $falhas
