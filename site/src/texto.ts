// Funções puras sobre o texto das histórias (sem DOM): usadas pelo leitor e pelos testes.

export interface Capitulo {
  titulo: string;
  markdown: string;
}

const SEM_ACENTO: Record<string, string> = {
  á: 'a', à: 'a', â: 'a', ã: 'a', ä: 'a', é: 'e', è: 'e', ê: 'e', ë: 'e',
  í: 'i', ì: 'i', î: 'i', ï: 'i', ó: 'o', ò: 'o', ô: 'o', õ: 'o', ö: 'o',
  ú: 'u', ù: 'u', û: 'u', ü: 'u', ç: 'c', ñ: 'n',
};

/**
 * Minúsculas e sem acentos, mantendo o mesmo comprimento da string
 * (cada letra acentuada vira uma letra só), para que posições continuem valendo.
 */
export function normalizar(s: string): string {
  return s.toLowerCase().replace(/[à-ÿ]/g, (c) => SEM_ACENTO[c] ?? c);
}

/** Texto de um título Markdown sem "#", "**" e escapes do Google Docs ("\!", "\."). */
export function tituloLimpo(linha: string): string {
  return linha
    .replace(/^#+\s*/, '')
    .replace(/\\([\\`*_{}[\]()#+\-.!])/g, '$1')
    .replace(/\*\*|__|\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Mesma regra de ferramentas/estatisticas: depois de "#", espaços e "*", o título
 * começa com "Cap" seguido de espaço, ponto, dígito ou "í"/"i" (Capítulo).
 */
export function ehCapitulo(linha: string): boolean {
  if (!linha.startsWith('#')) return false;
  // Emojis/símbolos antes do título ("## **📜 Capítulo 9") também valem.
  const resto = linha.replace(/^[#\s*]+/, '').replace(/^[^\p{L}\p{N}]+/u, '');
  // "Cap 1", "Cap. 2", "Capítulo 3", "CAPÍTULO 4" — mas não "Capitão", "Capital"...
  return /^cap(?:[íi]tulo)?(?=[\s.:\d]|$)/i.test(resto);
}

/**
 * Divide uma parte em capítulos. O texto antes do primeiro capítulo (o título do arco)
 * fica junto do primeiro capítulo, então nada é descartado: juntar os `markdown`
 * na ordem devolve exatamente a entrada.
 */
export function dividirCapitulos(markdown: string, tituloPadrao: string): Capitulo[] {
  const linhas = markdown.split('\n');
  const inicios: number[] = [];
  linhas.forEach((linha, i) => {
    if (ehCapitulo(linha)) inicios.push(i);
  });
  // Um título de capítulo sem texto até o próximo (título repetido) junta com o seguinte.
  const uteis = inicios.filter((ini, k) => {
    const prox = inicios[k + 1] ?? linhas.length;
    return linhas.slice(ini + 1, prox).some((l) => l.trim() !== '' && !l.startsWith('#'));
  });
  if (uteis.length === 0) return [{ titulo: tituloPadrao, markdown }];

  const cortes = [0, ...uteis.slice(1)];
  return cortes.map((ini, k) => {
    const fim = cortes[k + 1] ?? linhas.length;
    const pedaco = linhas.slice(ini, fim).join('\n');
    const titulo = tituloLimpo(linhas[uteis[k]]);
    // Todos os pedaços menos o último terminavam com "\n" no texto original.
    return {
      titulo: titulo || tituloPadrao,
      markdown: k < cortes.length - 1 ? pedaco + '\n' : pedaco,
    };
  });
}

/**
 * Só para exibir: em títulos ("#"), tira os "**" que o Google Docs exporta com espaço
 * dentro ("** O Gênesis**") e que o Markdown não entende. O arquivo não é alterado.
 */
export function limparTitulos(markdown: string): string {
  return markdown
    // "# ---" (separador escrito como título) vira separador de cena de verdade.
    .replace(/^#{1,6}[ \t]*(?:\*\*)?[ \t]*-{3,}[ \t]*(?:\*\*)?[ \t]*$/gm, '---')
    // Títulos vazios ("# ", "# ** **") só abriam buracos no texto.
    .replace(/^#{1,6}[ \t]*(?:\*\*[ \t]*)*$/gm, '')
    .replace(/^(#{1,6}[ \t]+)(.*)$/gm, (_l, marca: string, resto: string) => marca + resto.replace(/\*\*/g, '').trim());
}

/** Troca `![][image1]` (imagem por referência do Google Docs) pelo arquivo exportado. */
export function trocarImagens(markdown: string, mapa: Record<string, string>, base: string): string {
  return markdown.replace(/!\[([^\]]*)\]\[([^\]]+)\]/g, (todo, alt: string, ref: string) =>
    mapa[ref] ? `![${alt || ref}](${base}/${mapa[ref]})` : todo,
  );
}

export interface TituloCapitulo {
  numero: string | null;
  nome: string;
  completo: string;
}

/** "Cap 1  Círculo de Fogo" / "Capítulo 3: X" / "Capítulo 18 — X" -> número e nome. */
export function separarTitulo(titulo: string): TituloCapitulo {
  const t = titulo.replace(/\s+/g, ' ').trim();
  const m = t.replace(/^[^\p{L}\p{N}]+/u, '').match(/^(?:Cap(?:[íi]tulo)?\.?)\s*(\d+)\s*(?:[:\-–—.]\s*)?(.*)$/i);
  if (m) {
    const nome = m[2].trim();
    return {
      numero: m[1],
      nome: nome || `Capítulo ${m[1]}`,
      completo: nome ? `Capítulo ${m[1]} — ${nome}` : `Capítulo ${m[1]}`,
    };
  }
  return { numero: null, nome: t, completo: t };
}

/** Partes de apoio (registros, referências, abertura) aparecem mais discretas no índice. */
export function ehExtra(titulo: string): boolean {
  return /registro de continuidade|refer[eê]ncias|^abertura|imagens/i.test(titulo);
}

const chave = (s: string) => normalizar(tituloLimpo(s)).replace(/[^a-z0-9]/g, '');

/**
 * Só para exibir: tira do começo do capítulo os títulos que já aparecem no cabeçalho
 * da página (o nome do arco e o do capítulo), para não ler o mesmo título três vezes.
 * Para no primeiro parágrafo ou título diferente. O arquivo não é alterado.
 */
export function tirarTitulosDoTopo(markdown: string, titulos: string[]): string {
  const alvos = new Set(titulos.map(chave).filter(Boolean));
  const linhas = markdown.split('\n');
  let i = 0;
  while (i < linhas.length) {
    const l = linhas[i].trim();
    if (l === '') { i++; continue; }
    if (/^#{1,6}\s/.test(l) && alvos.has(chave(l))) { i++; continue; }
    break;
  }
  return linhas.slice(i).join('\n');
}

/** Mesma regra do contador em Assembly/WebAssembly: palavra = bytes sem espaço ASCII. */
export function contarPalavras(texto: string): number {
  const m = texto.match(/[^ \t\n\v\f\r]+/g);
  return m ? m.length : 0;
}

export interface Trecho {
  pos: number;
  trecho: string;
}

/** Trechos ao redor de cada ocorrência do termo (busca sem acento e sem caixa). */
export function trechos(texto: string, termo: string, limite = 50, raio = 70): Trecho[] {
  const alvo = normalizar(termo.trim());
  if (alvo.length < 2) return [];
  const plano = normalizar(texto);
  const achados: Trecho[] = [];
  let i = plano.indexOf(alvo);
  while (i !== -1 && achados.length < limite) {
    const ini = Math.max(0, i - raio);
    const fim = Math.min(texto.length, i + alvo.length + raio);
    const meio = texto.slice(ini, fim).replace(/[#*>\\]/g, '').replace(/\s+/g, ' ');
    achados.push({ pos: i, trecho: (ini > 0 ? '…' : '') + meio + (fim < texto.length ? '…' : '') });
    i = plano.indexOf(alvo, i + alvo.length);
  }
  return achados;
}
