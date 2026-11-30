// Ponte TypeScript ↔ contador.wasm (WebAssembly escrito à mão em wasm/contador.wat).
// Se o navegador não carregar o módulo, as mesmas contas são feitas em JavaScript.

interface Exportes {
  memoria: WebAssembly.Memory;
  contar_palavras(ptr: number, len: number): number;
  contar_ocorrencias(ptr: number, len: number, agulha: number, alen: number): number;
}

export type Motor = 'wasm' | 'js';

const codificador = new TextEncoder();
let carregando: Promise<Exportes | null> | null = null;

function carregar(): Promise<Exportes | null> {
  carregando ??= (async () => {
    try {
      const resposta = await fetch(`${import.meta.env.BASE_URL}contador.wasm`);
      const bytes = await resposta.arrayBuffer();
      const { instance } = await WebAssembly.instantiate(bytes);
      return instance.exports as unknown as Exportes;
    } catch {
      return null;
    }
  })();
  return carregando;
}

/** Copia os blocos de bytes para a memória do módulo (crescendo se preciso). */
function escrever(ex: Exportes, blocos: Uint8Array[]): number[] {
  const total = blocos.reduce((s, b) => s + b.length, 0);
  const faltam = Math.ceil((total - ex.memoria.buffer.byteLength) / 65536);
  if (faltam > 0) ex.memoria.grow(faltam);
  const memoria = new Uint8Array(ex.memoria.buffer);
  const posicoes: number[] = [];
  let p = 0;
  for (const b of blocos) {
    memoria.set(b, p);
    posicoes.push(p);
    p += b.length;
  }
  return posicoes;
}

function palavrasJs(bytes: Uint8Array): number {
  let total = 0;
  let dentro = false;
  for (const c of bytes) {
    const espaco = c === 32 || (c >= 9 && c <= 13);
    if (espaco) dentro = false;
    else if (!dentro) {
      total++;
      dentro = true;
    }
  }
  return total;
}

export async function contarPalavras(texto: string): Promise<{ valor: number; motor: Motor }> {
  const bytes = codificador.encode(texto);
  const ex = await carregar();
  if (!ex) return { valor: palavrasJs(bytes), motor: 'js' };
  const [p] = escrever(ex, [bytes]);
  return { valor: ex.contar_palavras(p, bytes.length), motor: 'wasm' };
}

/** Quantas vezes `agulha` aparece em `texto` (os dois já normalizados pelo chamador). */
export async function contarOcorrencias(texto: string, agulha: string): Promise<{ valor: number; motor: Motor }> {
  const t = codificador.encode(texto);
  const a = codificador.encode(agulha);
  const ex = await carregar();
  if (!ex) {
    let n = 0;
    for (let i = texto.indexOf(agulha); agulha && i !== -1; i = texto.indexOf(agulha, i + agulha.length)) n++;
    return { valor: n, motor: 'js' };
  }
  const [pt, pa] = escrever(ex, [t, a]);
  return { valor: ex.contar_ocorrencias(pt, t.length, pa, a.length), motor: 'wasm' };
}
