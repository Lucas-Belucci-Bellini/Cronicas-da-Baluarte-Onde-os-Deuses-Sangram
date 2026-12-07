// Service worker da Biblioteca Baluarte: faz o site funcionar como app no celular.
//
// - Página, catálogo e contador: rede primeiro (o app sempre pega a versão mais nova
//   do site quando tem internet) e, sem internet, a última cópia guardada.
// - Arquivos do build (/assets, com hash no nome): guardados para sempre.
// - Textos dos capítulos e imagens: abre o que está guardado na hora e atualiza
//   por trás; "Baixar para ler offline" guarda uma história inteira de uma vez.
const CASCA = 'baluarte-casca-v1';
const ESTATICOS = 'baluarte-estaticos-v1';
const TEXTOS = 'baluarte-textos-v1';
const CACHES = [CASCA, ESTATICOS, TEXTOS];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CASCA).then((c) => c.addAll(['./', './manifest.webmanifest', './icones/icone-192.png'])).catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (!CACHES.includes(k)) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

async function redePrimeiro(req, chave) {
  const cache = await caches.open(CASCA);
  try {
    const controle = new AbortController();
    const tempo = setTimeout(() => controle.abort(), 6000);
    const r = await fetch(req, { signal: controle.signal, cache: 'no-store' });
    clearTimeout(tempo);
    if (r.ok) cache.put(chave ?? req, r.clone());
    return r;
  } catch {
    const guardado = (await cache.match(chave ?? req)) ?? (await cache.match('./'));
    return guardado ?? new Response('Sem internet e sem cópia guardada.', { status: 503 });
  }
}

async function cacheEntao(req, nome) {
  const cache = await caches.open(nome);
  const guardado = await cache.match(req);
  const buscar = fetch(req)
    .then((r) => {
      if (r.ok || r.type === 'opaque') cache.put(req, r.clone());
      return r;
    })
    .catch(() => guardado);
  return guardado ?? buscar;
}

async function guardadoPrimeiro(req, nome) {
  const cache = await caches.open(nome);
  const guardado = await cache.match(req);
  if (guardado) return guardado;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') cache.put(req, r.clone());
  return r;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fontes do Google: guardadas para o app abrir com a tipografia certa offline.
  if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    e.respondWith(guardadoPrimeiro(req, ESTATICOS));
    return;
  }
  if (url.origin !== self.location.origin) return;

  const caminho = url.pathname;
  if (req.mode === 'navigate') {
    e.respondWith(redePrimeiro(req, './'));
  } else if (caminho.includes('/assets/')) {
    e.respondWith(guardadoPrimeiro(req, ESTATICOS));
  } else if (caminho.includes('/historias/') || caminho.includes('/imagens/') || caminho.includes('/garagem/') || caminho.includes('/arsenal/')) {
    e.respondWith(cacheEntao(req, TEXTOS));
  } else if (caminho.includes('/dados/') || caminho.endsWith('.wasm') || caminho.endsWith('.webmanifest')) {
    e.respondWith(redePrimeiro(req));
  }
});
