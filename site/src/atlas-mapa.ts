import type { extrairAtlas } from './atlas-dados.ts';
import type { AtlasLayout } from '../scripts/atlas-layout.ts';

type Graph = ReturnType<typeof extrairAtlas>[number] & { layout: AtlasLayout };
type Point = { x: number; y: number };
type Placed = Point & { id: string; nome: string; degree: number };

export function criarMapaAtlas(host: HTMLElement, graph: Graph, onChoose: (id: string) => void) {
  host.innerHTML = '<canvas class="atlas-map-canvas" tabindex="0" aria-label="Grafo completo. Arraste para mover, use a roda ou pinça para zoom. Setas movem o mapa e zero enquadra tudo."></canvas><div class="atlas-map-hint"></div><div class="atlas-map-nav" aria-label="Navegar no grafo"><button type="button" data-pan="up" aria-label="Mover para cima">↑</button><button type="button" data-zoom="in" aria-label="Aproximar">+</button><button type="button" data-pan="left" aria-label="Mover para a esquerda">←</button><button type="button" data-fit aria-label="Enquadrar o grafo inteiro">◎</button><button type="button" data-pan="right" aria-label="Mover para a direita">→</button><button type="button" data-pan="down" aria-label="Mover para baixo">↓</button><button type="button" data-zoom="out" aria-label="Afastar">−</button></div><div class="atlas-map-mini-wrap"><canvas class="atlas-map-mini" aria-label="Miniatura do grafo completo"></canvas><span>Mapa inteiro</span></div><button type="button" class="atlas-map-close" aria-label="Sair da tela cheia">×</button>';
  const canvas = host.querySelector<HTMLCanvasElement>('.atlas-map-canvas')!;
  const mini = host.querySelector<HTMLCanvasElement>('.atlas-map-mini')!;
  const hint = host.querySelector<HTMLElement>('.atlas-map-hint')!;
  const ctx = canvas.getContext('2d')!, miniCtx = mini.getContext('2d')!;
  let current = graph, selected = '', x = 0, y = 0, scale = 1;
  let points = new Map<string, Placed>();
  const pointers = new Map<number, Point>();
  let dragged = 0, pinchDistance = 0;
  const size = () => ({ w: host.clientWidth, h: host.clientHeight });

  function index() {
    const degree = new Map(current.nodes.map(node => [node.id, 0]));
    for (const edge of current.edges) {
      degree.set(edge.a, (degree.get(edge.a) ?? 0) + 1);
      degree.set(edge.b, (degree.get(edge.b) ?? 0) + 1);
    }
    points = new Map(current.nodes.map(node => {
      const p = current.layout.nodes[node.id];
      return [node.id, { id: node.id, nome: node.nome, x: p.x, y: p.y, degree: degree.get(node.id) ?? 0 }];
    }));
  }
  index();
  function resize(target: HTMLCanvasElement) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = target.clientWidth, h = target.clientHeight;
    if (target.width !== Math.round(w * dpr) || target.height !== Math.round(h * dpr)) {
      target.width = Math.round(w * dpr); target.height = Math.round(h * dpr);
    }
    return { w, h, dpr };
  }
  function fitScale() {
    const { w, h } = size();
    return Math.min((w - 40) / current.layout.width, (h - 40) / current.layout.height);
  }
  function fit() {
    const { w, h } = size(); if (!w || !h) return;
    scale = fitScale();
    x = (w - current.layout.width * scale) / 2;
    y = (h - current.layout.height * scale) / 2;
    draw();
  }
  function zoomAt(factor: number, px: number, py: number) {
    const next = Math.max(fitScale() * .75, Math.min(4, scale * factor));
    x = px - (px - x) * next / scale;
    y = py - (py - y) * next / scale;
    scale = next; draw();
  }
  function edgePath(path: Point[]) {
    if (!path.length) return;
    ctx.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
  }
  function draw() {
    if (!host.isConnected || !host.offsetWidth) return;
    const { w, h, dpr } = resize(canvas);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0d1219'; ctx.fillRect(0, 0, w, h);
    hint.textContent = `${current.nodes.length} nós · ${current.edges.length} relações · grafo inteiro. Arraste, aproxime ou escolha um nó na lista.`;
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    const highlighted = new Set<string>();
    if (selected) for (const edge of current.edges) if (edge.a === selected || edge.b === selected) {
      highlighted.add(edge.a); highlighted.add(edge.b);
    }
    for (const [type, color] of [['-->', selected ? '#5f718044' : '#8c9ba858'], ['---', selected ? '#5f718044' : '#8c9ba858'], ['-.->', selected ? '#5f718044' : '#b89bdf70']] as const) {
      ctx.beginPath();
      current.edges.forEach((edge, i) => { if (edge.tipo === type) edgePath(current.layout.edges[i].points); });
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(1 / scale, 1.2);
      ctx.setLineDash(type === '-.->' ? [5, 7] : []); ctx.stroke();
    }
    ctx.setLineDash([]);
    if (selected) {
      ctx.beginPath();
      current.edges.forEach((edge, i) => { if (edge.a === selected || edge.b === selected) edgePath(current.layout.edges[i].points); });
      ctx.strokeStyle = '#ffd577'; ctx.lineWidth = Math.max(2 / scale, 2.8); ctx.stroke();
    }
    const minX = (-x - 150) / scale, maxX = (w - x + 150) / scale;
    const minY = (-y - 100) / scale, maxY = (h - y + 100) / scale;
    for (const node of points.values()) {
      if (node.x < minX || node.x > maxX || node.y < minY || node.y > maxY) continue;
      const active = node.id === selected, linked = highlighted.has(node.id), hub = node.degree >= 10;
      ctx.beginPath(); ctx.roundRect(node.x - 60, node.y - 17, 120, 34, 4);
      ctx.fillStyle = active ? '#ffe3a1' : linked ? '#685632' : hub ? '#344d61' : '#24313d';
      ctx.strokeStyle = active ? '#fff3ca' : linked ? '#e5bf65' : hub ? '#89bddc' : '#748594';
      ctx.lineWidth = Math.max(1 / scale, active ? 2 : 1.2); ctx.fill(); ctx.stroke();
      if (scale >= .55) {
        ctx.fillStyle = active ? '#181d24' : '#f6f2ea';
        ctx.font = `${hub ? 'bold ' : ''}13px system-ui`;
        const label = node.nome.length > 17 ? node.nome.slice(0, 16) + '…' : node.nome;
        ctx.fillText(label, node.x - 54, node.y + 5, 108);
      }
    }
    ctx.restore();
    if (selected) {
      const node = points.get(selected);
      if (node) {
        const sx = node.x * scale + x, sy = node.y * scale + y;
        if (sx >= 0 && sx <= w && sy >= 0 && sy <= h && scale < .55) {
          ctx.fillStyle = '#fff0ba'; ctx.font = 'bold 12px system-ui';
          ctx.fillText(node.nome.slice(0, 60), Math.min(sx + 10, w - 220), Math.max(20, sy - 10), 210);
        }
      }
    }
    const m = resize(mini), k = Math.min((m.w - 12) / current.layout.width, (m.h - 12) / current.layout.height);
    miniCtx.setTransform(m.dpr, 0, 0, m.dpr, 0, 0);
    miniCtx.fillStyle = '#111a24'; miniCtx.fillRect(0, 0, m.w, m.h);
    miniCtx.save(); miniCtx.translate(6, 6); miniCtx.scale(k, k);
    miniCtx.strokeStyle = '#7a93a9'; miniCtx.lineWidth = 1 / k;
    miniCtx.beginPath();
    for (const edge of current.layout.edges) edgePathMini(edge.points);
    miniCtx.stroke();
    miniCtx.fillStyle = '#dbb474';
    for (const node of points.values()) miniCtx.fillRect(node.x - 30, node.y - 12, 60, 24);
    miniCtx.strokeStyle = '#fff1a7'; miniCtx.lineWidth = 2 / k;
    miniCtx.strokeRect(-x / scale, -y / scale, w / scale, h / scale);
    miniCtx.restore();
  }
  function edgePathMini(path: Point[]) {
    if (!path.length) return;
    miniCtx.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length; i++) miniCtx.lineTo(path[i].x, path[i].y);
  }
  function point(event: PointerEvent): Point {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  canvas.addEventListener('pointerdown', event => {
    canvas.setPointerCapture(event.pointerId); pointers.set(event.pointerId, point(event)); dragged = 0;
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinchDistance = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  canvas.addEventListener('pointermove', event => {
    const old = pointers.get(event.pointerId); if (!old) return;
    const next = point(event); pointers.set(event.pointerId, next);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDistance) zoomAt(distance / pinchDistance, (a.x + b.x) / 2, (a.y + b.y) / 2);
      pinchDistance = distance; dragged = 100;
    } else { x += next.x - old.x; y += next.y - old.y; dragged += Math.hypot(next.x - old.x, next.y - old.y); draw(); }
  });
  canvas.addEventListener('pointerup', event => {
    const p = point(event); pointers.delete(event.pointerId);
    if (dragged > 5) return;
    if (scale < .5) { zoomAt(3, p.x, p.y); return; }
    const wx = (p.x - x) / scale, wy = (p.y - y) / scale;
    let nearest: Placed | undefined, distance = Infinity;
    for (const node of points.values()) { const d = Math.hypot(node.x - wx, node.y - wy); if (d < distance) { nearest = node; distance = d; } }
    if (nearest && distance * scale <= 24) onChoose(nearest.id);
  });
  canvas.addEventListener('pointercancel', event => { pointers.delete(event.pointerId); });
  canvas.addEventListener('wheel', event => {
    event.preventDefault(); const rect = canvas.getBoundingClientRect();
    zoomAt(Math.exp(-event.deltaY * .002), event.clientX - rect.left, event.clientY - rect.top);
  }, { passive: false });
  canvas.addEventListener('keydown', event => {
    if (event.key === '+' || event.key === '=') zoomAt(1.8, size().w / 2, size().h / 2);
    else if (event.key === '-') zoomAt(1 / 1.8, size().w / 2, size().h / 2);
    else if (event.key === '0' || event.key === 'Home') fit();
    else if (event.key === 'ArrowLeft') x += 100;
    else if (event.key === 'ArrowRight') x -= 100;
    else if (event.key === 'ArrowUp') y += 100;
    else if (event.key === 'ArrowDown') y -= 100;
    else return;
    event.preventDefault(); draw();
  });
  mini.addEventListener('click', event => {
    const rect = mini.getBoundingClientRect();
    const k = Math.min((mini.clientWidth - 12) / current.layout.width, (mini.clientHeight - 12) / current.layout.height);
    const wx = (event.clientX - rect.left - 6) / k, wy = (event.clientY - rect.top - 6) / k;
    x = size().w / 2 - wx * scale; y = size().h / 2 - wy * scale; draw();
  });
  host.querySelectorAll<HTMLButtonElement>('[data-pan]').forEach(button => button.onclick = () => {
    const direction = button.dataset.pan;
    if (direction === 'left') x += 160; if (direction === 'right') x -= 160;
    if (direction === 'up') y += 160; if (direction === 'down') y -= 160;
    draw();
  });
  host.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach(button => button.onclick = () => zoomAt(button.dataset.zoom === 'in' ? 1.8 : 1 / 1.8, size().w / 2, size().h / 2));
  host.querySelector<HTMLButtonElement>('[data-fit]')!.onclick = fit;
  host.querySelector<HTMLButtonElement>('.atlas-map-close')!.onclick = () => { if (document.fullscreenElement) void document.exitFullscreen(); };
  host.addEventListener('fullscreenchange', fit);
  const observer = new ResizeObserver(() => draw()); observer.observe(host);
  requestAnimationFrame(fit);
  return {
    setGraph(next: Graph) { current = next; selected = ''; index(); if (host.offsetWidth) fit(); },
    select(id: string, focus = false) {
      selected = id; const p = points.get(id);
      if (focus && p) { scale = Math.max(scale, 1); x = size().w / 2 - p.x * scale; y = size().h / 2 - p.y * scale; }
      draw();
    },
    fit,
    zoomBy(factor: number) { zoomAt(factor, size().w / 2, size().h / 2); },
    destroy() { observer.disconnect(); },
  };
}
