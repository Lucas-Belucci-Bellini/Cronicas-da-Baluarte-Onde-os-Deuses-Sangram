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
  const resto = linha.replace(/^[#\s*]+/, '');
  return /^(Cap|CAP)([\s.\dÍíIi]|$)/.test(resto);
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
  return markdown.replace(/^(#{1,6}[ \t]+)(.*)$/gm, (_l, marca: string, resto: string) =>
    marca + resto.replace(/\*\*/g, '').trim(),
  );
}

/** Troca `![][image1]` (imagem por referência do Google Docs) pelo arquivo exportado. */
export function trocarImagens(markdown: string, mapa: Record<string, string>, base: string): string {
  return markdown.replace(/!\[([^\]]*)\]\[([^\]]+)\]/g, (todo, alt: string, ref: string) =>
    mapa[ref] ? `![${alt || ref}](${base}/${mapa[ref]})` : todo,
  );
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
