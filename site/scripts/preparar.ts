// Prepara public/ para o Vite:
//  1. confere de novo (em TypeScript, independente do Rust) que as partes juntas = originais;
//  2. copia as partes de texto para public/historias e grava public/dados/catalogo.json;
//  3. compila wasm/contador.wat (WebAssembly escrito à mão) para public/contador.wasm.
// Estatísticas (C++/Assembly) e imagens (Rust) são geradas pelo ../build.sh.

import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import wabt from 'wabt';

interface Parte {
  ordem: number;
  arquivo: string;
  titulo: string;
  tipo: string;
  linha_inicial: number;
  linhas: number;
  bytes: number;
  sha256: string;
}
interface Historia {
  id: string;
  titulo: string;
  original: string;
  pasta: string;
  bytes: number;
  linhas: number;
  sha256: string;
  partes: Parte[];
}

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const raiz = join(site, '..');
const publico = join(site, 'public');
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

const manifesto = JSON.parse(readFileSync(join(raiz, 'historias/manifesto.json'), 'utf8')) as {
  historias: Historia[];
};

rmSync(join(publico, 'historias'), { recursive: true, force: true });
mkdirSync(join(publico, 'dados'), { recursive: true });

const falhas: string[] = [];
const verificadas = manifesto.historias.map((h) => {
  const original = readFileSync(join(raiz, h.original));
  const partes = h.partes.map((p) => readFileSync(join(raiz, h.pasta, p.arquivo)));
  const ok = Buffer.concat(partes).equals(original) && sha(original) === h.sha256;
  if (!ok) falhas.push(h.id);
  h.partes.forEach((p, i) => {
    if (sha(partes[i]) !== p.sha256) falhas.push(`${h.id}/${p.arquivo}`);
  });
  return { id: h.id, ok, bytes: original.length, sha256: sha(original), partes: h.partes.length };
});
if (falhas.length) {
  console.error('FALHA de integridade em:', falhas.join(', '));
  process.exit(1);
}

for (const h of manifesto.historias) {
  const destino = join(publico, 'historias', h.id);
  mkdirSync(destino, { recursive: true });
  for (const p of h.partes) {
    if (p.tipo === 'texto') copyFileSync(join(raiz, h.pasta, p.arquivo), join(destino, p.arquivo));
  }
}

const catalogo = {
  historias: manifesto.historias.map((h) => ({
    id: h.id,
    titulo: h.titulo,
    original: h.original,
    bytes: h.bytes,
    linhas: h.linhas,
    sha256: h.sha256,
    partes: h.partes
      .filter((p) => p.tipo === 'texto')
      .map(({ arquivo, titulo, bytes, linhas, linha_inicial, sha256 }) => ({
        arquivo, titulo, bytes, linhas, linha_inicial, sha256,
      })),
    partesOcultas: h.partes.filter((p) => p.tipo !== 'texto').map((p) => p.arquivo),
  })),
  verificacao: { quando: new Date().toISOString(), por: 'site/scripts/preparar.ts', historias: verificadas },
};
writeFileSync(join(publico, 'dados/catalogo.json'), JSON.stringify(catalogo, null, 2));

const w = await wabt();
const modulo = w.parseWat('contador.wat', readFileSync(join(site, 'wasm/contador.wat'), 'utf8'));
modulo.validate();
writeFileSync(join(publico, 'contador.wasm'), modulo.toBinary({}).buffer);
modulo.destroy();

for (const v of verificadas) console.log(`OK  [${v.id}] ${v.partes} partes = original (${v.bytes} bytes)`);
console.log('public/ pronto (catálogo, partes e contador.wasm).');
