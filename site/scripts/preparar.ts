import { extrairAtlas } from '../src/atlas-dados.ts';
import { layoutAtlas } from './atlas-layout.ts';
// Prepara public/ para o Vite:
//  1. confere de novo (em TypeScript, independente do Rust) que as partes juntas = originais;
//  2. copia as partes de texto para public/historias e grava public/dados/catalogo.json;
//  3. compila wasm/contador.wat (WebAssembly escrito à mão) para public/contador.wasm.
//  4. monta o índice de capítulos e, se o Rust não rodou, exporta as imagens embutidas.
// Estatísticas (C++/Assembly) e imagens (Rust) também são geradas pelo ../build.sh.

import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import wabt from 'wabt';
import { contarPalavras, dividirCapitulos, ehExtra, separarTitulo } from '../src/texto.ts';
import { extrairArsenal } from '../src/arsenal.ts';
import { GRUPOS, montarGaragem } from '../src/garagem.ts';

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

// Arco novo (por exemplo historias/cronicas-da-baluarte/26-o-outro-lado.md) que entrou na pasta
// sem ninguém pôr no manifesto: entra como parte de texto no fim, com o título da primeira
// linha "# ". Sem isso o arquivo era ignorado em silêncio e o site não mostrava o arco.
for (const h of manifesto.historias) {
  const conhecidos = new Set(h.partes.map((p) => p.arquivo));
  const novos = readdirSync(join(raiz, h.pasta))
    .filter((a) => a.endsWith('.md') && !conhecidos.has(a))
    .sort();
  for (const arquivo of novos) {
    const md = readFileSync(join(raiz, h.pasta, arquivo), 'utf8');
    const titulo = md.match(/^# (.+)$/m)?.[1].trim() ?? arquivo.replace(/^\d+-|\.md$/g, '');
    h.partes.push({ ordem: h.partes.length, arquivo, titulo, tipo: 'texto', linha_inicial: 0, linhas: 0, bytes: 0, sha256: '' });
    console.warn(`[${h.id}] ${arquivo} não estava no manifesto: entrou como parte "${titulo}" (rode: separador juntar)`);
  }
}

rmSync(join(publico, 'historias'), { recursive: true, force: true });
mkdirSync(join(publico, 'dados'), { recursive: true });

// As histórias são escritas direto nas partes (historias/<id>/*.md): capítulos novos, o roteiro
// do próximo capítulo (que muda de tamanho o tempo todo), correções. A parte é a fonte. Antes
// de conferir, o original e o manifesto são refeitos a partir das partes (como `separador
// juntar`), em vez de a verificação falhar e derrubar o deploy. O git guarda as versões antigas.
for (const h of manifesto.historias) {
  const partes = h.partes.map((p) => readFileSync(join(raiz, h.pasta, p.arquivo)));
  const junto = Buffer.concat(partes);
  const original = join(raiz, h.original);
  if (!existsSync(original) || !readFileSync(original).equals(junto)) {
    writeFileSync(original, junto);
    console.log(`[${h.id}] original refeito a partir da parte (${junto.length} bytes)`);
  }
  const linhas = (b: Buffer) => b.toString('utf8').split('\n').length - (b.length && b[b.length - 1] === 10 ? 1 : 0);
  h.bytes = junto.length;
  h.linhas = linhas(junto);
  h.sha256 = sha(junto);
  let quebras = 0;
  h.partes.forEach((p, i) => {
    p.linha_inicial = quebras + 1;
    quebras += partes[i].filter((b) => b === 10).length;
    p.bytes = partes[i].length;
    p.linhas = linhas(partes[i]);
    p.sha256 = sha(partes[i]);
  });
}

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
      .map(({ arquivo, titulo, bytes, linhas, linha_inicial, sha256 }) => {
        // Índice de capítulos (título, número, palavras), para o site montar sumário e
        // progresso sem baixar o texto inteiro.
        const md = readFileSync(join(raiz, h.pasta, arquivo), 'utf8');
        const capitulos = dividirCapitulos(md, titulo).map((c) => {
          const t = separarTitulo(c.titulo);
          return { t: t.completo, n: t.numero, p: contarPalavras(c.markdown), x: ehExtra(c.titulo) || ehExtra(titulo) };
        });
        return { arquivo, titulo, bytes, linhas, linha_inicial, sha256, extra: ehExtra(titulo), capitulos };
      }),
    partesOcultas: h.partes.filter((p) => p.tipo !== 'texto').map((p) => p.arquivo),
  })),
  verificacao: { quando: new Date().toISOString(), por: 'site/scripts/preparar.ts', historias: verificadas },
};
writeFileSync(join(publico, 'dados/catalogo.json'), JSON.stringify(catalogo, null, 2));

// Imagens embutidas (base64): o build.sh exporta em Rust. Quando o site é montado sem o
// Rust (por exemplo na Vercel), exporta aqui mesmo, para as imagens não sumirem.
for (const h of manifesto.historias) {
  const partes = h.partes.filter((p) => p.tipo === 'imagens');
  const destino = join(publico, 'imagens', h.id);
  if (!partes.length || existsSync(join(destino, 'imagens.json'))) continue;
  mkdirSync(destino, { recursive: true });
  const mapa: Record<string, string> = {};
  for (const p of partes) {
    for (const linha of readFileSync(join(raiz, h.pasta, p.arquivo), 'utf8').split('\n')) {
      const m = linha.match(/^\[([^\]]+)\]:\s*<data:image\/([a-z+]+);base64,([^>]+)>/);
      if (!m) continue;
      const arquivo = `${m[1]}.${m[2].replace('svg+xml', 'svg')}`;
      writeFileSync(join(destino, arquivo), Buffer.from(m[3], 'base64'));
      mapa[m[1]] = arquivo;
    }
  }
  writeFileSync(join(destino, 'imagens.json'), JSON.stringify(mapa, null, 2));
  console.log(`[${h.id}] ${Object.keys(mapa).length} imagens exportadas (TypeScript)`);
}

// Fotos dos personagens das Equipes: arquivos em public/personagens/<slug>.<ext> e links
// em public/personagens/fotos.json. O site lê o resultado em dados/fotos-personagens.json.
{
  const pasta = join(publico, 'personagens');
  const fotos: Record<string, string> = {};
  if (existsSync(pasta)) {
    for (const arq of readdirSync(pasta)) {
      const m = arq.match(/^([a-z0-9-]+)\.(webp|jpe?g|png|avif|gif)$/i);
      if (m) fotos[m[1]] = `personagens/${arq}`;
    }
    const links = join(pasta, 'fotos.json');
    if (existsSync(links)) {
      for (const [slug, url] of Object.entries(JSON.parse(readFileSync(links, 'utf8')) as Record<string, string>)) {
        if (!slug.startsWith('_') && typeof url === 'string' && /^https:\/\//.test(url)) fotos[slug] ??= url;
      }
    }
  }
  writeFileSync(join(publico, 'dados/fotos-personagens.json'), JSON.stringify(fotos, null, 2));
  console.log(`${Object.keys(fotos).length} fotos de personagens`);
}

// Garagem da 141 (GTA Online), dentro da página do Arsenal: catálogo das prints + fotos convertidas.
// (antes do Arsenal: o setor Garagem da 141 da nave usa as mesmas fotos)
const garagemSite = (() => {
  const cat = join(raiz, 'docs/catalogo-imagens-gta.json');
  const mapa = join(publico, 'garagem/fotos.json');
  const catalogoGta = existsSync(cat) ? JSON.parse(readFileSync(cat, 'utf8')) : { veiculos: [] };
  const fotosGta = existsSync(mapa) ? JSON.parse(readFileSync(mapa, 'utf8')) : {};
  const veiculos = montarGaragem(catalogoGta.veiculos ?? [], fotosGta);
  const grupos = GRUPOS.filter((g) => veiculos.some((v) => v.grupo === g.id));
  const atualizado = String(catalogoGta.resumo?.atualizado ?? '').match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? null;
  writeFileSync(join(publico, 'dados/garagem.json'), JSON.stringify({ atualizado, grupos, veiculos }));
  console.log(`${veiculos.length} veículos na Garagem da 141 (${veiculos.filter((v) => v.fotos.length).length} com foto)`);
  return veiculos;
})();

// Arsenal da Baluarte (página #/arsenal): itens tirados do texto da nave das Equipes.
{
  const nave = join(raiz, 'historias/equipes-da-baluarte/01-nave-de-transporte.md');
  const secoes = existsSync(nave) ? extrairArsenal(readFileSync(nave, 'utf8')) : [];
  // Fotos reais com licença livre (ferramentas/arsenal/imagens.py), com crédito do autor.
  const fotosArsenal = join(publico, 'arsenal/fotos.json');
  if (existsSync(fotosArsenal)) {
    const mapa = JSON.parse(readFileSync(fotosArsenal, 'utf8')) as Record<string, object>;
    for (const it of secoes.flatMap((x) => x.grupos.flatMap((g) => g.itens))) if (mapa[it.nome]) Object.assign(it, { foto: mapa[it.nome] });
  }
  // Setor "Garagem da 141" da nave: os mesmos veículos do GTA Online, com as prints da garagem.
  const porNome = new Map(garagemSite.map((v) => [v.nome, v]));
  for (const it of secoes.flatMap((x) => x.grupos.flatMap((g) => g.itens))) {
    const v = porNome.get(it.nome);
    const arq = v?.fotos[0] ?? v?.ilustracao;
    if (!arq || (it as { foto?: object }).foto) continue;
    Object.assign(it, {
      foto: {
        arquivo: `../garagem/${arq}`,
        autor: v!.fotos.length ? 'Captura da 141 no GTA Online' : 'Ilustração da Biblioteca Baluarte',
        licenca: 'GTA Online © Rockstar Games / Take-Two · uso de fã',
        fonte: '',
        origem: v!.fotos.length ? 'Print do GTA' : 'Ilustração',
      },
    });
  }
  writeFileSync(join(publico, 'dados/arsenal.json'), JSON.stringify({ fonte: 'equipes-da-baluarte/01-nave-de-transporte.md', secoes }));
  console.log(`${secoes.reduce((n, x) => n + x.grupos.reduce((m, g) => m + g.itens.length, 0), 0)} itens no arsenal`);
}

const atlas = extrairAtlas(readFileSync(join(raiz, 'docs/PLANO_RECONSTRUCAO_EVENTO_HISTORICO_BALUARTE.md'), 'utf8'));
writeFileSync(join(publico, 'dados/atlas.json'), JSON.stringify(atlas.map(graph => ({ ...graph, layout: layoutAtlas(graph) }))));
const w = await wabt();
const modulo = w.parseWat('contador.wat', readFileSync(join(site, 'wasm/contador.wat'), 'utf8'));
modulo.validate();
writeFileSync(join(publico, 'contador.wasm'), modulo.toBinary({}).buffer);
modulo.destroy();

for (const v of verificadas) console.log(`OK  [${v.id}] ${v.partes} partes = original (${v.bytes} bytes)`);
console.log('public/ pronto (catálogo, partes e contador.wasm).');
