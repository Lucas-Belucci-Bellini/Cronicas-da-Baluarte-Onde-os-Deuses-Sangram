import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { contarPalavras, dividirCapitulos, ehCapitulo, ehExtra, limparTitulos, normalizar, separarTitulo, tirarTitulosDoTopo, trechos, trocarImagens } from '../src/texto.ts';
import { ELENCO, personagemNoInicio, slugDe } from '../src/personagens.ts';

const historias = join(import.meta.dirname, '../../historias');

test('normalizar tira acento sem mudar o tamanho', () => {
  assert.equal(normalizar('Operação Céu em Âmbar'), 'operacao ceu em ambar');
  assert.equal(normalizar('Ação').length, 'Ação'.length);
});

test('reconhece títulos de capítulo', () => {
  assert.ok(ehCapitulo('## **Cap 1  Círculo de Fogo**'));
  assert.ok(ehCapitulo('# **Capítulo 3: O Fantasma no Fluxo**'));
  assert.ok(!ehCapitulo('# Capacete de combate'));
  assert.ok(!ehCapitulo('# **Capitão do STARS (1996–1998)**'));
  assert.ok(!ehCapitulo('## Capital de Leonida'));
  assert.ok(ehCapitulo('# CAPÍTULO 7'));
  assert.ok(!ehCapitulo('Capítulo 1 sem cerquilha'));
});

test('dividir em capítulos não perde nenhum caractere de nenhuma parte', () => {
  for (const pasta of readdirSync(historias, { withFileTypes: true })) {
    if (!pasta.isDirectory()) continue;
    for (const arq of readdirSync(join(historias, pasta.name))) {
      if (!arq.endsWith('.md') || arq.includes('imagens')) continue;
      const md = readFileSync(join(historias, pasta.name, arq), 'utf8');
      const caps = dividirCapitulos(md, arq);
      assert.equal(caps.map((c) => c.markdown).join(''), md, `${pasta.name}/${arq}`);
    }
  }
});

test('separa número e nome do capítulo nos formatos usados', () => {
  assert.deepEqual(separarTitulo('Cap 1  Círculo de Fogo: A Chegada do Caos'), {
    numero: '1', nome: 'Círculo de Fogo: A Chegada do Caos', completo: 'Capítulo 1 — Círculo de Fogo: A Chegada do Caos',
  });
  assert.equal(separarTitulo('Capítulo 18 — Quando a Espera Termina').nome, 'Quando a Espera Termina');
  assert.equal(separarTitulo('Capítulo 3: O Fantasma').numero, '3');
  assert.equal(separarTitulo('Nave de transporte').numero, null);
});

test('tira só os títulos repetidos do topo do capítulo', () => {
  const md = '# A Chegada do Caos\n## **Cap 1  Círculo de Fogo**\n\n### ** O Gênesis**\n\nTexto.';
  assert.equal(tirarTitulosDoTopo(md, ['A Chegada do Caos', 'Cap 1 Círculo de Fogo']), '### ** O Gênesis**\n\nTexto.');
  assert.equal(tirarTitulosDoTopo('Texto direto.', ['X']), 'Texto direto.');
});

test('partes de apoio e contagem de palavras', () => {
  assert.ok(ehExtra('Registro de continuidade — capítulos 1 a 52'));
  assert.ok(!ehExtra('Capítulo 52 — Uma oportunidade diferente'));
  assert.equal(contarPalavras(' — Olá,  mundo!\n'), 3);
});

test('limpa negrito quebrado só em títulos', () => {
  assert.equal(limparTitulos('### ** O Gênesis dos Kaiju**\n**texto** normal'), '### O Gênesis dos Kaiju\n**texto** normal');
});

test('troca imagem por referência pelo arquivo exportado', () => {
  assert.equal(trocarImagens('a ![][image1] b', { image1: 'image1.png' }, 'img'), 'a ![image1](img/image1.png) b');
  assert.equal(trocarImagens('![][x]', {}, 'img'), '![][x]');
});

test('trechos acha termo sem acento e sem caixa', () => {
  const r = trechos('O Marechal Stacker Pentecost liderava a defesa.', 'pentecóst');
  assert.equal(r.length, 1);
  assert.match(r[0].trecho, /Pentecost/);
});

test('títulos vazios somem e "# ---" vira separador', () => {
  assert.equal(limparTitulos('# **A**\n# \n## ** **\n# ---\ntexto'), '# A\n\n\n---\ntexto');
});

test('acha o personagem que abre um título ou item das Equipes', () => {
  const todos = ELENCO.flatMap((e) => e.personagens);
  const nome = (t: string) => personagemNoInicio(t, todos)?.nome ?? null;
  assert.equal(nome('Doom Slayer: O comandante de campo e força imparável.'), 'Doom Slayer');
  assert.equal(nome('Saber (Artoria Pendragon): Portadora da Excalibur.'), 'Saber');
  assert.equal(nome('Sargento Primeira Classe Shino Kuribayashi, Sexo: Feminino'), 'Shino Kuribayashi');
  assert.equal(nome('Primeiro Tenente Yōji Itami, Sexo: Masculino'), 'Yōji Itami');
  assert.equal(nome('Capitão John Price: Liderança tática veterana.'), 'John Price');
  assert.equal(nome('Yue'), 'Yue');
  assert.equal(nome('Yuenglish'), null);
  assert.equal(nome('Capitão do STARS (1996–1998)'), null);
  assert.equal(slugDe('Leonhard "Leo" Saijou'), 'leonhard-leo-saijou');
  assert.equal(slugDe('Yōji Itami'), 'yoji-itami');
  assert.equal(slugDe('Vorn II (Leon)'), 'vorn-ii');
  const slugs = todos.map((p) => slugDe(p.nome));
  assert.equal(new Set(slugs).size, slugs.length, 'cada personagem tem um slug único');
});
