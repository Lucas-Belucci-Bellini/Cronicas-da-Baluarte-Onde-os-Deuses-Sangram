// Arsenal da Baluarte: lê o texto da nave (historias/equipes-da-baluarte/01-nave-de-transporte.md)
// e separa os itens (Jaegers, naves, tanques, armas...) por seção. Roda no build
// (scripts/preparar.ts grava public/dados/arsenal.json) e nos testes. Não altera o texto.

export interface Item {
  nome: string;
  qtd: string | null;
  desc: string;
  detalhes: [string, string][];
}
export interface Grupo {
  titulo: string;
  itens: Item[];
}
export interface Secao {
  numero: number;
  titulo: string;
  grupos: Grupo[];
}

// Rótulos que descrevem um item, não são um item ("Quantidade: 250 unidades").
const CAMPO =
  /^(quantidade|fun[cç][aã]o|uso|modelo|armamento|capacidade|capacidade total|tecnologia( baluarte| integrada)?|configura[cç][aã]o( baluarte)?|sistemas?( de [a-zçãé ]+)?|especifica[cç][oõ]es.*|piloto|comando|localiza[cç][aã]o|variantes?|variante [a-z]+|blindagem|motor(iza[cç][aã]o)?|velocidade|tripula[cç][aã]o|alcance|propuls[aã]o|energia|prote[cç][aã]o|defesa|estrutura|dimens[oõ]es|tamanho|altura|peso|habitat|seguran[cç]a|acesso|opera[cç][aã]o|manuten[cç][aã]o|log[ií]stica|status|observa[cç][aã]o|nota|destaque|diferencial|reserva|unidades de elite.*|t[ií]t[aã]s d[ae] .*|modelos principais|anti-material|longo alcance|dieta|conten[cç][aã]o|clima|sustenta[cç][aã]o|equipamento|popula[cç][aã]o|perfil|infraestrutura|processo|integra[cç][aã]o( t[eé]cnica)?|ambiente|acionamento|supervis[aã]o|desenvolvimento|fonte de energia|comandantes presentes|protocolo de emerg[eê]ncia|defesa interna|suporte de vida m[ií]stico|controle de danos|o cetro de destrui[cç][aã]o)$/i;

const limpar = (s: string) =>
  s
    .replace(/\\([\\`*_{}[\]()#+\-.!$])/g, '$1')
    .replace(/\$([^$]*)\$/g, '$1')
    .replace(/\*\*|__|\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** "250 Lockheed Martin F-22 Raptor" -> qtd "250", nome "Lockheed Martin F-22 Raptor". */
function separarQtd(rotulo: string): { nome: string; qtd: string | null } {
  const m = rotulo.match(/^(\d[\d.]*)\s+(.+)$/);
  if (m && !/^\d+\s*(mm|m|km|x\d)\b/i.test(rotulo)) return { nome: m[2], qtd: m[1] };
  const p = rotulo.match(/^(.+?)\s*\((\d[\d.]*) unidades\)$/i);
  if (p) return { nome: p[1], qtd: p[2] };
  return { nome: rotulo, qtd: null };
}

const qtdDoTexto = (t: string) => t.match(/^(\d[\d.]*)\s+unidades\b/i)?.[1] ?? null;

/** Nome do item quando a subseção inteira é um item: "(UH-60 Black Hawk)" ou o próprio título. */
function nomeDaSubsecao(titulo: string) {
  const par = [...titulo.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]).filter((x) => /\d|[A-Z]{2}|Little Bird/.test(x) && x.length < 40);
  if (par.length) return par[par.length - 1];
  const dois = titulo.split(/:\s+/);
  return dois[dois.length - 1].replace(/\s*\([^)]*\)/g, '').trim();
}

export function extrairArsenal(markdown: string, primeiraSecao = 3): Secao[] {
  const secoes: Secao[] = [];
  let secao: Secao | null = null;
  let grupo: Grupo | null = null;
  let bullets: [string, string][] = [];
  let soltos: string[] = [];

  const fecharGrupo = () => {
    if (!secao || !grupo) return;
    const campos = bullets.filter(([k]) => CAMPO.test(k));
    const temQtd = campos.some(([k]) => /^quantidade$/i.test(k));
    if (temQtd || (bullets.length && campos.length === bullets.length)) {
      // A subseção inteira descreve um item só (ex.: "9.1 ... (UH-60 Black Hawk)").
      const q = bullets.find(([k]) => /^quantidade$/i.test(k));
      const nomeModelo = bullets.find(([k]) => /^modelo$/i.test(k))?.[1];
      grupo.itens.push({
        nome: nomeModelo && nomeModelo.length < 50 ? nomeModelo.replace(/\.$/, '') : nomeDaSubsecao(grupo.titulo),
        qtd: q ? (q[1].match(/\d[\d.]*/)?.[0] ?? null) : null,
        desc: bullets.find(([k]) => /^fun[cç][aã]o|^uso$/i.test(k))?.[1] ?? soltos[0] ?? '',
        detalhes: bullets.filter(([k]) => !/^quantidade$|^modelo$|^fun[cç][aã]o$|^uso$/i.test(k)),
      });
      const it = grupo.itens[grupo.itens.length - 1];
      // Sem "Função": o primeiro campo vira a descrição ("Sustentação: ...").
      if (!it.desc && it.detalhes.length) it.desc = it.detalhes.shift()![1];
    } else {
      let ultimo: Item | null = null;
      for (const [k, v] of bullets) {
        if (CAMPO.test(k) && ultimo) {
          ultimo.detalhes.push([k, v]);
          continue;
        }
        if (CAMPO.test(k)) continue;
        const { nome, qtd } = separarQtd(k);
        ultimo = { nome, qtd: qtd ?? qtdDoTexto(v), desc: v.replace(/^\d[\d.]*\s+unidades\.?\s*/i, ''), detalhes: [] };
        grupo.itens.push(ultimo);
      }
    }
    if (grupo.itens.length) secao.grupos.push(grupo);
    grupo = null;
    bullets = [];
    soltos = [];
  };

  for (const linha of markdown.split('\n')) {
    const t = limpar(linha.replace(/^#+/, ''));
    if (/^#/.test(linha)) {
      const sub = t.match(/^(\d+)\.(\d+)\s+(.+)$/);
      const sec = !sub && t.match(/^(\d+)\.\s+(.+)$/);
      if (sec) {
        fecharGrupo();
        const n = Number(sec[1]);
        secao = n >= primeiraSecao && !secoes.some((s) => s.numero === n) ? { numero: n, titulo: sec[2], grupos: [] } : null;
        if (secao) secoes.push(secao);
        continue;
      }
      if (sub && secao && Number(sub[1]) === secao.numero) {
        fecharGrupo();
        grupo = { titulo: sub[3], itens: [] };
        continue;
      }
      // Um título fora do padrão (ex.: "Estrutura de Lançamento") encerra a subseção.
      if (t) fecharGrupo();
      continue;
    }
    if (!grupo) continue;
    const b = linha.match(/^\s*[*-]\s+(.+)$/);
    if (b) {
      const texto = limpar(b[1]);
      const m = texto.match(/^([^:]{2,80}?):\s*(.*)$/);
      if (m) bullets.push([m[1].trim(), m[2].trim()]);
      else soltos.push(texto);
    } else if (t && !bullets.length) soltos.push(t);
  }
  fecharGrupo();
  return secoes.filter((s) => s.grupos.length);
}
