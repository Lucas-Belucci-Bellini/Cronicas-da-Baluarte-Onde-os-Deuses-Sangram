import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { contarOcorrencias, contarPalavras } from './contador.ts';
import { dividirCapitulos, limparTitulos, normalizar, trechos, trocarImagens, type Capitulo } from './texto.ts';
import './estilo.css';

// ---------- Tipos dos dados gerados no build ----------

interface ParteCatalogo {
  arquivo: string;
  titulo: string;
  bytes: number;
  linhas: number;
  linha_inicial: number;
  sha256: string;
}
interface HistoriaCatalogo {
  id: string;
  titulo: string;
  original: string;
  bytes: number;
  linhas: number;
  sha256: string;
  partes: ParteCatalogo[];
  partesOcultas: string[];
}
interface Catalogo {
  historias: HistoriaCatalogo[];
  verificacao: {
    quando: string;
    por: string;
    historias: { id: string; ok: boolean; bytes: number; sha256: string; partes: number }[];
  };
}
interface ContagemParte {
  palavras: number;
  caracteres: number;
  linhas: number;
  titulos: number;
  capitulos: number;
  minutos: number;
}
interface Estatisticas {
  gerado_por: string;
  palavras_total: number;
  historias: Record<string, { total: ContagemParte; partes: Record<string, ContagemParte> }>;
}

// ---------- Estado ----------

const BASE = import.meta.env.BASE_URL;
const app = document.querySelector<HTMLElement>('#app')!;
let catalogo: Catalogo;
let estatisticas: Estatisticas | null = null;
const imagens = new Map<string, Record<string, string>>();
const cacheTexto = new Map<string, string>();

const guardar = {
  ler<T>(chave: string, padrao: T): T {
    try {
      const v = localStorage.getItem(`baluarte:${chave}`);
      return v === null ? padrao : (JSON.parse(v) as T);
    } catch {
      return padrao;
    }
  },
  gravar(chave: string, valor: unknown) {
    try {
      localStorage.setItem(`baluarte:${chave}`, JSON.stringify(valor));
    } catch {
      /* navegação privada: segue sem lembrar */
    }
  },
};

type Tema = 'noite' | 'sepia' | 'dia';
const prefs = guardar.ler('prefs', { fonte: 19, tema: 'noite' as Tema });
interface Marcador {
  historia: string;
  arquivo: string;
  capitulo: number;
  rolagem: number;
}
let ultimo = guardar.ler<Marcador | null>('ultimo', null);

// ---------- Utilitários ----------

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fmt = (n: number) => n.toLocaleString('pt-BR');
const mb = (b: number) => `${(b / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
const duracao = (min: number) =>
  min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
const historia = (id: string) => catalogo.historias.find((h) => h.id === id);

function aplicarPrefs() {
  document.documentElement.dataset.tema = prefs.tema;
  document.documentElement.style.setProperty('--fonte-leitura', `${prefs.fonte}px`);
  guardar.gravar('prefs', prefs);
}

async function texto(h: HistoriaCatalogo, arquivo: string): Promise<string> {
  const chave = `${h.id}/${arquivo}`;
  let t = cacheTexto.get(chave);
  if (t === undefined) {
    const r = await fetch(`${BASE}historias/${h.id}/${encodeURIComponent(arquivo)}`);
    if (!r.ok) throw new Error(`não achei ${chave}`);
    t = await r.text();
    cacheTexto.set(chave, t);
  }
  return t;
}

async function mapaImagens(id: string): Promise<Record<string, string>> {
  if (!imagens.has(id)) {
    let mapa: Record<string, string> = {};
    try {
      const r = await fetch(`${BASE}imagens/${id}/imagens.json`);
      if (r.ok) mapa = await r.json();
    } catch {
      /* sem imagens exportadas */
    }
    imagens.set(id, mapa);
  }
  return imagens.get(id)!;
}

function renderMarkdown(md: string): string {
  return DOMPurify.sanitize(marked.parse(limparTitulos(md), { async: false, gfm: true, breaks: false }) as string);
}

// ---------- Moldura ----------

function moldura(conteudo: string, opcoes: { busca?: string; historiaId?: string } = {}) {
  const alvoBusca = opcoes.historiaId ?? ultimo?.historia ?? catalogo.historias[0].id;
  app.innerHTML = `
    <a class="pular" href="#conteudo">Pular para o conteúdo</a>
    <header class="topo">
      <a class="marca" href="#/">
        <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z"/><path d="M9 12l2 2 4-4"/></svg>
        <span>Biblioteca Baluarte</span>
      </a>
      <form class="busca" role="search" data-historia="${esc(alvoBusca)}">
        <label class="so-leitor" for="campo-busca">Buscar em ${esc(historia(alvoBusca)?.titulo ?? '')}</label>
        <input id="campo-busca" type="search" name="q" minlength="2" placeholder="Buscar personagem, lugar, frase…" value="${esc(opcoes.busca ?? '')}">
      </form>
      <div class="controles">
        <button type="button" data-acao="menor" aria-label="Diminuir a letra">A−</button>
        <button type="button" data-acao="maior" aria-label="Aumentar a letra">A+</button>
        <button type="button" data-acao="tema" aria-label="Trocar tema (agora: ${prefs.tema})">${prefs.tema === 'noite' ? '☾' : prefs.tema === 'sepia' ? '❦' : '☀'}</button>
      </div>
    </header>
    <div class="barra-progresso" aria-hidden="true"><div></div></div>
    <main id="conteudo" tabindex="-1">${conteudo}</main>
    <footer class="rodape">
      <a href="#/integridade">Integridade: ${catalogo.verificacao.historias.every((v) => v.ok) ? 'nenhum conteúdo perdido' : 'ATENÇÃO, verificar'}</a>
      <span>TypeScript · WebAssembly · Rust · C++ · Assembly x86-64</span>
    </footer>`;

  app.querySelector('form.busca')!.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.currentTarget as HTMLFormElement;
    const q = (new FormData(f).get('q') as string).trim();
    if (q.length >= 2) location.hash = `#/busca/${f.dataset.historia}/${encodeURIComponent(q)}`;
  });
  app.querySelectorAll<HTMLButtonElement>('[data-acao]').forEach((b) =>
    b.addEventListener('click', () => {
      const a = b.dataset.acao;
      if (a === 'menor') prefs.fonte = Math.max(14, prefs.fonte - 1);
      if (a === 'maior') prefs.fonte = Math.min(28, prefs.fonte + 1);
      if (a === 'tema') prefs.tema = prefs.tema === 'noite' ? 'sepia' : prefs.tema === 'sepia' ? 'dia' : 'noite';
      aplicarPrefs();
      if (a === 'tema') {
        b.textContent = prefs.tema === 'noite' ? '☾' : prefs.tema === 'sepia' ? '❦' : '☀';
        b.setAttribute('aria-label', `Trocar tema (agora: ${prefs.tema})`);
      }
    }),
  );
}

// ---------- Páginas ----------

function paginaInicio() {
  const cartoes = catalogo.historias
    .map((h) => {
      const e = estatisticas?.historias[h.id]?.total;
      const meta = e
        ? `${fmt(e.palavras)} palavras · ≈ ${duracao(e.minutos)} de leitura`
        : `${mb(h.bytes)} de texto`;
      return `
      <li class="cartao">
        <a href="#/h/${h.id}">
          <span class="cartao-titulo">${esc(h.titulo)}</span>
          <span class="cartao-meta">${h.partes.length} ${h.partes.length === 1 ? 'parte' : 'partes'} · ${meta}</span>
        </a>
      </li>`;
    })
    .join('');

  const continuar =
    ultimo && historia(ultimo.historia)
      ? (() => {
          const h = historia(ultimo!.historia)!;
          const p = h.partes.find((x) => x.arquivo === ultimo!.arquivo);
          return p
            ? `<a class="botao principal" href="#/l/${h.id}/${encodeURIComponent(p.arquivo)}/${ultimo!.capitulo}">Continuar: ${esc(p.titulo)}, capítulo ${ultimo!.capitulo + 1}</a>`
            : '';
        })()
      : '';

  moldura(`
    <section class="inicio">
      <h1>Biblioteca Baluarte</h1>
      <p class="sub">As fanfics de crossover da Baluarte, separadas por história e por arco, para ler no navegador.</p>
      ${continuar}
      <ul class="cartoes">${cartoes}</ul>
      ${estatisticas ? `<p class="nota">${fmt(estatisticas.palavras_total)} palavras no total, contadas em Assembly x86-64 a partir do C++.</p>` : ''}
    </section>`);
}

function paginaHistoria(id: string) {
  const h = historia(id);
  if (!h) return paginaNaoAchada();
  const e = estatisticas?.historias[id];
  const itens = h.partes
    .map((p, i) => {
      const c = e?.partes[p.arquivo];
      const lido = ultimo?.historia === id && ultimo.arquivo === p.arquivo;
      return `<li>
        <a href="#/l/${id}/${encodeURIComponent(p.arquivo)}/0" ${lido ? 'aria-current="true"' : ''}>
          <span class="num">${String(i + 1).padStart(2, '0')}</span>
          <span class="nome">${esc(p.titulo)}</span>
          <span class="info">${c ? `${c.capitulos || '—'} cap. · ≈ ${duracao(c.minutos)}` : mb(p.bytes)}</span>
        </a></li>`;
    })
    .join('');
  moldura(
    `<section class="indice">
      <nav class="trilha" aria-label="Você está em"><a href="#/">Início</a> › <span>${esc(h.titulo)}</span></nav>
      <h1>${esc(h.titulo)}</h1>
      <p class="sub">${h.partes.length} ${h.partes.length === 1 ? 'parte' : 'partes'}${e ? ` · ${fmt(e.total.palavras)} palavras · ≈ ${duracao(e.total.minutos)}` : ''}</p>
      <ol class="lista-partes">${itens}</ol>
    </section>`,
    { historiaId: id },
  );
}

async function paginaLeitura(id: string, arquivo: string, capituloPedido: number) {
  const h = historia(id);
  const parte = h?.partes.find((p) => p.arquivo === arquivo);
  if (!h || !parte) return paginaNaoAchada();
  moldura(`<p class="carregando">Abrindo ${esc(parte.titulo)}…</p>`, { historiaId: id });

  let md = await texto(h, arquivo);
  const mapa = await mapaImagens(id);
  if (Object.keys(mapa).length) md = trocarImagens(md, mapa, `${BASE}imagens/${id}`);
  const capitulos: Capitulo[] = dividirCapitulos(md, parte.titulo);
  const c = Math.min(Math.max(0, capituloPedido), capitulos.length - 1);
  const atual = capitulos[c];
  const iParte = h.partes.indexOf(parte);

  const link = (arq: string, cap: number) => `#/l/${id}/${encodeURIComponent(arq)}/${cap}`;
  const anterior =
    c > 0
      ? `<a class="botao" href="${link(arquivo, c - 1)}">← ${esc(capitulos[c - 1].titulo)}</a>`
      : iParte > 0
        ? `<a class="botao" href="${link(h.partes[iParte - 1].arquivo, 9999)}">← ${esc(h.partes[iParte - 1].titulo)}</a>`
        : '<span></span>';
  const proximo =
    c < capitulos.length - 1
      ? `<a class="botao principal" href="${link(arquivo, c + 1)}">${esc(capitulos[c + 1].titulo)} →</a>`
      : iParte < h.partes.length - 1
        ? `<a class="botao principal" href="${link(h.partes[iParte + 1].arquivo, 0)}">Próximo arco: ${esc(h.partes[iParte + 1].titulo)} →</a>`
        : '<span class="fim">Fim do que foi escrito até agora.</span>';

  const opcoes = capitulos
    .map((cap, i) => `<option value="${i}" ${i === c ? 'selected' : ''}>${i + 1}. ${esc(cap.titulo.slice(0, 90))}</option>`)
    .join('');
  const lateral = h.partes
    .map(
      (p, i) =>
        `<li><a href="${link(p.arquivo, 0)}" ${p.arquivo === arquivo ? 'aria-current="page"' : ''}><span class="num">${String(i + 1).padStart(2, '0')}</span>${esc(p.titulo)}</a></li>`,
    )
    .join('');

  moldura(
    `<div class="leitor">
      <details class="lateral" ${matchMedia('(min-width: 960px)').matches ? 'open' : ''}>
        <summary>${esc(h.titulo)}</summary>
        <ol>${lateral}</ol>
      </details>
      <article class="texto">
        <nav class="trilha" aria-label="Você está em">
          <a href="#/">Início</a> › <a href="#/h/${id}">${esc(h.titulo)}</a> › <span>${esc(parte.titulo)}</span>
        </nav>
        <div class="cabeca-capitulo">
          <label for="capitulo">Capítulo</label>
          <select id="capitulo">${opcoes}</select>
          <span class="tempo" id="tempo">contando palavras…</span>
        </div>
        <div class="corpo">${renderMarkdown(atual.markdown)}</div>
        <nav class="passos" aria-label="Capítulos">${anterior}${proximo}</nav>
      </article>
    </div>`,
    { historiaId: id },
  );

  app.querySelector<HTMLSelectElement>('#capitulo')!.addEventListener('change', (ev) => {
    location.hash = link(arquivo, Number((ev.target as HTMLSelectElement).value));
  });

  const { valor, motor } = await contarPalavras(atual.markdown);
  const tempo = app.querySelector('#tempo');
  if (tempo) {
    tempo.textContent = `${fmt(valor)} palavras · ≈ ${duracao(Math.max(1, Math.round(valor / 230)))}`;
    tempo.setAttribute('title', motor === 'wasm' ? 'Contado em WebAssembly' : 'Contado em JavaScript');
  }

  const mesmoLugar = ultimo?.historia === id && ultimo.arquivo === arquivo && ultimo.capitulo === c;
  window.scrollTo(0, mesmoLugar ? ultimo!.rolagem : 0);
  ultimo = { historia: id, arquivo, capitulo: c, rolagem: window.scrollY };
  guardar.gravar('ultimo', ultimo);
}

async function paginaBusca(id: string, termo: string) {
  const h = historia(id);
  if (!h) return paginaNaoAchada();
  moldura(`<p class="carregando">Procurando "${esc(termo)}" em ${esc(h.titulo)}…</p>`, { busca: termo, historiaId: id });

  const alvo = normalizar(termo);
  let total = 0;
  let motor = 'js';
  const blocos: string[] = [];
  for (const p of h.partes) {
    const t = await texto(h, p.arquivo);
    const r = await contarOcorrencias(normalizar(t), alvo);
    motor = r.motor;
    total += r.valor;
    if (!r.valor) continue;
    const caps = dividirCapitulos(t, p.titulo);
    const achados: string[] = [];
    caps.forEach((cap, i) => {
      for (const a of trechos(cap.markdown, termo, 3)) {
        if (achados.length >= 12) break;
        achados.push(
          `<li><a href="#/l/${id}/${encodeURIComponent(p.arquivo)}/${i}"><span class="onde">${esc(cap.titulo)}</span><span class="trecho">${destacar(a.trecho, termo)}</span></a></li>`,
        );
      }
    });
    blocos.push(`<section><h2>${esc(p.titulo)} <small>${fmt(r.valor)}×</small></h2><ul class="achados">${achados.join('')}</ul></section>`);
  }

  moldura(
    `<section class="resultado-busca">
      <nav class="trilha" aria-label="Você está em"><a href="#/">Início</a> › <a href="#/h/${id}">${esc(h.titulo)}</a> › <span>Busca</span></nav>
      <h1>"${esc(termo)}"</h1>
      <p class="sub">${fmt(total)} ${total === 1 ? 'ocorrência' : 'ocorrências'} em ${esc(h.titulo)} <span class="motor">(contadas em ${motor === 'wasm' ? 'WebAssembly' : 'JavaScript'}, sem acento e sem diferença de maiúsculas)</span></p>
      ${blocos.join('') || '<p>Nada encontrado. Tente outra grafia ou um termo mais curto.</p>'}
    </section>`,
    { busca: termo, historiaId: id },
  );
}

function destacar(trecho: string, termo: string): string {
  const alvo = normalizar(termo);
  const i = normalizar(trecho).indexOf(alvo);
  if (i < 0) return esc(trecho);
  return esc(trecho.slice(0, i)) + '<mark>' + esc(trecho.slice(i, i + alvo.length)) + '</mark>' + esc(trecho.slice(i + alvo.length));
}

function paginaIntegridade() {
  const v = catalogo.verificacao;
  const linhas = catalogo.historias
    .map((h) => {
      const r = v.historias.find((x) => x.id === h.id);
      return `<tr>
        <th scope="row">${esc(h.titulo)}<br><code>${esc(h.original)}</code></th>
        <td>${fmt(h.bytes)}</td>
        <td>${fmt(h.linhas)}</td>
        <td>${h.partes.length + h.partesOcultas.length}</td>
        <td><code title="${h.sha256}">${h.sha256.slice(0, 16)}…</code></td>
        <td class="${r?.ok ? 'ok' : 'erro'}">${r?.ok ? 'Idêntico' : 'DIFERENTE'}</td>
      </tr>`;
    })
    .join('');
  moldura(`
    <section class="integridade">
      <nav class="trilha" aria-label="Você está em"><a href="#/">Início</a> › <span>Integridade</span></nav>
      <h1>Nenhum conteúdo perdido?</h1>
      <p class="sub">Cada original foi cortado só em começo de linha. Juntar as partes na ordem tem que dar o mesmo arquivo, byte a byte.</p>
      <div class="tabela"><table>
        <thead><tr><th scope="col">Original</th><th scope="col">Bytes</th><th scope="col">Linhas</th><th scope="col">Partes</th><th scope="col">SHA-256</th><th scope="col">Partes juntas</th></tr></thead>
        <tbody>${linhas}</tbody>
      </table></div>
      <h2>Quem confere</h2>
      <ol class="checagens">
        <li><strong>Rust</strong>: <code>separador verificar</code> junta as partes, compara byte a byte e por SHA-256 com <code>historias/manifesto.json</code>.</li>
        <li><strong>TypeScript</strong>: <code>${esc(v.por)}</code> refaz a conta antes de cada build (última: ${new Date(v.quando).toLocaleString('pt-BR')}).</li>
        <li><strong>C++ + Assembly</strong>: contam palavras de cada parte; <code>ferramentas/estatisticas/teste.sh</code> compara com uma contagem independente.</li>
      </ol>
    </section>`);
}

function paginaNaoAchada() {
  moldura(`<section class="inicio"><h1>Página não encontrada</h1><p><a class="botao" href="#/">Voltar ao início</a></p></section>`);
}

// ---------- Aviso de conteúdo ----------

function avisoDeConteudo(): Promise<void> {
  if (guardar.ler('aviso-aceito', false)) return Promise.resolve();
  return new Promise((ok) => {
    const d = document.createElement('dialog');
    d.className = 'aviso';
    d.innerHTML = `
      <h2>Aviso de conteúdo</h2>
      <p>Estas histórias não foram escritas para o público infantil. Têm palavrões, humor adulto, violência gráfica, guerra e mortes.</p>
      <form method="dialog"><button class="botao principal" value="ok">Tenho idade e quero ler</button></form>`;
    d.addEventListener('close', () => {
      guardar.gravar('aviso-aceito', true);
      d.remove();
      ok();
    });
    d.addEventListener('cancel', (e) => e.preventDefault());
    document.body.append(d);
    d.showModal();
  });
}

// ---------- Rotas ----------

async function rotear() {
  const partes = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  try {
    switch (partes[0]) {
      case '':
        paginaInicio();
        break;
      case 'h':
        paginaHistoria(partes[1]);
        break;
      case 'l':
        await paginaLeitura(partes[1], partes[2], Number(partes[3] ?? 0));
        break;
      case 'busca':
        await paginaBusca(partes[1], partes.slice(2).join('/'));
        break;
      case 'integridade':
        paginaIntegridade();
        break;
      default:
        paginaNaoAchada();
    }
  } catch (erro) {
    moldura(`<section class="inicio"><h1>Não consegui abrir</h1><p>${esc(String(erro))}</p><p><a class="botao" href="#/">Voltar ao início</a></p></section>`);
  }
  if (partes[0] !== 'l') window.scrollTo(0, 0);
  if (partes[0] !== '') document.querySelector<HTMLElement>('#conteudo')?.focus({ preventScroll: true });
}

let quadro = 0;
window.addEventListener('scroll', () => {
  cancelAnimationFrame(quadro);
  quadro = requestAnimationFrame(() => {
    const alto = document.documentElement.scrollHeight - innerHeight;
    const barra = document.querySelector<HTMLElement>('.barra-progresso > div');
    if (barra) barra.style.width = `${alto > 0 ? (scrollY / alto) * 100 : 0}%`;
    if (ultimo && location.hash.startsWith('#/l/')) {
      ultimo.rolagem = scrollY;
      guardar.gravar('ultimo', ultimo);
    }
  });
});

async function iniciar() {
  aplicarPrefs();
  catalogo = await (await fetch(`${BASE}dados/catalogo.json`)).json();
  try {
    const r = await fetch(`${BASE}dados/estatisticas.json`);
    if (r.ok) estatisticas = await r.json();
  } catch {
    estatisticas = null;
  }
  await avisoDeConteudo();
  window.addEventListener('hashchange', rotear);
  await rotear();
}

iniciar().catch((e) => {
  app.textContent = `Erro ao carregar a biblioteca: ${e}`;
});
