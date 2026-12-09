// Manhwa da Baluarte: leitor vertical (estilo webtoon) dos painéis gerados para cada arco.
// Os dados vêm de public/manhwa/indice.json, montado por ferramentas/manhwa/montar.py.
// As imagens ficam no CDN do Higgsfield; o texto (narração, falas, onomatopeias) é desenhado
// aqui por cima, para poder ser corrigido sem gerar a imagem de novo.

export interface TextoPainel {
  tipo: 'n' | 'f' | 'sfx' | 'caixa' | 'pensa' | 'grito' | 'tele';
  quem?: string;
  txt: string;
}
export interface Painel {
  id: string;
  ar: string;
  img: string | null;
  textos: TextoPainel[];
}
export interface CapManhwa {
  id: string;
  titulo: string;
  paineis: Painel[];
  prontos: number;
}
export interface ArcoManhwa {
  n: number;
  titulo: string;
  caps: CapManhwa[];
}

let indice: { arcos: ArcoManhwa[] } | null = null;

export async function carregarManhwa(base: string) {
  if (!indice) {
    const r = await fetch(`${base}manhwa/indice.json`, { cache: 'no-cache' });
    indice = r.ok ? await r.json() : { arcos: [] };
  }
  return indice!;
}

type Esc = (s: string) => string;

const proporcao = (ar: string) => ar.replace(':', ' / ');

function balao(t: TextoPainel, esc: Esc) {
  if (t.tipo === 'f' || t.tipo === 'grito' || t.tipo === 'tele') {
    return `<p class="mh-balao mh-${t.tipo}">${t.quem ? `<b>${esc(t.quem)}</b>` : ''}${esc(t.txt)}</p>`;
  }
  return `<p class="mh-${t.tipo}">${esc(t.txt)}</p>`;
}

function painel(p: Painel, esc: Esc) {
  const cima = p.textos.filter((t) => t.tipo === 'n' || t.tipo === 'caixa');
  const meio = p.textos.filter((t) => t.tipo === 'sfx');
  const baixo = p.textos.filter((t) => !cima.includes(t) && !meio.includes(t));
  const figura = p.img
    ? `<img src="${esc(p.img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
    : `<span class="mh-falta">Painel ainda não gerado</span>`;
  return `<figure class="mh-painel" id="${esc(p.id)}">
    ${cima.length ? `<div class="mh-topo">${cima.map((t) => balao(t, esc)).join('')}</div>` : ''}
    <div class="mh-quadro" style="aspect-ratio:${proporcao(p.ar)}">${figura}${meio.map((t) => balao(t, esc)).join('')}</div>
    ${baixo.length ? `<figcaption class="mh-falas">${baixo.map((t) => balao(t, esc)).join('')}</figcaption>` : ''}
  </figure>`;
}

/** Índice: todos os arcos e capítulos, com quantos painéis já têm imagem. */
export function htmlIndiceManhwa(d: { arcos: ArcoManhwa[] }, esc: Esc) {
  if (!d.arcos.length) return `<p>Nenhum arco adaptado ainda.</p>`;
  return d.arcos
    .map((a) => {
      const tot = a.caps.reduce((s, c) => s + c.paineis.length, 0);
      const ok = a.caps.reduce((s, c) => s + c.prontos, 0);
      return `<section class="mh-arco">
        <h2>Arco ${a.n} · ${esc(a.titulo)} <span>${ok} de ${tot} painéis</span></h2>
        <ol class="mh-caps">${a.caps
          .map(
            (c) => `<li><a href="#/manhwa/${a.n}/${encodeURIComponent(c.id)}"><span>${esc(c.titulo)}</span><span class="mh-conta">${
              c.prontos === c.paineis.length ? `${c.paineis.length} painéis` : `${c.prontos}/${c.paineis.length}`
            }</span></a></li>`,
          )
          .join('')}</ol>
      </section>`;
    })
    .join('');
}

/** Um capítulo em rolagem vertical, com navegação para o anterior e o próximo. */
export function htmlCapManhwa(d: { arcos: ArcoManhwa[] }, nArco: number, idCap: string, esc: Esc) {
  const arco = d.arcos.find((a) => a.n === nArco);
  const i = arco ? arco.caps.findIndex((c) => c.id === idCap) : -1;
  if (!arco || i < 0) return null;
  const cap = arco.caps[i];
  const ant = arco.caps[i - 1];
  const prox = arco.caps[i + 1];
  const nav = `<nav class="mh-nav" aria-label="Capítulos">
    ${ant ? `<a class="botao" href="#/manhwa/${nArco}/${encodeURIComponent(ant.id)}">Anterior</a>` : '<span></span>'}
    <a class="botao" href="#/manhwa">Índice</a>
    ${prox ? `<a class="botao" href="#/manhwa/${nArco}/${encodeURIComponent(prox.id)}">Próximo</a>` : '<span></span>'}
  </nav>`;
  return `<article class="mh-leitor">
    <header class="mh-cabeca"><p>Arco ${arco.n} · ${esc(arco.titulo)}</p><h1>${esc(cap.titulo)}</h1></header>
    ${cap.paineis.map((p) => painel(p, esc)).join('')}
    ${nav}
  </article>`;
}
