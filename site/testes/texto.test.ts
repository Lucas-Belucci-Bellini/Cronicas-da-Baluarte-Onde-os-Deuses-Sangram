import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { dividirCapitulos, ehCapitulo, limparTitulos, normalizar, trechos, trocarImagens } from '../src/texto.ts';

const historias = join(import.meta.dirname, '../../historias');

test('normalizar tira acento sem mudar o tamanho', () => {
  assert.equal(normalizar('Operação Céu em Âmbar'), 'operacao ceu em ambar');
  assert.equal(normalizar('Ação').length, 'Ação'.length);
});

test('reconhece títulos de capítulo', () => {
  assert.ok(ehCapitulo('## **Cap 1  Círculo de Fogo**'));
  assert.ok(ehCapitulo('# **Capítulo 3: O Fantasma no Fluxo**'));
  assert.ok(!ehCapitulo('# Capacete de combate'));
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
