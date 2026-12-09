import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { contarOcorrencias, contarPalavras as contarPalavrasWasm } from './contador.ts';
import {
  dividirCapitulos,
  limparTitulos,
  normalizar,
  tirarTitulosDoTopo,
  trechos,
  trocarImagens,
} from './texto.ts';
import { ELENCO, corDe, iniciais, personagemNoInicio, slugDe, type Personagem } from './personagens.ts';
import { carregarManhwa, htmlCapManhwa, htmlIndiceManhwa, htmlTesteManhwa } from './manhwa.ts';
import './estilo.css';

// ============================================================ dados do build

interface CapInfo {
  t: string; // título completo ("Capítulo 3 — Nome")
  n: string | null; // número do capítulo, quando houver
  p: number; // palavras
  x: boolean; // parte de apoio (registro, referências, abertura)
}
interface ParteC {
  arquivo: string;
  titulo: string;
  bytes: number;
  extra: boolean;
  capitulos: CapInfo[];
}
interface HistoriaC {
  id: string;
  titulo: string;
  original: string;
  bytes: number;
  linhas: number;
  sha256: string;
  partes: ParteC[];
  partesOcultas: string[];
}
interface Catalogo {
  historias: HistoriaC[];
  verificacao: {
    quando: string;
    por: string;
    historias: { id: string; ok: boolean; bytes: number; sha256: string; partes: number }[];
  };
}
interface Estatisticas {
  palavras_total: number;
  historias: Record<string, { total: { palavras: number } }>;
}

/** Um capítulo na ordem de leitura da história inteira. */
interface Cap {
  hist: HistoriaC;
  parte: ParteC;
  iParte: number;
  iCap: number; // índice dentro da parte
  pos: number; // posição na história
  info: CapInfo;
  chave: string;
}

// ============================================================ apresentação das histórias

interface Meta {
  curto: string;
  subtitulo: string;
  desc: string;
  cor: string;
  sigla: string;
  grupo: string; // como chamar as partes ("Arco", "Equipe"...)
  agrupar: boolean; // índice dividido por partes (arcos) ou lista corrida de capítulos
}
const META: Record<string, Meta> = {
  'cronicas-da-baluarte': {
    curto: 'Crônicas da Baluarte',
    subtitulo: 'Onde os Deuses Sangram',
    desc: 'A Baluarte atravessa mundos: academias mágicas, kaiju, guerras multiversais e deuses que sangram.',
    cor: '#d6a24a',
    sigla: 'CB',
    grupo: 'Arco',
    agrupar: true,
  },
  'gta-a-caveira-em-los-santos': {
    curto: 'A Caveira em Los Santos',
    subtitulo: 'GTA Online → GTA V → GTA VI',
    desc: 'A 141 Task Force OPS cresce em Los Santos e leva a caveira até Leonida.',
    cor: '#e0584b',
    sigla: '141',
    grupo: 'Parte',
    agrupar: false,
  },
  'equipes-da-baluarte': {
    curto: 'Equipes da Baluarte',
    subtitulo: 'ALFA a SIERRA',
    desc: 'Quem está em cada equipe, os transportes e a estrutura militar da Baluarte.',
    cor: '#6aa5d8',
    sigla: 'EQ',
    grupo: 'Equipe',
    agrupar: false,
  },
  roteiro: {
    curto: 'Roteiro',
    subtitulo: 'Notas, diálogos e cenas',
    desc: 'O caderno de bastidores: cenas planejadas, falas soltas e decisões de continuidade.',
    cor: '#a3a9b4',
    sigla: 'RT',
    grupo: 'Parte',
    agrupar: false,
  },
};
/** Só as Crônicas são divididas em arcos; as outras são uma história corrida. */
const agrupa = (h: HistoriaC) => meta(h).agrupar && h.partes.length > 1;
const meta = (h: HistoriaC): Meta =>
  META[h.id] ?? { curto: h.titulo, subtitulo: '', desc: '', cor: '#d6a24a', sigla: h.titulo.slice(0, 2).toUpperCase(), grupo: 'Parte', agrupar: true };

// ============================================================ estado e preferências

const BASE = import.meta.env.BASE_URL;
const app = document.querySelector<HTMLElement>('#app')!;
let catalogo: Catalogo;
let estatisticas: Estatisticas | null = null;
const capsPorHistoria = new Map<string, Cap[]>();
const cacheTexto = new Map<string, string>();
const imagens = new Map<string, Record<string, string>>();

const guardar = {
  ler<T extends object>(chave: string, padrao: T): T {
    try {
      const v = localStorage.getItem(`baluarte:${chave}`);
      return v === null ? { ...padrao } : ({ ...padrao, ...JSON.parse(v) } as T);
    } catch {
      return { ...padrao };
    }
  },
  lerBruto<T>(chave: string, padrao: T): T {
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

type Tema = 'noite' | 'preto' | 'sepia' | 'papel';
type Familia = 'serifa' | 'sem-serifa' | 'legivel';
interface Prefs {
  tema: Tema;
  fonte: number;
  entrelinha: number;
  largura: number;
  familia: Familia;
  justificar: boolean;
  anotacoes: boolean; // mostrar registros de continuidade no índice
}
const PADRAO: Prefs = { tema: 'noite', fonte: 20, entrelinha: 1.75, largura: 38, familia: 'serifa', justificar: false, anotacoes: false };
const prefs: Prefs = guardar.ler('prefs-v2', PADRAO);

type Lidos = Record<string, Record<string, number>>; // história -> chave -> 0..1
const lidos: Lidos = guardar.lerBruto('lidos', {});
interface Marcador {
  historia: string;
  chave: string;
  arquivo: string;
  capitulo: number;
  fracao: number;
  quando: number;
}
let ultimo: Marcador | null = guardar.lerBruto('ultimo-v2', null);

const FAMILIAS: Record<Familia, string> = {
  serifa: "'Literata', Georgia, serif",
  'sem-serifa': "'Inter', system-ui, sans-serif",
  legivel: "'Atkinson Hyperlegible', 'Inter', sans-serif",
};

function aplicarPrefs() {
  const r = document.documentElement;
  r.dataset.tema = prefs.tema;
  r.style.setProperty('--fonte-leitura', `${prefs.fonte}px`);
  r.style.setProperty('--entrelinha', String(prefs.entrelinha));
  r.style.setProperty('--largura-texto', `${prefs.largura}em`);
  r.style.setProperty('--familia-leitura', FAMILIAS[prefs.familia]);
  r.dataset.justificar = String(prefs.justificar);
  const cor = { noite: '#0f1115', preto: '#000000', sepia: '#f1e7d3', papel: '#fbfaf6' }[prefs.tema];
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', cor);
  guardar.gravar('prefs-v2', prefs);
}

// ============================================================ utilitários

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fmt = (n: number) => n.toLocaleString('pt-BR');
const minutos = (palavras: number) => Math.max(1, Math.round(palavras / 230));
function duracao(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return h >= 10 ? `${h} h` : `${h} h ${String(min % 60).padStart(2, '0')}`;
}
const historia = (id: string) => catalogo.historias.find((h) => h.id === id);
const linkCap = (c: Cap, q?: string) =>
  `#/l/${c.hist.id}/${encodeURIComponent(c.parte.arquivo)}/${c.iCap}${q ? `?q=${encodeURIComponent(q)}` : ''}`;

const ICONES = {
  voltar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
  avancar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>',
  lista: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  busca: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  fechar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  escudo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z"/><path d="M9 12l2 2 4-4"/></svg>',
  arsenal: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 3.5l6 6-9 9H5.5v-6z"/><path d="M4 20l3.5-3.5M12 6l6 6"/></svg>',
  manhwa: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M5 9h14M5 15h14"/></svg>',
  celular: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/></svg>',
  baixar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/></svg>',
};

// ============================================================ app (PWA)

const modoApp = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
interface EventoInstalar extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
let pedidoInstalar: EventoInstalar | null = null;
const CACHE_TEXTOS = 'baluarte-textos-v1';

function aviso(texto: string, acao?: { rotulo: string; href?: string; clique?: () => void }) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.innerHTML = `<span>${texto}</span>${acao ? `<a class="toast-acao" href="${acao.href ?? '#'}">${esc(acao.rotulo)}</a>` : ''}<button type="button" aria-label="Fechar">${icone('fechar')}</button>`;
  t.querySelector('button')!.addEventListener('click', () => t.remove());
  if (acao?.clique) t.querySelector('.toast-acao')!.addEventListener('click', (e) => { e.preventDefault(); acao.clique!(); t.remove(); });
  else t.querySelector('.toast-acao')?.addEventListener('click', () => t.remove());
  document.body.append(t);
  setTimeout(() => t.remove(), 9000);
}

/** Compara o catálogo novo com o último visto e avisa quando chegam capítulos novos. */
function avisarNovidades() {
  const total = catalogo.historias.reduce((s, h) => s + capsDe(h).filter((c) => !c.info.x).length, 0);
  const visto = guardar.lerBruto<{ total: number; quando: string } | null>('versao-vista', null);
  guardar.gravar('versao-vista', { total, quando: catalogo.verificacao.quando });
  if (!visto) return;
  const novos = total - visto.total;
  if (novos > 0) aviso(`${novos} ${novos === 1 ? 'capítulo novo chegou' : 'capítulos novos chegaram'} na biblioteca.`, { rotulo: 'Ver', href: '#/' });
  else if (visto.quando !== catalogo.verificacao.quando) aviso('Biblioteca atualizada com a versão mais nova do site.');
}

async function registrarApp() {
  if (!('serviceWorker' in navigator) || !isSecureContext) return;
  try {
    await navigator.serviceWorker.register(`${BASE}sw.js`, { scope: BASE });
  } catch {
    /* sem service worker: o site continua funcionando normalmente */
  }
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    pedidoInstalar = e as EventoInstalar;
    document.querySelectorAll<HTMLElement>('[data-instalar]').forEach((b) => (b.hidden = false));
  });
  addEventListener('appinstalled', () => {
    pedidoInstalar = null;
    aviso('App instalado. Ele abre direto da tela inicial.');
  });
  addEventListener('offline', () => aviso('Sem internet. Os capítulos já baixados continuam abrindo.'));
  addEventListener('online', () => aviso('Internet de volta.'));
}

async function instalar() {
  if (!pedidoInstalar) return;
  await pedidoInstalar.prompt();
  await pedidoInstalar.userChoice;
  pedidoInstalar = null;
  document.querySelectorAll<HTMLElement>('[data-instalar]').forEach((b) => (b.hidden = true));
}

const urlsHistoria = (h: HistoriaC) => h.partes.map((p) => new URL(`${BASE}historias/${h.id}/${encodeURIComponent(p.arquivo)}`, location.href).href);

async function estadoOffline(h: HistoriaC): Promise<number> {
  if (!('caches' in window)) return 0;
  const cache = await caches.open(CACHE_TEXTOS);
  const urls = urlsHistoria(h);
  let tem = 0;
  for (const u of urls) if (await cache.match(u)) tem++;
  return urls.length ? tem / urls.length : 0;
}

async function baixarHistoria(h: HistoriaC, botao: HTMLButtonElement) {
  const cache = await caches.open(CACHE_TEXTOS);
  const urls = urlsHistoria(h);
  const mapa = await mapaImagens(h.id);
  for (const arq of Object.values(mapa)) urls.push(new URL(`${BASE}imagens/${h.id}/${arq}`, location.href).href);
  botao.disabled = true;
  let feitos = 0;
  for (const u of urls) {
    try {
      const r = await fetch(u, { cache: 'no-cache' });
      if (r.ok) await cache.put(u, r);
    } catch {
      /* segue com os outros */
    }
    feitos++;
    botao.innerHTML = `${icone('baixar')} Baixando… ${Math.round((feitos / urls.length) * 100)}%`;
  }
  botao.innerHTML = `${icone('check')} Disponível offline`;
  botao.classList.add('pronto');
  aviso(`${meta(h).curto} está guardada no aparelho para ler sem internet.`);
}
const icone = (nome: keyof typeof ICONES) => ICONES[nome];

function capsDe(h: HistoriaC): Cap[] {
  let lista = capsPorHistoria.get(h.id);
  if (!lista) {
    const nova: Cap[] = [];
    h.partes.forEach((parte, iParte) =>
      parte.capitulos.forEach((info, iCap) =>
        nova.push({ hist: h, parte, iParte, iCap, pos: nova.length, info, chave: `${parte.arquivo}#${iCap}` }),
      ),
    );
    capsPorHistoria.set(h.id, nova);
    lista = nova;
  }
  return lista;
}
/** Capítulos de leitura (sem as partes de apoio), a não ser que a pessoa peça para ver. */
const capsLeitura = (h: HistoriaC) => capsDe(h).filter((c) => prefs.anotacoes || !c.info.x);

function progressoHistoria(h: HistoriaC) {
  const caps = capsDe(h).filter((c) => !c.info.x);
  const marca = lidos[h.id] ?? {};
  const feitos = caps.filter((c) => (marca[c.chave] ?? 0) >= 0.92).length;
  return { feitos, total: caps.length, fracao: caps.length ? feitos / caps.length : 0 };
}
const estadoCap = (c: Cap) => {
  const f = lidos[c.hist.id]?.[c.chave] ?? 0;
  return f >= 0.92 ? 'lido' : f > 0.03 ? 'lendo' : 'novo';
};

async function texto(h: HistoriaC, arquivo: string): Promise<string> {
  const chave = `${h.id}/${arquivo}`;
  let t = cacheTexto.get(chave);
  if (t === undefined) {
    const url = new URL(`${BASE}historias/${h.id}/${encodeURIComponent(arquivo)}`, location.href).href;
    const r = await fetch(url);
    if (!r.ok) throw new Error(`não achei ${chave}`);
    t = await r.text();
    // O app guarda os textos no aparelho e abre a cópia guardada na hora. Se o capítulo foi
    // escrito ou mudou depois disso, a cópia não bate com o catálogo (que vem sempre da rede):
    // busca a versão nova e troca a guardada, para não abrir o capítulo anterior no lugar.
    const esperado = h.partes.find((p) => p.arquivo === arquivo)?.bytes;
    if (esperado !== undefined && new TextEncoder().encode(t).length !== esperado) {
      try {
        const novo = await fetch(`${url}?v=${esperado}-${Date.now()}`, { cache: 'no-store' });
        if (novo.ok) {
          const corpo = await novo.text();
          t = corpo;
          if ('caches' in window) {
            const cache = await caches.open(CACHE_TEXTOS);
            await cache.put(url, new Response(corpo, { headers: { 'content-type': 'text/markdown; charset=utf-8' } }));
            for (const k of await cache.keys()) if (k.url.startsWith(`${url}?v=`)) await cache.delete(k);
          }
        }
      } catch {
        /* sem internet: fica com a cópia guardada */
      }
    }
    cacheTexto.set(chave, t);
  }
  return t;
}

async function mapaImagens(id: string): Promise<Record<string, string>> {
  if (!imagens.has(id)) {
    let mapa: Record<string, string> = {};
    try {
      const r = await fetch(`${BASE}imagens/${id}/imagens.json`);
      if (r.ok && r.headers.get('content-type')?.includes('json')) mapa = await r.json();
    } catch {
      /* sem imagens */
    }
    imagens.set(id, mapa);
  }
  return imagens.get(id)!;
}

// ============================================================ capa gerada (sem imagens)

function capa(h: HistoriaC, tamanho: 'p' | 'g' = 'p') {
  const m = meta(h);
  return `<div class="capa capa-${tamanho}" style="--cor:${m.cor}" aria-hidden="true">
    <svg class="capa-grade" viewBox="0 0 120 160" preserveAspectRatio="none"><defs><pattern id="g-${h.id}-${tamanho}" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M12 0H0V12" fill="none" stroke="currentColor" stroke-width=".4"/></pattern></defs><rect width="120" height="160" fill="url(#g-${h.id}-${tamanho})"/></svg>
    <span class="capa-sigla">${esc(m.sigla)}</span>
    <span class="capa-nome">${esc(m.curto)}</span>
    <span class="capa-faixa"></span>
  </div>`;
}

// ============================================================ moldura geral

function moldura(conteudo: string, ativo: 'biblioteca' | 'busca' | 'integridade' | 'app' | 'arsenal' | 'manhwa' | '' = '') {
  document.body.classList.remove('modo-leitura');
  app.innerHTML = `
    <a class="pular" href="#conteudo">Pular para o conteúdo</a>
    <header class="topo">
      <a class="marca" href="#/">${icone('escudo')}<span>Biblioteca <b>Baluarte</b></span></a>
      <nav class="nav-principal" aria-label="Principal">
        <a href="#/" ${ativo === 'biblioteca' ? 'aria-current="page"' : ''}>Biblioteca</a>
        <a href="#/busca" ${ativo === 'busca' ? 'aria-current="page"' : ''}>${icone('busca')}<span>Buscar</span></a>
        <a href="#/arsenal" ${ativo === 'arsenal' ? 'aria-current="page"' : ''}>${icone('arsenal')}<span>Arsenal</span></a>
        <a href="#/manhwa" ${ativo === 'manhwa' ? 'aria-current="page"' : ''}>${icone('manhwa')}<span>Manhwa</span></a>
        <a href="#/app" ${ativo === 'app' ? 'aria-current="page"' : ''} class="${modoApp() ? 'so-leitor' : ''}">${icone('celular')}<span>App</span></a>
      </nav>
      <button type="button" class="botao-icone" data-acao="tema" aria-label="Trocar tema">${rotuloTema()}</button>
    </header>
    <main id="conteudo" tabindex="-1">${conteudo}</main>
    <footer class="rodape">
      <span>Biblioteca Baluarte · fanfics do Lucas · <a href="#/integridade">Integridade</a></span>
      <a href="#/integridade">${catalogo.verificacao.historias.every((v) => v.ok) ? 'Nenhum conteúdo perdido' : 'Verificar integridade'}</a>
    </footer>`;
  app.querySelector('[data-acao="tema"]')!.addEventListener('click', (e) => {
    const ordem: Tema[] = ['noite', 'preto', 'sepia', 'papel'];
    prefs.tema = ordem[(ordem.indexOf(prefs.tema) + 1) % ordem.length];
    aplicarPrefs();
    (e.currentTarget as HTMLElement).innerHTML = rotuloTema();
  });
}
const rotuloTema = () =>
  `<span class="tema-bolinha tema-${prefs.tema}"></span><span class="so-leitor">Tema: ${prefs.tema}</span>`;

// ============================================================ biblioteca (início)

function paginaInicio() {
  const historias = [...catalogo.historias].sort(
    (a, b) => Object.keys(META).indexOf(a.id) - Object.keys(META).indexOf(b.id),
  );
  const cont = ultimo ? capPorChave(ultimo.historia, ultimo.chave) : null;

  const heroi = cont
    ? `<section class="continuar" style="--cor:${meta(cont.hist).cor}">
        ${capa(cont.hist)}
        <div class="continuar-texto">
          <span class="rotulo">Continuar lendo</span>
          <h1>${esc(tituloCap(cont).nome)}</h1>
          <p>${esc(meta(cont.hist).curto)} · ${esc(rotuloCap(cont))}</p>
          <div class="barra"><span style="width:${Math.round((ultimo!.fracao || 0) * 100)}%"></span></div>
          <div class="acoes">
            <a class="botao principal" href="${linkCap(cont)}">Continuar ${icone('avancar')}</a>
            <a class="botao" href="#/h/${cont.hist.id}">Ver capítulos</a>
          </div>
        </div>
      </section>`
    : `<section class="intro">
        <span class="rotulo">Biblioteca Baluarte</span>
        <h1>Histórias que atravessam mundos.</h1>
        <p>Escolha uma história. O site guarda onde você parou em cada capítulo.</p>
      </section>`;

  const cartoes = historias
    .map((h) => {
      const m = meta(h);
      const caps = capsDe(h).filter((c) => !c.info.x);
      const palavras = caps.reduce((s, c) => s + c.info.p, 0);
      const pr = progressoHistoria(h);
      return `<li>
        <a class="cartao" href="#/h/${h.id}" style="--cor:${m.cor}">
          ${capa(h)}
          <div class="cartao-texto">
            <h2>${esc(m.curto)}</h2>
            <span class="cartao-sub">${esc(m.subtitulo)}</span>
            <p>${esc(m.desc)}</p>
            <span class="cartao-meta">${fmt(caps.length)} ${caps.length === 1 ? 'capítulo' : 'capítulos'} · ${duracao(minutos(palavras))}</span>
            ${pr.feitos ? `<div class="barra fina"><span style="width:${Math.round(pr.fracao * 100)}%"></span></div><span class="cartao-meta">${pr.feitos} de ${pr.total} lidos</span>` : ''}
          </div>
        </a>
      </li>`;
    })
    .join('');

  moldura(
    `<div class="pagina">
      ${heroi}
      <section class="estante" aria-labelledby="t-estante">
        <h2 id="t-estante" class="titulo-secao">Na estante</h2>
        <ul class="cartoes">${cartoes}</ul>
      </section>
    </div>`,
    'biblioteca',
  );
}

// ============================================================ página de uma história

function paginaHistoria(id: string) {
  const h = historia(id);
  if (!h) return paginaNaoAchada();
  const m = meta(h);
  const todos = capsDe(h);
  const leitura = todos.filter((c) => !c.info.x);
  const extras = todos.length - leitura.length;
  const palavras = leitura.reduce((s, c) => s + c.info.p, 0);
  const pr = progressoHistoria(h);
  const proximo =
    (ultimo?.historia === id && capPorChave(id, ultimo.chave)) ||
    leitura.find((c) => estadoCap(c) !== 'lido') ||
    leitura[0];

  // Crônicas: por arco. GTA, Equipes e Roteiro: uma lista só, numerada em sequência.
  const agrupar = agrupa(h);
  const visiveis = capsLeitura(h);
  const linha = (c: Cap, i: number) => {
    const e = estadoCap(c);
    const t = tituloCap(c);
    return `<li class="cap cap-${e} ${c.info.x ? 'cap-extra' : ''}" data-busca="${esc(normalizar(c.info.t))}">
      <a href="${linkCap(c)}">
        <span class="cap-num">${t.numero ?? i + 1}</span>
        <span class="cap-nome">${esc(t.nome)}</span>
        <span class="cap-min">${minutos(c.info.p)} min</span>
        <span class="cap-estado" aria-label="${e === 'lido' ? 'lido' : e === 'lendo' ? 'em andamento' : 'não lido'}">${e === 'lido' ? icone('check') : ''}</span>
      </a>
    </li>`;
  };
  let lista: string;
  if (agrupar) {
    lista = h.partes
      .map((p, i) => {
        const caps = visiveis.filter((c) => c.iParte === i);
        if (!caps.length) return '';
        const feitos = caps.filter((c) => estadoCap(c) === 'lido').length;
        const aberto = proximo && proximo.iParte === i;
        return `<details class="grupo" ${aberto ? 'open' : ''}>
          <summary>
            <span class="grupo-num">${String(i + 1).padStart(2, '0')}</span>
            <span class="grupo-nome">${esc(p.titulo)}</span>
            <span class="grupo-meta">${feitos ? `${feitos}/` : ''}${caps.length} cap.</span>
          </summary>
          <ol class="caps">${caps.map(linha).join('')}</ol>
        </details>`;
      })
      .join('');
  } else {
    lista = `<ol class="caps caps-soltos">${visiveis.map(linha).join('')}</ol>`;
  }

  moldura(
    `<div class="pagina">
      <section class="ficha" style="--cor:${m.cor}">
        ${capa(h, 'g')}
        <div class="ficha-texto">
          <a class="voltar" href="#/">${icone('voltar')} Biblioteca</a>
          <h1>${esc(m.curto)}</h1>
          <p class="ficha-sub">${esc(m.subtitulo)}</p>
          <p>${esc(m.desc)}</p>
          <dl class="numeros">
            <div><dt>Capítulos</dt><dd>${fmt(leitura.length)}</dd></div>
            <div><dt>Palavras</dt><dd>${fmt(palavras)}</dd></div>
            <div><dt>Leitura</dt><dd>${duracao(minutos(palavras))}</dd></div>
            ${pr.feitos ? `<div><dt>Lidos</dt><dd>${Math.round(pr.fracao * 100)}%</dd></div>` : ''}
          </dl>
          <div class="acoes">
            ${proximo ? `<a class="botao principal" href="${linkCap(proximo)}">${pr.feitos || ultimo?.historia === id ? 'Continuar' : 'Começar a ler'} ${icone('avancar')}</a>` : ''}
            <a class="botao" href="#/busca?h=${h.id}">${icone('busca')} Buscar nesta história</a>
            ${h.id === EQUIPES ? `<a class="botao" href="#/arsenal">${icone('arsenal')} Arsenal da Baluarte</a>` : ''}
            ${'caches' in window ? `<button type="button" class="botao" data-offline>${icone('baixar')} Baixar para ler offline</button>` : ''}
          </div>
        </div>
      </section>
      <section class="indice" aria-labelledby="t-indice">
        <div class="indice-topo">
          <h2 id="t-indice" class="titulo-secao">Capítulos</h2>
          <label class="filtro"><span class="so-leitor">Filtrar capítulos</span>${icone('busca')}<input type="search" placeholder="Filtrar pelo título…" id="filtro"></label>
          ${extras ? `<label class="interruptor"><input type="checkbox" id="anotacoes" ${prefs.anotacoes ? 'checked' : ''}> <span>Mostrar anotações (${extras})</span></label>` : ''}
        </div>
        ${lista}
        <p class="vazio" hidden>Nenhum capítulo com esse título.</p>
      </section>
      ${h.id === EQUIPES ? galeriaElenco(h) : ''}
    </div>`,
  );

  const filtro = app.querySelector<HTMLInputElement>('#filtro')!;
  filtro.addEventListener('input', () => {
    const q = normalizar(filtro.value.trim());
    let algum = false;
    app.querySelectorAll<HTMLElement>('.cap').forEach((li) => {
      const ok = !q || li.dataset.busca!.includes(q);
      li.hidden = !ok;
      algum ||= ok;
    });
    app.querySelectorAll<HTMLDetailsElement>('.grupo').forEach((d) => {
      const temVisivel = !!d.querySelector('.cap:not([hidden])');
      d.hidden = !temVisivel;
      if (q) d.open = temVisivel;
    });
    app.querySelector<HTMLElement>('.vazio')!.hidden = algum;
  });
  const botaoOffline = app.querySelector<HTMLButtonElement>('[data-offline]');
  if (botaoOffline) {
    estadoOffline(h).then((f) => {
      if (f >= 1) {
        botaoOffline.innerHTML = `${icone('check')} Disponível offline · atualizar`;
        botaoOffline.classList.add('pronto');
      }
    });
    botaoOffline.addEventListener('click', () => baixarHistoria(h, botaoOffline));
  }
  app.querySelector<HTMLInputElement>('#anotacoes')?.addEventListener('change', (e) => {
    prefs.anotacoes = (e.target as HTMLInputElement).checked;
    aplicarPrefs();
    paginaHistoria(id);
  });
}

// ============================================================ leitor

function capPorChave(idHist: string, chave: string): Cap | null {
  const h = historia(idHist);
  return h ? capsDe(h).find((c) => c.chave === chave) ?? null : null;
}
const tituloCap = (c: Cap) => {
  const m = c.info.t.match(/^Capítulo (\d+) — (.*)$/);
  return m ? { numero: m[1] as string | null, nome: m[2] } : { numero: c.info.n, nome: c.info.t };
};
function rotuloCap(c: Cap) {
  const t = tituloCap(c);
  const grupo = meta(c.hist).grupo;
  const parte = agrupa(c.hist) && c.parte.capitulos.length > 1 ? `${grupo} ${c.iParte + 1}: ${c.parte.titulo}` : '';
  return [parte, t.numero ? `Capítulo ${t.numero}` : ''].filter(Boolean).join(' · ') || meta(c.hist).curto;
}

let pararLeitor: (() => void) | null = null;

async function paginaLeitura(id: string, arquivo: string, iCap: number, busca: string) {
  const h = historia(id);
  const cap = h && capsDe(h).find((c) => c.parte.arquivo === arquivo && c.iCap === iCap);
  // Capítulo pedido fora da faixa (links antigos): vai para o primeiro da parte.
  const alvo = cap ?? (h && capsDe(h).find((c) => c.parte.arquivo === arquivo));
  if (!h || !alvo) return paginaNaoAchada();
  if (!cap) {
    location.replace(linkCap(alvo));
    return;
  }

  document.body.classList.add('modo-leitura');
  app.innerHTML = `<div class="carregando" role="status"><span class="spinner"></span> Abrindo ${esc(tituloCap(cap).nome)}…</div>`;

  let md = await texto(h, arquivo);
  const caps = dividirCapitulos(md, cap.parte.titulo);
  const bruto = caps[Math.min(iCap, caps.length - 1)];
  md = tirarTitulosDoTopo(bruto.markdown, [cap.parte.titulo, bruto.titulo]);
  const mapa = await mapaImagens(id);
  if (Object.keys(mapa).length) md = trocarImagens(md, mapa, `${BASE}imagens/${id}`);
  const html = DOMPurify.sanitize(marked.parse(limparTitulos(md), { async: false, gfm: true }) as string);

  const m = meta(h);
  const lista = capsLeitura(h);
  const idx = lista.indexOf(cap);
  const todos = capsDe(h);
  const anterior = idx > 0 ? lista[idx - 1] : idx < 0 ? todos[cap.pos - 1] ?? null : null;
  const seguinte = (idx >= 0 ? lista[idx + 1] : todos[cap.pos + 1]) ?? null;
  const t = tituloCap(cap);
  const posicao = idx >= 0 ? `${idx + 1} de ${lista.length}` : '';
  const grupoSeguinte =
    agrupa(h) && seguinte && seguinte.iParte !== cap.iParte && seguinte.parte.capitulos.length > 1 ? ` · ${esc(m.grupo)} ${seguinte.iParte + 1}` : '';

  app.innerHTML = `
    <a class="pular" href="#texto">Pular para o texto</a>
    <header class="barra-leitor" style="--cor:${m.cor}">
      <a class="botao-icone" href="#/h/${id}" aria-label="Voltar para ${esc(m.curto)}">${icone('voltar')}</a>
      <div class="barra-titulo">
        <span>${esc(m.curto)}</span>
        <strong>${esc(t.nome)}</strong>
      </div>
      <button type="button" class="botao-icone" data-abrir="sumario" aria-label="Sumário" aria-expanded="false">${icone('lista')}</button>
      <button type="button" class="botao-icone botao-aa" data-abrir="ajustes" aria-label="Ajustes de leitura" aria-expanded="false">Aa</button>
      <div class="progresso" aria-hidden="true"><span></span></div>
    </header>

    <main id="texto" class="leitor" tabindex="-1" style="--cor:${m.cor}">
      <article>
        <header class="cabeca">
          <a class="cabeca-historia" href="#/h/${id}">${esc(rotuloCap(cap))}</a>
          <h1>${esc(t.nome)}</h1>
          <p class="cabeca-meta">${minutos(cap.info.p)} min de leitura · ${fmt(cap.info.p)} palavras${posicao ? ` · ${posicao}` : ''}</p>
        </header>
        <div class="corpo">${html}</div>
        <footer class="fim-capitulo">
          <span class="ornamento" aria-hidden="true">✦</span>
          ${
            seguinte
              ? `<a class="proximo" href="${linkCap(seguinte)}">
                  <span class="rotulo">Próximo${grupoSeguinte}</span>
                  <strong>${esc(tituloCap(seguinte).nome)}</strong>
                  <span class="proximo-meta">${minutos(seguinte.info.p)} min ${icone('avancar')}</span>
                </a>`
              : `<div class="proximo fim"><span class="rotulo">Fim</span><strong>Você chegou ao último capítulo escrito.</strong></div>`
          }
          <nav class="passos" aria-label="Capítulos">
            ${anterior ? `<a href="${linkCap(anterior)}">${icone('voltar')} Anterior</a>` : '<span></span>'}
            <a href="#/h/${id}">Todos os capítulos</a>
          </nav>
        </footer>
      </article>
    </main>

    <div class="veu" hidden></div>
    <aside class="gaveta" id="sumario" aria-label="Sumário" hidden>
      <div class="gaveta-topo">
        <strong>${esc(m.curto)}</strong>
        <button type="button" class="botao-icone" data-fechar aria-label="Fechar">${icone('fechar')}</button>
      </div>
      <label class="filtro"><span class="so-leitor">Filtrar capítulos</span>${icone('busca')}<input type="search" placeholder="Filtrar…" data-filtro></label>
      <ol class="caps caps-gaveta">
        ${lista
          .map((c, i) => {
            const e = estadoCap(c);
            const tt = tituloCap(c);
            const novoGrupo = agrupa(h) && c.parte.capitulos.length > 1 && (i === 0 || lista[i - 1].iParte !== c.iParte);
            return `${novoGrupo ? `<li class="caps-grupo">${esc(m.grupo)} ${c.iParte + 1} · ${esc(c.parte.titulo)}</li>` : ''}
              <li class="cap cap-${e}" data-busca="${esc(normalizar(c.info.t))}"><a href="${linkCap(c)}" ${c === cap ? 'aria-current="page"' : ''}>
                <span class="cap-num">${tt.numero ?? i + 1}</span><span class="cap-nome">${esc(tt.nome)}</span>
                <span class="cap-estado">${e === 'lido' ? icone('check') : ''}</span></a></li>`;
          })
          .join('')}
      </ol>
    </aside>

    <aside class="painel" id="ajustes" aria-label="Ajustes de leitura" hidden>
      <div class="gaveta-topo">
        <strong>Leitura</strong>
        <button type="button" class="botao-icone" data-fechar aria-label="Fechar">${icone('fechar')}</button>
      </div>
      <fieldset class="opcoes temas"><legend>Tema</legend>
        ${(['noite', 'preto', 'sepia', 'papel'] as Tema[])
          .map((v) => `<label><input type="radio" name="tema" value="${v}" ${prefs.tema === v ? 'checked' : ''}><span class="tema-amostra tema-${v}">Aa</span><span>${{ noite: 'Noite', preto: 'Preto', sepia: 'Sépia', papel: 'Papel' }[v]}</span></label>`)
          .join('')}
      </fieldset>
      <fieldset class="opcoes"><legend>Letra</legend>
        ${(['serifa', 'sem-serifa', 'legivel'] as Familia[])
          .map((v) => `<label><input type="radio" name="familia" value="${v}" ${prefs.familia === v ? 'checked' : ''}><span class="familia-${v}">${{ serifa: 'Literata', 'sem-serifa': 'Inter', legivel: 'Hiperlegível' }[v]}</span></label>`)
          .join('')}
      </fieldset>
      <label class="deslizar"><span>Tamanho <output data-saida="fonte">${prefs.fonte}px</output></span>
        <input type="range" min="15" max="28" step="1" value="${prefs.fonte}" data-pref="fonte"></label>
      <label class="deslizar"><span>Espaço entre linhas <output data-saida="entrelinha">${prefs.entrelinha.toFixed(2)}</output></span>
        <input type="range" min="1.4" max="2.2" step="0.05" value="${prefs.entrelinha}" data-pref="entrelinha"></label>
      <label class="deslizar"><span>Largura da coluna <output data-saida="largura">${prefs.largura}</output></span>
        <input type="range" min="28" max="50" step="1" value="${prefs.largura}" data-pref="largura"></label>
      <label class="interruptor"><input type="checkbox" data-pref="justificar" ${prefs.justificar ? 'checked' : ''}> <span>Justificar o texto</span></label>
      <button type="button" class="botao pequeno" data-restaurar>Voltar ao padrão</button>
      <p class="dica">Atalhos: <kbd>←</kbd> <kbd>→</kbd> capítulo anterior e próximo · <kbd>S</kbd> sumário · <kbd>A</kbd> ajustes</p>
    </aside>`;

  marcarFalas();
  if (id === EQUIPES) enfeitarElenco(cap);
  if (busca) destacarBusca(busca);
  ligarLeitor(cap, anterior, seguinte, busca);

  contarPalavrasWasm(bruto.markdown).then(({ motor }) => {
    app.querySelector('.cabeca-meta')?.setAttribute('title', `Contagem conferida em ${motor === 'wasm' ? 'WebAssembly' : 'JavaScript'}`);
  });
}

/** Marca falas (parágrafos que começam com travessão ou com "**Nome:** —"). */
function marcarFalas() {
  app.querySelectorAll<HTMLParagraphElement>('.corpo p').forEach((p) => {
    const t = p.textContent?.trimStart() ?? '';
    const forte = p.firstElementChild;
    if (/^[—–]/.test(t)) {
      p.classList.add('fala');
      return;
    }
    const nome = forte?.textContent ?? '';
    if (forte?.tagName === 'STRONG' && p.firstChild === forte && /:\s*$/.test(nome) && /^\s*[—–]/.test(t.slice(nome.length))) {
      p.classList.add('fala', 'fala-nomeada');
      forte.classList.add('quem');
    }
  });
}

function destacarBusca(termo: string) {
  const alvo = normalizar(termo);
  if (alvo.length < 2) return;
  const corpo = app.querySelector('.corpo')!;
  const caminhante = document.createTreeWalker(corpo, NodeFilter.SHOW_TEXT);
  const nos: Text[] = [];
  while (caminhante.nextNode()) nos.push(caminhante.currentNode as Text);
  for (const no of nos) {
    const i = normalizar(no.data).indexOf(alvo);
    if (i < 0) continue;
    const meio = no.splitText(i);
    meio.splitText(alvo.length);
    const mark = document.createElement('mark');
    mark.textContent = meio.data;
    meio.replaceWith(mark);
  }
  requestAnimationFrame(() => app.querySelector('.corpo mark')?.scrollIntoView({ block: 'center' }));
}

function ligarLeitor(cap: Cap, anterior: Cap | null, seguinte: Cap | null, busca: string) {
  pararLeitor?.();
  const barra = app.querySelector<HTMLElement>('.barra-leitor')!;
  const preenchimento = app.querySelector<HTMLElement>('.progresso span')!;
  const artigo = app.querySelector<HTMLElement>('.leitor article')!;
  const veu = app.querySelector<HTMLElement>('.veu')!;

  // ---- gavetas
  let aberta: HTMLElement | null = null;
  const fechar = () => {
    if (!aberta) return;
    const botao = app.querySelector<HTMLElement>(`[data-abrir="${aberta.id}"]`);
    aberta.hidden = true;
    veu.hidden = true;
    botao?.setAttribute('aria-expanded', 'false');
    aberta = null;
    botao?.focus();
  };
  const abrir = (id: string) => {
    const g = app.querySelector<HTMLElement>(`#${id}`)!;
    if (aberta === g) return fechar();
    if (aberta) fechar();
    g.hidden = false;
    veu.hidden = false;
    aberta = g;
    barra.classList.remove('escondida');
    app.querySelector(`[data-abrir="${id}"]`)?.setAttribute('aria-expanded', 'true');
    if (id === 'sumario') g.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
    g.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
  };
  app.querySelectorAll<HTMLElement>('[data-abrir]').forEach((b) => b.addEventListener('click', () => abrir(b.dataset.abrir!)));
  app.querySelectorAll('[data-fechar]').forEach((b) => b.addEventListener('click', fechar));
  veu.addEventListener('click', fechar);

  const filtro = app.querySelector<HTMLInputElement>('[data-filtro]')!;
  filtro.addEventListener('input', () => {
    const q = normalizar(filtro.value.trim());
    app.querySelectorAll<HTMLElement>('.caps-gaveta .cap').forEach((li) => (li.hidden = !!q && !li.dataset.busca!.includes(q)));
    app.querySelectorAll<HTMLElement>('.caps-gaveta .caps-grupo').forEach((li) => (li.hidden = !!q));
  });

  // ---- ajustes
  app.querySelectorAll<HTMLInputElement>('#ajustes input[name="tema"]').forEach((r) =>
    r.addEventListener('change', () => {
      prefs.tema = r.value as Tema;
      aplicarPrefs();
    }),
  );
  app.querySelectorAll<HTMLInputElement>('#ajustes input[name="familia"]').forEach((r) =>
    r.addEventListener('change', () => {
      prefs.familia = r.value as Familia;
      aplicarPrefs();
    }),
  );
  app.querySelectorAll<HTMLInputElement>('#ajustes [data-pref]').forEach((inp) =>
    inp.addEventListener('input', () => {
      const k = inp.dataset.pref as 'fonte' | 'entrelinha' | 'largura' | 'justificar';
      if (k === 'justificar') prefs.justificar = inp.checked;
      else prefs[k] = Number(inp.value);
      const saida = app.querySelector(`[data-saida="${k}"]`);
      if (saida) saida.textContent = k === 'fonte' ? `${prefs.fonte}px` : k === 'entrelinha' ? prefs.entrelinha.toFixed(2) : String(prefs.largura);
      aplicarPrefs();
    }),
  );
  app.querySelector('[data-restaurar]')!.addEventListener('click', () => {
    Object.assign(prefs, { ...PADRAO, tema: prefs.tema, anotacoes: prefs.anotacoes });
    aplicarPrefs();
    app.querySelectorAll<HTMLInputElement>('#ajustes [data-pref]').forEach((inp) => {
      const k = inp.dataset.pref as 'fonte' | 'entrelinha' | 'largura' | 'justificar';
      if (k === 'justificar') inp.checked = prefs.justificar;
      else inp.value = String(prefs[k]);
      inp.dispatchEvent(new Event('input'));
    });
    app.querySelectorAll<HTMLInputElement>('#ajustes input[name="familia"]').forEach((r) => (r.checked = r.value === prefs.familia));
  });

  // ---- posição e progresso
  const marca = (lidos[cap.hist.id] ??= {});
  const salvo = ultimo?.chave === cap.chave && ultimo.historia === cap.hist.id ? ultimo.fracao : 0;
  const alturaUtil = () => artigo.offsetHeight - innerHeight * 0.6;
  const fracaoAtual = () => {
    const topo = artigo.getBoundingClientRect().top + scrollY;
    return Math.min(1, Math.max(0, (scrollY - topo + innerHeight * 0.15) / Math.max(alturaUtil(), 1)));
  };
  if (!busca) {
    if (salvo > 0.02 && salvo < 0.98) {
      const topo = artigo.getBoundingClientRect().top + scrollY;
      scrollTo(0, salvo * alturaUtil() + topo - innerHeight * 0.15);
    } else scrollTo(0, 0);
  }

  let ultimoY = scrollY;
  let quadro = 0;
  let gravarEm = 0;
  const aoRolar = () => {
    cancelAnimationFrame(quadro);
    quadro = requestAnimationFrame(() => {
      const f = fracaoAtual();
      preenchimento.style.width = `${f * 100}%`;
      const y = scrollY;
      if (y > ultimoY + 6 && y > 140 && !aberta) barra.classList.add('escondida');
      else if (y < ultimoY - 6 || y < 140) barra.classList.remove('escondida');
      ultimoY = y;
      marca[cap.chave] = Math.max(marca[cap.chave] ?? 0, f);
      ultimo = { historia: cap.hist.id, chave: cap.chave, arquivo: cap.parte.arquivo, capitulo: cap.iCap, fracao: f, quando: Date.now() };
      const agora = Date.now();
      if (agora - gravarEm > 800) {
        gravarEm = agora;
        guardar.gravar('lidos', lidos);
        guardar.gravar('ultimo-v2', ultimo);
      }
    });
  };
  addEventListener('scroll', aoRolar, { passive: true });
  aoRolar();

  // ---- teclado
  const teclado = (e: KeyboardEvent) => {
    const alvo = e.target as HTMLElement;
    if (alvo.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') fechar();
    else if (e.key === 'ArrowRight' && seguinte && !aberta) location.hash = linkCap(seguinte);
    else if (e.key === 'ArrowLeft' && anterior && !aberta) location.hash = linkCap(anterior);
    else if (e.key.toLowerCase() === 's') abrir('sumario');
    else if (e.key.toLowerCase() === 'a') abrir('ajustes');
  };
  addEventListener('keydown', teclado);

  pararLeitor = () => {
    removeEventListener('scroll', aoRolar);
    removeEventListener('keydown', teclado);
    guardar.gravar('lidos', lidos);
    if (ultimo) guardar.gravar('ultimo-v2', ultimo);
    document.body.classList.remove('modo-leitura');
    pararLeitor = null;
  };
}

// ============================================================ busca

let buscaEmCurso = 0;

async function paginaBusca(params: URLSearchParams) {
  const termo = (params.get('q') ?? '').trim();
  const idHist = params.get('h') ?? 'todas';
  const opcoes = [['todas', 'Todas as histórias'], ...catalogo.historias.map((h) => [h.id, meta(h).curto])]
    .map(([v, r]) => `<option value="${v}" ${v === idHist ? 'selected' : ''}>${esc(r)}</option>`)
    .join('');
  moldura(
    `<div class="pagina pagina-estreita">
      <section class="busca-topo">
        <h1>Buscar</h1>
        <form class="busca-form" role="search">
          <label class="filtro grande"><span class="so-leitor">O que procurar</span>${icone('busca')}
            <input type="search" name="q" value="${esc(termo)}" placeholder="Personagem, lugar, frase…" minlength="2"></label>
          <label class="seletor"><span class="so-leitor">Onde</span><select name="h">${opcoes}</select></label>
          <button class="botao principal" type="submit">Buscar</button>
        </form>
        <p class="dica">A busca ignora acentos e maiúsculas. Clique num resultado para abrir o capítulo já no trecho.</p>
      </section>
      <section class="resultados" aria-live="polite"></section>
    </div>`,
    'busca',
  );
  const campo = app.querySelector<HTMLInputElement>('input[name="q"]')!;
  if (!termo) campo.focus();
  app.querySelector('form')!.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget as HTMLFormElement);
    const q = String(f.get('q') ?? '').trim();
    if (q.length >= 2) location.hash = `#/busca?q=${encodeURIComponent(q)}&h=${f.get('h')}`;
  });
  if (termo.length < 2) return;

  const meu = ++buscaEmCurso;
  const saida = app.querySelector<HTMLElement>('.resultados')!;
  const alvo = normalizar(termo);
  const historias = catalogo.historias.filter((h) => idHist === 'todas' || h.id === idHist);
  let total = 0;
  let motor = 'js';
  saida.innerHTML = `<p class="carregando-linha"><span class="spinner"></span> Procurando…</p>`;
  const blocos: string[] = [];
  for (const h of historias) {
    for (const parte of h.partes) {
      if (meu !== buscaEmCurso) return;
      const t = await texto(h, parte.arquivo);
      const r = await contarOcorrencias(normalizar(t), alvo);
      motor = r.motor;
      if (!r.valor) continue;
      total += r.valor;
      dividirCapitulos(t, parte.titulo).forEach((c, i) => {
        const achados = trechos(c.markdown, termo, 2);
        if (!achados.length) return;
        const cap = capsDe(h).find((x) => x.parte === parte && x.iCap === i);
        if (!cap) return;
        blocos.push(`<li><a class="resultado" href="${linkCap(cap, termo)}" style="--cor:${meta(h).cor}">
          <span class="resultado-onde">${esc(meta(h).curto)} · ${esc(rotuloCap(cap))}</span>
          <strong>${esc(tituloCap(cap).nome)}</strong>
          ${achados.map((a) => `<span class="trecho">${destacar(a.trecho, termo)}</span>`).join('')}
        </a></li>`);
      });
      saida.innerHTML = `<p class="carregando-linha"><span class="spinner"></span> ${fmt(total)} até agora…</p>`;
    }
  }
  if (meu !== buscaEmCurso) return;
  saida.innerHTML = blocos.length
    ? `<p class="resumo-busca" title="Contagem feita em ${motor === 'wasm' ? 'WebAssembly' : 'JavaScript'}">${fmt(total)} ${total === 1 ? 'ocorrência' : 'ocorrências'} em ${fmt(blocos.length)} ${blocos.length === 1 ? 'capítulo' : 'capítulos'}</p>
       <ol class="lista-resultados">${blocos.slice(0, 300).join('')}</ol>
       ${blocos.length > 300 ? '<p class="dica">Mostrando os 300 primeiros capítulos. Refine a busca para ver menos.</p>' : ''}`
    : `<p class="vazio-grande">Nada encontrado para “${esc(termo)}”. Tente outra grafia ou um trecho menor.</p>`;
}

function destacar(trecho: string, termo: string): string {
  const alvo = normalizar(termo);
  const i = normalizar(trecho).indexOf(alvo);
  if (i < 0) return esc(trecho);
  return esc(trecho.slice(0, i)) + '<mark>' + esc(trecho.slice(i, i + alvo.length)) + '</mark>' + esc(trecho.slice(i + alvo.length));
}

// ============================================================ integridade

function paginaIntegridade() {
  const v = catalogo.verificacao;
  const linhas = catalogo.historias
    .map((h) => {
      const r = v.historias.find((x) => x.id === h.id);
      return `<tr>
        <th scope="row">${esc(meta(h).curto)}<span>${esc(h.original)}</span></th>
        <td>${fmt(h.bytes)}</td>
        <td>${fmt(h.partes.length + h.partesOcultas.length)}</td>
        <td><code title="${h.sha256}">${h.sha256.slice(0, 12)}…</code></td>
        <td><span class="selo ${r?.ok ? 'ok' : 'erro'}">${r?.ok ? 'Idêntico' : 'Diferente'}</span></td>
      </tr>`;
    })
    .join('');
  moldura(
    `<div class="pagina pagina-estreita">
      <section class="busca-topo">
        <h1>Nenhum conteúdo perdido</h1>
        <p class="ficha-sub">Cada história foi separada em partes só em começo de linha. Juntando as partes na ordem, o arquivo tem que ser idêntico ao original, byte a byte.</p>
      </section>
      <div class="tabela"><table>
        <thead><tr><th scope="col">História</th><th scope="col">Bytes</th><th scope="col">Partes</th><th scope="col">SHA-256</th><th scope="col">Partes juntas</th></tr></thead>
        <tbody>${linhas}</tbody>
      </table></div>
      <ol class="checagens">
        <li><strong>Rust</strong> — <code>separador verificar</code> confere byte a byte e por SHA-256.</li>
        <li><strong>TypeScript</strong> — refaz a conta antes de cada build (última: ${new Date(v.quando).toLocaleString('pt-BR')}).</li>
        <li><strong>C++ e Assembly</strong> — contam as palavras${estatisticas ? ` (${fmt(estatisticas.palavras_total)} no total)` : ''}; um teste confere com uma contagem independente.</li>
      </ol>
    </div>`,
    'integridade',
  );
}

/** APK mais novo, montado pelo workflow .github/workflows/apk-android.yml. */
const APK_ANDROID = 'https://github.com/Lucas-Belucci-Bellini/Cronicas-da-Baluarte-Onde-os-Deuses-Sangram/releases/latest/download/biblioteca-baluarte.apk';

function paginaApp() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const noApk = /BibliotecaBaluarteApp/.test(navigator.userAgent);
  const instalado = modoApp();
  moldura(
    `<div class="pagina pagina-estreita">
      <section class="app-topo">
        <img src="${BASE}icones/icone-192.png" alt="" width="96" height="96">
        <div>
          <span class="rotulo">Aplicativo</span>
          <h1>Baluarte no celular</h1>
          <p class="ficha-sub">${instalado ? 'Você já está usando o app.' : 'Instale o site como app: ícone na tela inicial, tela cheia e leitura sem internet.'}</p>
          <div class="acoes">
            <button type="button" class="botao principal" data-instalar ${pedidoInstalar ? '' : 'hidden'}>${icone('baixar')} Instalar app</button>
            ${!ios && !noApk ? `<a class="botao" href="${APK_ANDROID}">${icone('baixar')} Baixar APK (Android)</a>` : ''}
          </div>
        </div>
      </section>
      <div class="passos-app">
        ${
          ios || noApk
            ? ''
            : `<section>
          <h2>Android (APK)</h2>
          <ol>
            <li>Toque em <b><a href="${APK_ANDROID}">Baixar APK</a></b>.</li>
            <li>Abra o arquivo baixado. Se o Android pedir, permita instalar apps desta fonte.</li>
            <li>Os capítulos novos aparecem sozinhos. Quando o próprio app mudar, ele avisa ao abrir.</li>
          </ol>
        </section>`
        }
        <section class="${ios ? '' : 'destaque'}">
          <h2>Android (Chrome)</h2>
          <ol>
            <li>Abra <b>${esc(location.host)}</b> no Chrome.</li>
            <li>Toque em <b>Instalar app</b> (aqui em cima) ou no menu <b>⋮ › Instalar app</b>.</li>
            <li>O ícone da Baluarte aparece na tela inicial.</li>
          </ol>
        </section>
        <section class="${ios ? 'destaque' : ''}">
          <h2>iPhone e iPad (Safari)</h2>
          <ol>
            <li>Abra <b>${esc(location.host)}</b> no Safari.</li>
            <li>Toque em <b>Compartilhar</b> (o quadrado com a seta para cima).</li>
            <li>Escolha <b>Adicionar à Tela de Início</b> e confirme.</li>
          </ol>
        </section>
      </div>
      <section class="como-atualiza">
        <h2>Como o app se atualiza</h2>
        <ul>
          <li><b>Sozinho.</b> Sempre que o app abre com internet, ele busca a versão mais nova do site. Capítulo novo publicado no site aparece no app, sem baixar nada da loja.</li>
          <li><b>Avisa as novidades.</b> Quando chegam capítulos novos, aparece um aviso na tela.</li>
          <li><b>Sem internet.</b> Os capítulos que você já abriu ficam guardados. Na página de cada história, <b>Baixar para ler offline</b> guarda a história inteira.</li>
          <li><b>Seu progresso</b> (capítulos lidos e onde parou) fica guardado no aparelho.</li>
        </ul>
      </section>
    </div>`,
    'app',
  );
  app.querySelector<HTMLButtonElement>('[data-instalar]')?.addEventListener('click', instalar);
}

function paginaNaoAchada() {
  moldura(`<div class="pagina pagina-estreita"><section class="busca-topo"><h1>Página não encontrada</h1><p><a class="botao" href="#/">Voltar à biblioteca</a></p></section></div>`);
}

// ============================================================ aviso de conteúdo

function avisoDeConteudo(): Promise<void> {
  if (guardar.lerBruto('aviso-aceito', false)) return Promise.resolve();
  return new Promise((ok) => {
    const d = document.createElement('dialog');
    d.className = 'aviso';
    d.innerHTML = `
      <span class="rotulo">Aviso de conteúdo</span>
      <h2>Histórias para maiores</h2>
      <p>Palavrões, humor adulto, violência gráfica, guerra e mortes fazem parte do tom destas fanfics.</p>
      <form method="dialog"><button class="botao principal" value="ok">Entendi, quero ler</button></form>`;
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

// ============================================================ rotas

async function rotear() {
  pararLeitor?.();
  const [caminho, consulta = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const partes = caminho.split('/').map(decodeURIComponent);
  const params = new URLSearchParams(consulta);
  try {
    switch (partes[0]) {
      case '':
        paginaInicio();
        break;
      case 'h':
        paginaHistoria(partes[1]);
        break;
      case 'l':
        await paginaLeitura(partes[1], partes[2], Number(partes[3] ?? 0), params.get('q') ?? '');
        break;
      case 'busca':
        // Formato antigo: #/busca/<historia>/<termo>
        if (partes[1]) params.set('h', partes[1]);
        if (partes[2]) params.set('q', partes.slice(2).join('/'));
        await paginaBusca(params);
        break;
      case 'integridade':
        paginaIntegridade();
        break;
      case 'app':
        paginaApp();
        break;
      case 'manhwa':
        await paginaManhwa(partes[1] ?? '', partes[2] ?? '');
        break;
      case 'arsenal':
        await paginaArsenal(params.get('s') ?? '', params.get('i') ?? '');
        break;
      default:
        paginaNaoAchada();
    }
  } catch (erro) {
    moldura(`<div class="pagina pagina-estreita"><section class="busca-topo"><h1>Não consegui abrir</h1><p>${esc(String(erro))}</p><p><a class="botao" href="#/">Voltar à biblioteca</a></p></section></div>`);
  }
  if (partes[0] !== 'l') scrollTo(0, 0);
  document.querySelector<HTMLElement>('#conteudo, #texto')?.focus({ preventScroll: true });
}

// ============================================================ manhwa

async function paginaManhwa(p1: string, p2: string) {
  const d = await carregarManhwa(BASE);
  const nArco = Number(p1);
  const leitor =
    p1 === 'teste' ? htmlTesteManhwa(d, p2, esc) : nArco && p2 ? htmlCapManhwa(d, nArco, p2, esc) : null;
  if (leitor) {
    moldura(leitor, 'manhwa');
    return;
  }
  moldura(
    `<div class="pagina pagina-estreita">
      <section class="busca-topo"><h1>Manhwa da Baluarte</h1>
      <p>A história em quadrinhos coloridos, para ler rolando a tela. Um arco por vez, a partir do arco 1.</p></section>
      ${htmlIndiceManhwa(d, esc)}
    </div>`,
    'manhwa',
  );
}

// ============================================================ elenco (Equipes da Baluarte)

let fotos: Record<string, string> = {};
const EQUIPES = 'equipes-da-baluarte';

function avatar(pe: Personagem, tam: 'p' | 'm' | 'g' = 'm') {
  const slug = slugDe(pe.nome);
  const foto = fotos[slug];
  const src = foto ? (/^https:/.test(foto) ? foto : `${BASE}${foto}`) : '';
  return `<span class="avatar avatar-${tam}" style="--fundo:${corDe(pe.nome)}" title="${esc(pe.nome)} · foto: ${slug}">${
    src ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''
  }<span aria-hidden="true">${esc(iniciais(pe.nome))}</span></span>`;
}

function cartaoPersonagem(pe: Personagem, href?: string) {
  const dentro = `${avatar(pe, 'g')}<span class="pers-texto"><strong>${esc(pe.nome)}</strong><span class="pers-origem">${esc(pe.origem)}</span>${
    pe.papel ? `<span class="pers-papel">${esc(pe.papel)}</span>` : ''
  }</span>`;
  return href ? `<a class="pers" href="${href}">${dentro}</a>` : `<div class="pers">${dentro}</div>`;
}

/** Galeria da página das Equipes: todos os personagens, por equipe. */
function galeriaElenco(h: HistoriaC) {
  const total = ELENCO.reduce((s, e) => s + e.personagens.length, 0);
  const blocos = ELENCO.map((e) => {
    const c = capsDe(h).find((x) => x.parte.arquivo === e.arquivo);
    if (!c) return '';
    return `<section class="elenco-equipe">
      <h3><a href="${linkCap(c)}">${esc(c.parte.titulo)}</a> <span>${e.personagens.length}</span></h3>
      <div class="elenco-grade">${e.personagens.map((pe) => cartaoPersonagem(pe, linkCap(c))).join('')}</div>
    </section>`;
  }).join('');
  return `<section class="elenco" aria-labelledby="t-elenco">
    <div class="indice-topo"><h2 id="t-elenco" class="titulo-secao">Personagens</h2><span class="elenco-total">${total} nas equipes</span></div>
    ${blocos}
    <p class="dica">Para trocar as iniciais por fotos, salve as imagens em <code>site/public/personagens/</code> (veja o LEIA-ME de lá).</p>
  </section>`;
}

/**
 * No leitor das Equipes: faixa com o elenco da equipe no topo, e foto ao lado do nome
 * sempre que um personagem é apresentado (título, item de lista, parágrafo ou tabela).
 */
function enfeitarElenco(cap: Cap) {
  const equipe = ELENCO.find((e) => e.arquivo === cap.parte.arquivo);
  if (!equipe) return;
  const corpo = app.querySelector<HTMLElement>('.corpo')!;
  const vistos = new Set<string>();
  corpo.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6, li, p, td:first-child').forEach((el) => {
    if (el.closest('.pers-linha') || (el.tagName === 'P' && el.closest('li'))) return;
    const pe = personagemNoInicio(el.textContent ?? '', equipe.personagens);
    if (!pe || vistos.has(pe.nome)) return;
    vistos.add(pe.nome);
    el.classList.add('pers-linha', /^H\d$/.test(el.tagName) ? 'pers-titulo' : 'pers-item');
    el.insertAdjacentHTML('afterbegin', avatar(pe, /^H\d$/.test(el.tagName) ? 'm' : 'p'));
  });
  corpo.insertAdjacentHTML(
    'afterbegin',
    `<aside class="elenco-faixa" aria-label="Personagens desta equipe">
      <span class="elenco-rotulo">Personagens</span>
      <div class="elenco-grade compacta">${equipe.personagens.map((pe) => cartaoPersonagem(pe)).join('')}</div>
    </aside>`,
  );
}

// ============================================================ arsenal da Baluarte

interface ArsenalItem { nome: string; qtd: string | null; desc: string; detalhes: [string, string][]; foto?: { arquivo: string; autor: string; licenca: string; fonte: string; origem?: string } }
interface ArsenalSecao { numero: number; titulo: string; grupos: { titulo: string; itens: ArsenalItem[] }[] }

/** "Divisão de Blindados Pesados (Main Battle Tanks)" -> "Blindados Pesados". */
const nomeCurtoSecao = (t: string) =>
  t.replace(/\s*\(.*?\)\s*/g, ' ').replace(/^(Divis[aã]o|Divis[oõ]es|Setor|N[uú]cleo|Frota|Sistemas) (de |do |da |dos |das )?/i, '').split(':')[0].trim();

let arsenal: ArsenalSecao[] | null = null;

interface VeiculoGta { nome: string; grupo: string; tipo: string; confirmado: boolean; onde: string[]; fotos: string[]; itens: string[]; ilustracao?: string }
let garagem: { atualizado: string | null; grupos: { id: string; nome: string }[]; veiculos: VeiculoGta[] } | null = null;

/** Uma entrada do arsenal que abre na ficha: item do texto ou veículo da garagem. */
type EntradaArsenal =
  | { tipo: 'item'; id: string; i: ArsenalItem; secao: ArsenalSecao; grupo: string }
  | { tipo: 'veiculo'; id: string; v: VeiculoGta; grupo: string };

const slugArsenal = (s: string) => normalizar(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** url() para variável CSS: absoluta, porque relativa seria lida a partir de assets/. */
const urlCss = (s: string | null | undefined) => (s ? `url('${new URL(s, location.href).href}')` : 'none');
const maiuscula = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** Cor de cada setor, para os cartões sem imagem não ficarem todos iguais. */
const matizSetor = (n: number) => (n * 47 + 200) % 360;
/** "DEUS IRAE (160 metros)" -> "DI". */
const sigla = (nome: string) =>
  nome
    .replace(/\(.*?\)/g, ' ')
    .split(/[\s/&-]+/)
    .filter((p) => /^[A-Za-zÀ-ú0-9]/.test(p) && !/^(de|da|do|das|dos|e|o|a|os|as)$/i.test(p))
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || '◆';

/** Capa de cartão/ficha: a imagem inteira sobre um fundo borrado dela mesma, ou um emblema do setor. */
const capaArsenal = (src: string | null, alt: string, matiz: number, rotulo: string, extra = '', classe = 'arm-capa') =>
  src
    ? `<div class="${classe}" style="--img:${urlCss(src)}"><img src="${src}" alt="${esc(alt)}" loading="lazy" decoding="async">${extra}</div>`
    : `<div class="${classe} sem-imagem" style="--h:${matiz}" aria-hidden="true"><span class="arm-sigla">${esc(sigla(alt))}</span><span class="arm-rotulo">${esc(rotulo)}</span>${extra}</div>`;

async function paginaArsenal(filtroSecao: string, abrirId = '') {
  if (!arsenal) {
    const r = await fetch(`${BASE}dados/arsenal.json`);
    arsenal = r.ok ? ((await r.json()) as { secoes: ArsenalSecao[] }).secoes : [];
  }
  if (!garagem) {
    try {
      const r = await fetch(`${BASE}dados/garagem.json`);
      garagem = r.ok ? await r.json() : null;
    } catch {
      garagem = null;
    }
  }
  const gar = garagem?.veiculos.length ? garagem : null;
  const secoes = arsenal;
  const fotoItem = (i: ArsenalItem) => (i.foto ? `${BASE}arsenal/${i.foto.arquivo}` : null);
  const fotoVeiculo = (v: VeiculoGta) => (v.fotos[0] ? `${BASE}garagem/${v.fotos[0]}` : v.ilustracao ? `${BASE}garagem/${v.ilustracao}` : null);

  // Todas as entradas, com id estável para o link direto (#/arsenal?i=...).
  const entradas = new Map<string, EntradaArsenal>();
  const novoId = (base: string) => {
    let id = base, n = 2;
    while (entradas.has(id)) id = `${base}-${n++}`;
    return id;
  };
  const porSecao = secoes.map((secao) => ({
    secao,
    grupos: secao.grupos.map((g) => ({
      titulo: g.titulo,
      itens: g.itens.map((i) => {
        const e: EntradaArsenal = { tipo: 'item', id: novoId(`${secao.numero}-${slugArsenal(i.nome)}`), i, secao, grupo: g.titulo };
        entradas.set(e.id, e);
        return e;
      }),
    })),
  }));
  const veiculos = (gar?.veiculos ?? []).map((v) => {
    const e: EntradaArsenal = { tipo: 'veiculo', id: novoId(`gta-${slugArsenal(v.nome)}`), v, grupo: gar!.grupos.find((g) => g.id === v.grupo)?.nome ?? '' };
    entradas.set(e.id, e);
    return e;
  });

  const todosItens = secoes.flatMap((x) => x.grupos.flatMap((g) => g.itens));
  const total = todosItens.length;
  const comImagem = todosItens.filter((i) => i.foto).length;
  const unidades = todosItens.reduce((n, i) => n + (i.qtd ? Number(i.qtd.replace(/\./g, '')) : 0), 0);
  const equipes = historia(EQUIPES);
  const nave = equipes && capsDe(equipes).find((c) => c.parte.arquivo === '01-nave-de-transporte.md');
  const mapa = equipes ? await mapaImagens(EQUIPES) : {};
  const imagens = Object.values(mapa);

  // Mosaico do topo: a primeira imagem de cada setor, e duas da garagem.
  const mosaico = [
    ...secoes.map((x) => x.grupos.flatMap((g) => g.itens).find((i) => i.foto)).filter((i): i is ArsenalItem => !!i).map(fotoItem),
    ...(gar?.veiculos.filter((v) => v.fotos.length).slice(0, 3).map(fotoVeiculo) ?? []),
  ].filter((s): s is string => !!s).slice(0, 12);

  const cartao = (e: Extract<EntradaArsenal, { tipo: 'item' }>) => {
    const { i, secao } = e;
    const origem = i.foto ? `<span class="item-origem">${esc(i.foto.origem ?? (i.foto.licenca.startsWith('©') ? 'Arte oficial' : 'Foto real'))}</span>` : '';
    const qtd = i.qtd ? `<span class="item-qtd" title="${esc(i.qtd)} unidades">×${esc(i.qtd)}</span>` : '';
    return `<article class="item" data-id="${e.id}" data-foto="${i.foto ? 1 : 0}" data-busca="${esc(normalizar(`${i.nome} ${i.desc} ${e.grupo} ${i.detalhes.map((d) => d.join(' ')).join(' ')}`))}">
      ${capaArsenal(fotoItem(i), i.nome, matizSetor(secao.numero), nomeCurtoSecao(secao.titulo), qtd + origem)}
      <div class="item-corpo">
        <h4><button type="button" class="item-abrir">${esc(i.nome)}</button></h4>
        ${i.desc ? `<p>${esc(maiuscula(i.desc))}</p>` : ''}
        <span class="item-mais">${i.detalhes.length ? `${i.detalhes.length} ${i.detalhes.length > 1 ? 'detalhes' : 'detalhe'} · ` : ''}Abrir ficha</span>
      </div>
    </article>`;
  };

  const cartaoVeiculo = (e: Extract<EntradaArsenal, { tipo: 'veiculo' }>) => {
    const { v } = e;
    const extra = `${v.fotos.length > 1 ? `<span class="item-qtd">${v.fotos.length} fotos</span>` : ''}<span class="selo ${v.confirmado ? 'ok' : 'talvez'}">${v.confirmado ? 'confirmado' : 'provável'}</span>`;
    return `<article class="item veiculo" data-id="${e.id}" data-grupo="${v.grupo}" data-foto="${v.fotos.length || v.ilustracao ? 1 : 0}" data-busca="${esc(normalizar(`${v.nome} ${v.tipo} ${v.itens.join(' ')} ${v.onde.join(' ')}`))}">
      ${capaArsenal(fotoVeiculo(v), v.nome, 38, 'Foto em breve', extra)}
      <div class="item-corpo">
        <h4><button type="button" class="item-abrir">${esc(v.nome)}</button></h4>
        ${v.tipo ? `<p class="veiculo-tipo">${esc(maiuscula(v.tipo))}</p>` : ''}
        ${v.itens.length ? `<ul class="veiculo-itens">${v.itens.slice(0, 3).map((x) => `<li>${esc(x)}</li>`).join('')}${v.itens.length > 3 ? `<li class="mais">+${v.itens.length - 3}</li>` : ''}</ul>` : ''}
      </div>
    </article>`;
  };

  const capaSetor = (x: ArsenalSecao) => x.grupos.flatMap((g) => g.itens).find((i) => i.foto);
  const cartaoSetor = (x: ArsenalSecao) => {
    const itens = x.grupos.flatMap((g) => g.itens);
    const c = capaSetor(x);
    return `<button type="button" class="setor" data-ir="${x.numero}" style="--h:${matizSetor(x.numero)}${c ? `;--img:${urlCss(fotoItem(c))}` : ''}">
      <span class="setor-n">${String(x.numero).padStart(2, '0')}</span>
      <span class="setor-nome">${esc(nomeCurtoSecao(x.titulo))}</span>
      <span class="setor-conta">${itens.length} ${itens.length > 1 ? 'itens' : 'item'}${itens.some((i) => i.qtd) ? ` · ${fmt(itens.reduce((n, i) => n + (i.qtd ? Number(i.qtd.replace(/\./g, '')) : 0), 0))} un.` : ''}</span>
    </button>`;
  };

  const vista = guardar.lerBruto<'grade' | 'lista'>('arsenal-vista', 'grade');

  moldura(
    `<div class="pagina arsenal" data-vista="${vista}">
      <section class="arsenal-heroi">
        <div class="mosaico" aria-hidden="true">${mosaico.map((s) => `<img src="${s}" alt="" decoding="async">`).join('')}</div>
        <div class="heroi-conteudo">
          <a class="voltar" href="#/h/${EQUIPES}">${icone('voltar')} Equipes da Baluarte</a>
          <p class="rotulo">Infinity Dreadnought · inventário de bordo</p>
          <h1>Arsenal da Baluarte</h1>
          <p class="heroi-texto">Jaegers, Titãs, naves, caças, tanques, armas e os setores da nave, tirados direto do texto das Equipes. Toque em qualquer item para abrir a ficha completa.</p>
          <dl class="placar">
            <div><dt>Itens</dt><dd>${fmt(total)}</dd></div>
            <div><dt>Com imagem</dt><dd>${fmt(comImagem)}</dd></div>
            <div><dt>Unidades a bordo</dt><dd>${fmt(unidades)}</dd></div>
            <div><dt>Setores</dt><dd>${secoes.length}</dd></div>
            ${gar ? `<div><dt>Veículos GTA</dt><dd>${gar.veiculos.length}</dd></div>` : ''}
          </dl>
          <div class="acoes">
            ${nave ? `<a class="botao principal" href="${linkCap(nave)}">${icone('lista')} Ler a ficha completa da nave</a>` : ''}
            ${gar ? `<button type="button" class="botao" data-ir="garagem">Garagem da 141 (GTA Online)</button>` : ''}
          </div>
        </div>
      </section>

      <section class="setores" aria-labelledby="setores-titulo">
        <h2 id="setores-titulo" class="rotulo">Setores da nave</h2>
        <div class="setores-grade">
          ${secoes.map(cartaoSetor).join('')}
          ${gar ? `<button type="button" class="setor garagem-setor" data-ir="garagem" style="--h:38${mosaico.length ? `;--img:${urlCss(fotoVeiculo(gar.veiculos[0]))}` : ''}"><span class="setor-n">GTA</span><span class="setor-nome">Garagem da 141</span><span class="setor-conta">${gar.veiculos.length} veículos do GTA Online</span></button>` : ''}
        </div>
      </section>

      <div class="arsenal-ferramentas">
        <div class="ferramentas-linha">
          <label class="filtro"><span class="so-leitor">Procurar no arsenal</span>${icone('busca')}<input type="search" placeholder="Procurar: Pelican, Abrams, God Arc…" id="filtro-arsenal" autocomplete="off"></label>
          <button type="button" class="alternar" id="so-imagem" aria-pressed="false">Só com imagem</button>
          <div class="vistas" role="group" aria-label="Modo de ver">
            <button type="button" data-vista="grade" aria-pressed="${vista === 'grade'}" title="Grade"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg><span class="so-leitor">Grade</span></button>
            <button type="button" data-vista="lista" aria-pressed="${vista === 'lista'}" title="Lista">${icone('lista')}<span class="so-leitor">Lista</span></button>
          </div>
        </div>
        <div class="fichas" role="group" aria-label="Setores">
          <button type="button" class="ficha-filtro" data-secao="" aria-pressed="${!filtroSecao}">Tudo</button>
          ${secoes.map((x) => `<button type="button" class="ficha-filtro" data-secao="${x.numero}" aria-pressed="${filtroSecao === String(x.numero)}">${esc(nomeCurtoSecao(x.titulo))}</button>`).join('')}
          ${imagens.length ? `<button type="button" class="ficha-filtro" data-secao="galeria" aria-pressed="${filtroSecao === 'galeria'}">Imagens</button>` : ''}
          ${gar ? `<button type="button" class="ficha-filtro destaque" data-secao="garagem" aria-pressed="${filtroSecao.split(':')[0] === 'garagem'}">Garagem da 141</button>` : ''}
        </div>
        <p class="contagem" aria-live="polite"></p>
      </div>

      ${porSecao
        .map(
          ({ secao: x, grupos }) => `<section class="arsenal-secao" data-secao="${x.numero}" style="--h:${matizSetor(x.numero)}">
            <h2><span>${String(x.numero).padStart(2, '0')}</span> ${esc(x.titulo)}</h2>
            ${grupos
              .map(
                (g) => `<div class="arsenal-grupo">
                  ${g.itens.length > 1 || g.itens[0]?.tipo === 'item' && g.itens[0].i.nome !== g.titulo ? `<h3>${esc(g.titulo)}</h3>` : ''}
                  <div class="itens">${g.itens.map((e) => cartao(e as Extract<EntradaArsenal, { tipo: 'item' }>)).join('')}</div>
                </div>`,
              )
              .join('')}
          </section>`,
        )
        .join('')}
      ${
        gar
          ? `<section class="arsenal-secao garagem" data-secao="garagem" id="garagem">
              <h2><span>GTA</span> Garagem da 141 — GTA Online</h2>
              <p class="dica">Os veículos do Lucas no GTA Online, com fotos tiradas no jogo e o que cada um leva de armamento e equipamento. <strong>Confirmado</strong> = o nome apareceu na tela do jogo; <strong>provável</strong> = reconhecido pela aparência.</p>
              <div class="fichas garagem-fichas" role="group" aria-label="Tipos de veículo">
                <button type="button" class="ficha-filtro" data-secao="garagem" aria-pressed="${filtroSecao === 'garagem'}">Todos (${gar.veiculos.length})</button>
                ${gar.grupos
                  .map((g) => `<button type="button" class="ficha-filtro" data-secao="garagem:${g.id}" aria-pressed="${filtroSecao === `garagem:${g.id}`}">${esc(g.nome)} (${gar.veiculos.filter((v) => v.grupo === g.id).length})</button>`)
                  .join('')}
              </div>
              ${gar.grupos
                .map(
                  (g) => `<div class="arsenal-grupo" data-grupo="${g.id}">
                    <h3>${esc(g.nome)}</h3>
                    <div class="itens veiculos">${veiculos.filter((e) => e.tipo === 'veiculo' && e.v.grupo === g.id).map((e) => cartaoVeiculo(e as Extract<EntradaArsenal, { tipo: 'veiculo' }>)).join('')}</div>
                  </div>`,
                )
                .join('')}
              <p class="credito">Capturas feitas pela 141 no GTA Online, só as que não mostram dados da conta. GTA Online © Rockstar Games / Take-Two; uso sem fins comerciais.${gar.atualizado ? ` Atualizado em ${esc(gar.atualizado.split('-').reverse().join('/'))}.` : ''}</p>
            </section>`
          : ''
      }
      ${
        imagens.length
          ? `<section class="arsenal-secao" data-secao="galeria">
              <h2><span>✦</span> Imagens da Equipe Quebec</h2>
              <p class="dica">Armas, armaduras e veículos que estão no documento das Equipes.</p>
              <div class="galeria">${imagens
                .map((a) => `<a href="${BASE}imagens/${EQUIPES}/${a}" target="_blank" rel="noopener"><img src="${BASE}imagens/${EQUIPES}/${a}" alt="Imagem da Equipe Quebec" loading="lazy" decoding="async"></a>`)
                .join('')}</div>
            </section>`
          : ''
      }
      <div class="vazio" hidden><p>Nada no arsenal com esse nome.</p><button type="button" class="botao" id="limpar-arsenal">Limpar a busca</button></div>
      <button type="button" class="subir" aria-label="Voltar ao topo" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></button>
      <dialog class="arm-ficha" aria-labelledby="ficha-titulo"></dialog>
    </div>`,
    'arsenal',
  );

  const pagina = app.querySelector<HTMLElement>('.arsenal')!;
  const campo = app.querySelector<HTMLInputElement>('#filtro-arsenal')!;
  const soImagem = app.querySelector<HTMLButtonElement>('#so-imagem')!;
  const contagem = app.querySelector<HTMLElement>('.contagem')!;
  const setores = app.querySelector<HTMLElement>('.setores')!;
  let secaoAtiva = filtroSecao;
  let abertoId = '';

  const url = () => {
    const p = new URLSearchParams();
    if (secaoAtiva) p.set('s', secaoAtiva);
    if (abertoId) p.set('i', abertoId);
    const q = p.toString().replace(/%3A/g, ':');
    history.replaceState(null, '', q ? `#/arsenal?${q}` : '#/arsenal');
  };

  const aplicar = () => {
    const q = normalizar(campo.value.trim());
    const soFoto = soImagem.getAttribute('aria-pressed') === 'true';
    let algum = false;
    let n = 0;
    app.querySelectorAll<HTMLElement>('.arsenal-secao').forEach((sec) => {
      const [secaoBase, grupoAtivo] = secaoAtiva.split(':');
      const naSecao = !secaoAtiva || sec.dataset.secao === secaoBase;
      let visiveis = 0;
      sec.querySelectorAll<HTMLElement>('.item').forEach((it) => {
        const ok = naSecao && (!grupoAtivo || it.dataset.grupo === grupoAtivo) && (!soFoto || it.dataset.foto === '1') && (!q || (it.dataset.busca ?? '').includes(q));
        it.hidden = !ok;
        if (ok) visiveis++;
      });
      n += visiveis;
      sec.querySelectorAll<HTMLElement>('.arsenal-grupo').forEach((g) => (g.hidden = !g.querySelector('.item:not([hidden])')));
      const galeria = sec.dataset.secao === 'galeria';
      sec.hidden = galeria ? !naSecao || !!q || soFoto : visiveis === 0;
      if (!sec.hidden) algum = true;
    });
    setores.hidden = !!secaoAtiva || !!q;
    contagem.textContent = secaoAtiva === 'galeria' ? `${imagens.length} imagens` : `${fmt(n)} ${n === 1 ? 'item' : 'itens'}${q ? ` para “${campo.value.trim()}”` : ''}`;
    app.querySelector<HTMLElement>('.arsenal .vazio')!.hidden = algum;
  };

  const irPara = (secao: string, rolar = true) => {
    secaoAtiva = secao;
    app.querySelectorAll<HTMLElement>('.ficha-filtro').forEach((o) =>
      o.setAttribute('aria-pressed', String(o.dataset.secao === secaoAtiva || (!o.closest('.garagem') && !!o.dataset.secao && o.dataset.secao === secaoAtiva.split(':')[0]))),
    );
    url();
    aplicar();
    app.querySelector<HTMLElement>('.fichas [aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    if (rolar) {
      const alvo = app.querySelector<HTMLElement>('.arsenal-ferramentas')!;
      if (alvo.getBoundingClientRect().top < 0 || secao) scrollTo({ top: alvo.offsetTop - 64, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  };

  campo.addEventListener('input', aplicar);
  soImagem.addEventListener('click', () => {
    soImagem.setAttribute('aria-pressed', String(soImagem.getAttribute('aria-pressed') !== 'true'));
    aplicar();
  });
  app.querySelector('#limpar-arsenal')!.addEventListener('click', () => {
    campo.value = '';
    soImagem.setAttribute('aria-pressed', 'false');
    irPara('', false);
    campo.focus();
  });
  app.querySelectorAll<HTMLButtonElement>('.ficha-filtro').forEach((b) => b.addEventListener('click', () => irPara(b.dataset.secao ?? '')));
  app.querySelectorAll<HTMLButtonElement>('[data-ir]').forEach((b) => b.addEventListener('click', () => irPara(b.dataset.ir ?? '')));
  app.querySelectorAll<HTMLButtonElement>('.vistas button').forEach((b) =>
    b.addEventListener('click', () => {
      pagina.dataset.vista = b.dataset.vista;
      app.querySelectorAll('.vistas button').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      guardar.gravar('arsenal-vista', b.dataset.vista);
    }),
  );

  // Botão de voltar ao topo: aparece quando o topo da página sai da tela.
  const subir = app.querySelector<HTMLButtonElement>('.subir')!;
  subir.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
  new IntersectionObserver(([e]) => (subir.hidden = e.isIntersecting)).observe(app.querySelector('.arsenal-heroi')!);

  // ---------------------------------------------------------------- ficha (tela cheia)
  const ficha = app.querySelector<HTMLDialogElement>('dialog.arm-ficha')!;
  const visiveis = () => [...app.querySelectorAll<HTMLElement>('.item:not([hidden])')].map((el) => el.dataset.id!).filter((id) => entradas.has(id));

  const htmlFicha = (e: EntradaArsenal) => {
    if (e.tipo === 'item') {
      const { i, secao } = e;
      const src = fotoItem(i);
      return `${capaArsenal(src, i.nome, matizSetor(secao.numero), nomeCurtoSecao(secao.titulo), '', 'ficha-midia')}
        <div class="ficha-info">
          <p class="rotulo">Setor ${String(secao.numero).padStart(2, '0')} · ${esc(nomeCurtoSecao(secao.titulo))}</p>
          <h2 id="ficha-titulo">${esc(i.nome)}</h2>
          ${e.grupo && e.grupo !== i.nome ? `<p class="ficha-grupo">${esc(e.grupo)}</p>` : ''}
          ${i.qtd ? `<p class="ficha-qtd"><strong>×${esc(i.qtd)}</strong> unidades a bordo</p>` : ''}
          ${i.desc ? `<p class="ficha-desc">${esc(maiuscula(i.desc))}</p>` : ''}
          ${i.detalhes.length ? `<dl class="ficha-detalhes">${i.detalhes.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
          ${
            i.foto
              ? `<p class="ficha-credito">${i.foto.origem ? esc(i.foto.origem) : i.foto.licenca.startsWith('©') ? 'Arte oficial de referência' : 'Foto real de referência'} · ${i.foto.fonte ? `<a href="${esc(i.foto.fonte)}" target="_blank" rel="noopener">${esc(i.foto.autor)}</a>` : esc(i.foto.autor)} · ${esc(i.foto.licenca)}</p>`
              : `<p class="ficha-credito">Item próprio da Baluarte: ainda sem imagem.</p>`
          }
        </div>`;
    }
    const { v } = e;
    const fotos = v.fotos.map((f) => `${BASE}garagem/${f}`);
    return `${capaArsenal(fotoVeiculo(v), v.nome, 38, 'Foto em breve', '', 'ficha-midia')}
      ${fotos.length > 1 ? `<div class="ficha-miniaturas">${fotos.map((f, n) => `<button type="button" data-foto="${f}" aria-pressed="${n === 0}" aria-label="Foto ${n + 1} de ${fotos.length}"><img src="${f}" alt="" loading="lazy" decoding="async"></button>`).join('')}</div>` : ''}
      <div class="ficha-info">
        <p class="rotulo">Garagem da 141 · ${esc(e.grupo)}</p>
        <h2 id="ficha-titulo">${esc(v.nome)}</h2>
        <p><span class="selo ${v.confirmado ? 'ok' : 'talvez'}">${v.confirmado ? 'confirmado no jogo' : 'provável'}</span>${v.tipo ? ` <span class="ficha-grupo">${esc(maiuscula(v.tipo))}</span>` : ''}</p>
        ${v.itens.length ? `<h3>Armamento e equipamento</h3><ul class="veiculo-itens">${v.itens.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${v.onde.length ? `<h3>Fica em</h3><p class="ficha-desc">${esc(v.onde.join(' · '))}</p>` : ''}
        <p class="ficha-credito">${v.fotos.length ? 'Capturas da 141 no GTA Online' : v.ilustracao ? 'Ilustração: o drone é pilotado em primeira pessoa e não aparece nas prints' : 'Ainda sem foto'} · GTA Online © Rockstar Games</p>
      </div>`;
  };

  const abrir = (id: string) => {
    const e = entradas.get(id);
    if (!e) return;
    abertoId = id;
    const lista = visiveis();
    const pos = lista.indexOf(id);
    ficha.innerHTML = `<div class="ficha-corpo">${htmlFicha(e)}</div>
      <div class="ficha-barra">
        <button type="button" class="botao-icone" data-passo="-1" aria-label="Anterior" ${pos <= 0 ? 'disabled' : ''}>${icone('voltar')}</button>
        <span>${pos >= 0 ? `${pos + 1} de ${lista.length}` : ''}</span>
        <button type="button" class="botao-icone" data-passo="1" aria-label="Próximo" ${pos < 0 || pos >= lista.length - 1 ? 'disabled' : ''}>${icone('avancar')}</button>
        <button type="button" class="botao-icone ficha-fechar" aria-label="Fechar" autofocus>${icone('fechar')}</button>
      </div>`;
    ficha.querySelectorAll<HTMLButtonElement>('[data-passo]').forEach((b) => b.addEventListener('click', () => passo(Number(b.dataset.passo))));
    ficha.querySelector('.ficha-fechar')!.addEventListener('click', () => ficha.close());
    ficha.querySelectorAll<HTMLButtonElement>('.ficha-miniaturas button').forEach((b) =>
      b.addEventListener('click', () => {
        const m = ficha.querySelector<HTMLElement>('.ficha-midia')!;
        m.style.setProperty('--img', `${urlCss(b.dataset.foto)}`);
        m.querySelector('img')!.src = b.dataset.foto!;
        ficha.querySelectorAll('.ficha-miniaturas button').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      }),
    );
    if (!ficha.open) ficha.showModal();
    ficha.querySelector<HTMLElement>('.ficha-corpo')!.scrollTop = 0;
    url();
  };
  const passo = (d: number) => {
    const lista = visiveis();
    const prox = lista[lista.indexOf(abertoId) + d];
    if (prox) abrir(prox);
  };
  ficha.addEventListener('close', () => {
    const id = abertoId;
    abertoId = '';
    url();
    app.querySelector<HTMLElement>(`.item[data-id="${CSS.escape(id)}"] .item-abrir`)?.focus({ preventScroll: true });
  });
  ficha.addEventListener('click', (ev) => {
    if (ev.target === ficha) ficha.close();
  });
  ficha.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowLeft') passo(-1);
    else if (ev.key === 'ArrowRight') passo(1);
  });
  // Arrastar para o lado no celular passa de item.
  let x0 = 0;
  ficha.addEventListener('touchstart', (ev) => (x0 = ev.touches[0].clientX), { passive: true });
  ficha.addEventListener('touchend', (ev) => {
    const dx = ev.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 70) passo(dx < 0 ? 1 : -1);
  });

  app.querySelector('.arsenal')!.addEventListener('click', (ev) => {
    const alvo = ev.target as HTMLElement;
    if (alvo.closest('a, dialog')) return;
    const card = alvo.closest<HTMLElement>('.item[data-id]');
    if (card) abrir(card.dataset.id!);
  });

  aplicar();
  if (filtroSecao) {
    irPara(filtroSecao, false);
    // depois do scrollTo(0, 0) do roteador
    setTimeout(() => scrollTo({ top: app.querySelector<HTMLElement>('.arsenal-ferramentas')!.offsetTop - 64 }), 0);
  }
  if (abrirId) abrir(abrirId);
}

async function iniciar() {
  aplicarPrefs();
  catalogo = await (await fetch(`${BASE}dados/catalogo.json`)).json();
  try {
    const r = await fetch(`${BASE}dados/fotos-personagens.json`);
    if (r.ok && r.headers.get('content-type')?.includes('json')) fotos = await r.json();
  } catch {
    fotos = {};
  }
  try {
    const r = await fetch(`${BASE}dados/estatisticas.json`);
    if (r.ok && r.headers.get('content-type')?.includes('json')) estatisticas = await r.json();
  } catch {
    estatisticas = null;
  }
  // Marcador da versão anterior do site: leva a pessoa para o mesmo capítulo.
  const antigo = guardar.lerBruto<{ historia: string; arquivo: string; capitulo: number } | null>('ultimo', null);
  if (!ultimo && antigo && historia(antigo.historia)) {
    const c = capPorChave(antigo.historia, `${antigo.arquivo}#${antigo.capitulo}`);
    if (c) ultimo = { historia: c.hist.id, chave: c.chave, arquivo: c.parte.arquivo, capitulo: c.iCap, fracao: 0, quando: Date.now() };
  }
  // Fotos do arsenal muito compridas (fuzis) ou altas (granadas): mostra inteira em vez de cortar.
  // (o 'load' de imagem não chega à window, por isso o ouvinte fica no document)
  document.addEventListener('load', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.closest('.arm-capa, .ficha-midia') || !img.naturalHeight) return;
    const r = img.naturalWidth / img.naturalHeight;
    img.classList.toggle('inteira', r > 2.1 || r < 1.25);
  }, true);
  // Foto que não carrega (link quebrado): fica o avatar de iniciais.
  addEventListener('error', (e) => {
    if (e.target instanceof HTMLImageElement && e.target.closest('.avatar')) e.target.remove();
  }, true);
  registrarApp();
  await avisoDeConteudo();
  avisarNovidades();
  addEventListener('hashchange', rotear);
  addEventListener('pagehide', () => pararLeitor?.());
  await rotear();
}

iniciar().catch((e) => {
  app.textContent = `Erro ao carregar a biblioteca: ${e}`;
});
