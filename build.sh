#!/usr/bin/env bash
# Constrói a Biblioteca Baluarte inteira. Para em qualquer erro de integridade.
#   1. Rust      : confere que as partes em historias/ juntas = originais (byte a byte, SHA-256)
#   2. Rust      : exporta as imagens embutidas (base64) para site/public/imagens
#   3. C++ + asm : conta palavras/capítulos -> site/public/dados/estatisticas.json
#   4. TypeScript: confere de novo, compila o WebAssembly (.wat) e gera o site em site/dist
#
# Depois de editar um original em originais/, rode: ./build.sh --separar
set -euo pipefail
cd "$(dirname "$0")"

echo "== Rust: separador"
cargo build --release -q --manifest-path ferramentas/separador/Cargo.toml
separador=ferramentas/separador/target/release/separador
if [ "${1:-}" = "--separar" ]; then
  "$separador" separar .
else
  "$separador" verificar .
fi
"$separador" exportar-imagens . site/public/imagens

echo "== C++ + Assembly: estatísticas"
make -s -C ferramentas/estatisticas
ferramentas/estatisticas/estatisticas historias site/public/dados/estatisticas.json
ferramentas/estatisticas/teste.sh

echo "== TypeScript + WebAssembly: site"
cd site
[ -d node_modules ] || npm ci --no-audit --no-fund
npm test --silent
npm run build --silent

echo "Pronto: site/dist (abra com: cd site && npx vite preview)"
