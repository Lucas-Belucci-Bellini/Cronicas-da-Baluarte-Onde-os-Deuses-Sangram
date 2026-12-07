import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { contarPalavras, dividirCapitulos, ehCapitulo, ehExtra, limparTitulos, normalizar, separarTitulo, tirarTitulosDoTopo, trechos, trocarImagens } from '../src/texto.ts';
import { extrairArsenal } from '../src/arsenal.ts';
import { grupoDe, montarGaragem } from '../src/garagem.ts';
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
  // Emoji antes do título (arco 03): "## **📜 Capítulo 9: ..." também é capítulo.
  assert.ok(ehCapitulo('## **📜 Capítulo 9: A Convergência Cósmica e o Efeito Esponja**'));
  assert.ok(!ehCapitulo('### **🏙️ Os Novos Vizinhos**'));
  assert.equal(separarTitulo('📜 Capítulo 9: A Convergência').completo, 'Capítulo 9 — A Convergência');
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

test('arsenal: tira os itens do texto da nave', () => {
  const md = [
    '# **3\\. Divisão de Colossos**',
    '## **3.1 Hangar**',
    '* **Gipsy Danger: Reator Argent.**  ',
    '* **50 Classe Warhound: reconhecimento.**',
    '## **9.1 Transporte Tático (UH-60 Black Hawk)**',
    '# **9\\. Asas Rotativas**',
    '## **9.1 Transporte Tático (UH-60 Black Hawk)**',
    '* **Quantidade: 400 unidades.**',
    '* **Função: MedEvac.**',
  ].join('\n');
  const s = extrairArsenal(md);
  assert.deepEqual(s.map((x) => x.numero), [3, 9]);
  assert.deepEqual(s[0].grupos[0].itens.map((i) => [i.nome, i.qtd]), [['Gipsy Danger', null], ['Classe Warhound', '50']]);
  assert.deepEqual(s[1].grupos[0].itens.map((i) => [i.nome, i.qtd, i.desc]), [['UH-60 Black Hawk', '400', 'MedEvac.']]);
  const real = extrairArsenal(readFileSync(join(import.meta.dirname, '../../historias/equipes-da-baluarte/01-nave-de-transporte.md'), 'utf8'));
  const nomes = real.flatMap((x) => x.grupos.flatMap((g) => g.itens.map((i) => i.nome)));
  for (const n of ['DEUS IRAE (160 metros)', 'D77-TC Pelicans', 'M808 Scorpion', 'BT-7274', 'Godzilla']) assert.ok(nomes.includes(n), n);
  const itens = real.flatMap((x) => x.grupos.flatMap((g) => g.itens));
  const god = itens.find((i) => i.nome === 'God Arcs Adaptativas (New-Type)')!;
  assert.equal(god.qtd, '5.000');
  assert.match(god.desc, /^Estas armas/, 'a quantidade sai da frase sem cortar a descrição no meio');
  const lazer = itens.find((i) => i.nome === 'Lazer e Cultura')!;
  assert.deepEqual(lazer.detalhes.map(([k]) => k), ['O Coliseu Virtual', 'Distrito Comercial'], 'bullets recuados viram detalhes do item de cima');
  assert.ok(!nomes.includes('O Coliseu Virtual'));
  assert.ok(itens.every((i) => i.desc || !i.detalhes.length), 'nenhum cartão com detalhes fica sem descrição');
});

test('garagem: agrupa os veículos do GTA Online e junta fotos e armamento', () => {
  assert.equal(grupoDe('TM-02 Khanjali', ['militar (tanque)']), 'militares');
  assert.equal(grupoDe('Akula', ['helicóptero de ataque furtivo']), 'aeronaves');
  assert.equal(grupoDe('Vapid Dominator Futuraço', ['carro de arena']), 'arena');
  assert.equal(grupoDe('Pegassi Oppressor Mk II', ['moto voadora']), 'motos');
  const g = montarGaragem(
    [
      { nome: 'Pegassi Zentorno', tipos: ['supercarro'], identificacao: 'confirmado (tela do jogo)', onde: ['garagem (a identificar)'] },
      { nome: 'TM-02 Khanjali', tipos: ['militar (tanque)'], identificacao: 'provável', onde: ['Instalação (Facility)'] },
      { nome: 'sedã escuro (a identificar)', tipos: ['sedã'], identificacao: 'a identificar' },
    ],
    { 'Pegassi Zentorno': ['pegassi-zentorno-1.webp'] },
  );
  assert.deepEqual(g.map((v) => v.nome), ['TM-02 Khanjali', 'Pegassi Zentorno'], 'militares primeiro; sem nome fica de fora');
  assert.ok(g[0].itens.some((i) => /railgun/.test(i)));
  assert.equal(g[0].confirmado, false);
  assert.deepEqual(g[1].onde, [], '"garagem (a identificar)" não aparece');
  assert.deepEqual(g[1].fotos, ['pegassi-zentorno-1.webp']);
});
