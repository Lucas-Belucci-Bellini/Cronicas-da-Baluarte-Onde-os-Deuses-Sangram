// Manhwa da Baluarte: leitor vertical (estilo webtoon) dos painéis gerados para cada arco.
// Os dados vêm de public/manhwa/indice.json, montado por ferramentas/manhwa/montar.py.
// As imagens ficam no CDN do Higgsfield; o texto (narração, falas, onomatopeias) é desenhado
// aqui por cima, para poder ser corrigido sem gerar a imagem de novo.

export interface TextoPainel {
  tipo: 'n' | 'f' | 'sfx' | 'caixa' | 'pensa' | 'grito' | 'tele';
  quem?: string;
  txt: string;
  /** Posição sobre a imagem, em % do quadro: [esquerda, topo, largura, altura]. Serve para cobrir texto
   *  que veio desenhado na imagem (ex.: em coreano) sem mexer no arquivo original. */
  pos?: [number, number, number, number];
}
export interface Painel {
  id: string;
  ar: string;
  img: string | null;
  /** Motivo de o painel existir mas ficar fora da leitura (só o texto aparece). */
  fora?: string;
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

export interface TesteManhwa {
  arco: number;
  id: string;
  titulo: string;
  nota: string;
  paineis: Painel[];
}
export interface IndiceManhwa {
  arcos: ArcoManhwa[];
  testes?: TesteManhwa[];
}

let indice: IndiceManhwa | null = null;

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

function sobre(t: TextoPainel, esc: Esc) {
  const [x, y, w, h] = t.pos!;
  const quem = t.quem ? `<b>${esc(t.quem)}</b>` : '';
  return `<p class="mh-sobre mh-sobre-${t.tipo}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%">${quem}${esc(t.txt)}</p>`;
}

function painel(p: Painel, esc: Esc) {
  const livres = p.textos.filter((t) => !t.pos);
  const fixos = p.textos.filter((t) => t.pos);
  if (!p.img && p.fora) {
    return `<figure class="mh-painel mh-so-texto" id="${esc(p.id)}">
      <div class="mh-topo">${livres.map((t) => balao(t, esc)).join('')}</div>
    </figure>`;
  }
  const cima = livres.filter((t) => t.tipo === 'n' || t.tipo === 'caixa');
  const meio = livres.filter((t) => t.tipo === 'sfx');
  const baixo = livres.filter((t) => !cima.includes(t) && !meio.includes(t));
  const figura = p.img
    ? `<img src="${esc(p.img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
    : `<span class="mh-falta">Painel ainda não gerado</span>`;
  return `<figure class="mh-painel" id="${esc(p.id)}">
    ${cima.length ? `<div class="mh-topo">${cima.map((t) => balao(t, esc)).join('')}</div>` : ''}
    <div class="mh-quadro" style="aspect-ratio:${proporcao(p.ar)}">${figura}${meio.map((t) => balao(t, esc)).join('')}${fixos.map((t) => sobre(t, esc)).join('')}</div>
    ${baixo.length ? `<figcaption class="mh-falas">${baixo.map((t) => balao(t, esc)).join('')}</figcaption>` : ''}
  </figure>`;
}

/** Índice: todos os arcos e capítulos, com quantos painéis já têm imagem. */
export function htmlIndiceManhwa(d: IndiceManhwa, esc: Esc) {
  if (!d.arcos.length) return `<p>Nenhum arco adaptado ainda.</p>`;
  const testes = (d.testes ?? [])
    .map((t) => `<p><a class="botao" href="#/manhwa/teste/${t.arco}-${encodeURIComponent(t.id)}">${esc(t.titulo)}</a></p>`)
    .join('');
  return testes + d.arcos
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
export function htmlCapManhwa(d: IndiceManhwa, nArco: number, idCap: string, esc: Esc) {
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

/** Página de teste: só painéis que já existem, com o texto copiado do capítulo original. */
export function htmlTesteManhwa(d: IndiceManhwa, chave: string, esc: Esc) {
  const t = (d.testes ?? []).find((x) => `${x.arco}-${x.id}` === chave);
  if (!t) return null;
  return `<article class="mh-leitor">
    <header class="mh-cabeca"><p>Arco ${t.arco} · teste de montagem</p><h1>${esc(t.titulo)}</h1>
    ${t.nota ? `<p class="mh-nota">${esc(t.nota)}</p>` : ''}</header>
    ${t.paineis.map((p) => painel(p, esc)).join('')}
    <nav class="mh-nav" aria-label="Manhwa"><span></span><a class="botao" href="#/manhwa">Índice</a><span></span></nav>
  </article>`;
}
