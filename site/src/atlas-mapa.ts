import type { extrairAtlas } from './atlas-dados.ts';

type Graph = ReturnType<typeof extrairAtlas>[number];
type Point = { x: number; y: number };
type Placed = Point & { id: string; nome: string; hub: boolean };
type Group = { id: string; x: number; y: number; w: number; h: number; title: string; count: number; color: string };
type GroupLink = { a: string; b: string; count: number };
const colors = ['#efbd77', '#9bc7e6', '#c2aeec', '#98d8bd', '#e9a8b8', '#b8d58c'];

export function layoutAtlas(graph: Graph) {
  const names = new Map(graph.nodes.map(node => [node.id, node.nome]));
  const adjacent = new Map(graph.nodes.map(node => [node.id, new Set<string>()]));
  for (const edge of graph.edges) {
    adjacent.get(edge.a)?.add(edge.b);
    adjacent.get(edge.b)?.add(edge.a);
  }
  const hubs = [...graph.nodes].sort((a, b) => (adjacent.get(b.id)?.size ?? 0) - (adjacent.get(a.id)?.size ?? 0)).slice(0, 16);
  const owner = new Map<string, string>();
  const queue: string[] = [];
  for (const hub of hubs) { owner.set(hub.id, hub.id); queue.push(hub.id); }
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    for (const next of adjacent.get(id) ?? []) {
      if (!owner.has(next)) { owner.set(next, owner.get(id)!); queue.push(next); }
    }
  }
  const buckets = new Map<string, string[]>(hubs.map(hub => [hub.id, []]));
  for (const node of graph.nodes) {
    const hub = owner.get(node.id) ?? hubs[0]?.id;
    if (hub) { owner.set(node.id, hub); buckets.get(hub)!.push(node.id); }
  }
  const positions = new Map<string, Placed>();
  const groups: Group[] = [];
  const bottoms = [160, 160, 160, 160];
  const columnWidth = 1160, gap = 160;
  for (const [groupIndex, hub] of hubs.entries()) {
    const ids = buckets.get(hub.id) ?? [];
    const others = ids.filter(id => id !== hub.id).sort((a, b) =>
      (adjacent.get(b)?.size ?? 0) - (adjacent.get(a)?.size ?? 0) || (names.get(a) ?? a).localeCompare(names.get(b) ?? b));
    const column = bottoms.indexOf(Math.min(...bottoms));
    const x = 160 + column * (columnWidth + gap), y = bottoms[column];
    const h = 132 + Math.ceil(others.length / 6) * 68;
    groups.push({ id: hub.id, x, y, w: columnWidth, h, title: names.get(hub.id) ?? hub.id, count: ids.length, color: colors[groupIndex % colors.length] });
    positions.set(hub.id, { id: hub.id, nome: names.get(hub.id) ?? hub.id, x: x + 45, y: y + 80, hub: true });
    others.forEach((id, index) => positions.set(id, {
      id, nome: names.get(id) ?? id, x: x + 45 + (index % 6) * 183, y: y + 150 + Math.floor(index / 6) * 68, hub: false,
    }));
    bottoms[column] += h + gap;
  }
  const links = new Map<string, GroupLink>();
  for (const edge of graph.edges) {
    const a = owner.get(edge.a), b = owner.get(edge.b);
    if (!a || !b || a === b) continue;
    const pair = [a, b].sort();
    const key = pair.join('|'), link = links.get(key);
    if (link) link.count++;
    else links.set(key, { a: pair[0], b: pair[1], count: 1 });
  }
  return { positions, groups, links: [...links.values()], owner, width: 160 + 4 * (columnWidth + gap), height: Math.max(...bottoms) + 160 };
}

export function criarMapaAtlas(host: HTMLElement, graph: Graph, onChoose: (id: string) => void) {
  host.innerHTML = '<canvas class="atlas-map-canvas" tabindex="0" aria-label="Mapa completo. Arraste para mover; use a roda ou os botões para aproximar. Setas movem o mapa e zero mostra tudo."></canvas><div class="atlas-map-mini-wrap"><canvas class="atlas-map-mini" aria-label="Miniatura do mapa completo"></canvas><span>Mapa inteiro</span></div><div class="atlas-map-hint"></div>';
  const canvas = host.querySelector<HTMLCanvasElement>('.atlas-map-canvas')!;
  const mini = host.querySelector<HTMLCanvasElement>('.atlas-map-mini')!;
  const hint = host.querySelector<HTMLElement>('.atlas-map-hint')!;
  const ctx = canvas.getContext('2d')!, miniCtx = mini.getContext('2d')!;
  let current = graph, placed = layoutAtlas(graph), selected = '', x = 0, y = 0, scale = 1;
  const pointers = new Map<number, Point>();
  let moved = false, pinchDistance = 0;
  const size = () => ({ w: host.clientWidth, h: host.clientHeight });
  function resize(target: HTMLCanvasElement) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = target.clientWidth, h = target.clientHeight;
    if (target.width !== Math.round(w * dpr) || target.height !== Math.round(h * dpr)) {
      target.width = Math.round(w * dpr); target.height = Math.round(h * dpr);
    }
    return { w, h, dpr };
  }
  function fit() {
    const { w, h } = size();
    scale = Math.min((w - 36) / placed.width, (h - 36) / placed.height);
    x = (w - placed.width * scale) / 2; y = (h - placed.height * scale) / 2;
    draw();
  }
  function zoomAt(factor: number, px: number, py: number) {
    const next = Math.max(Math.min((size().w - 36) / placed.width, (size().h - 36) / placed.height) * .8, Math.min(3, scale * factor));
    x = px - (px - x) * next / scale; y = py - (py - y) * next / scale; scale = next; draw();
  }
  function draw() {
    if (!host.isConnected || !host.offsetWidth) return;
    const { w, h, dpr } = resize(canvas);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#11151c'; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    const overview = scale < .55;
    hint.textContent = overview
      ? `${placed.groups.length} regiões · ${current.nodes.length} nós · ${current.edges.length} relações. Aproxime ou toque numa região.`
      : 'Arraste para percorrer · roda ou pinça para zoom · toque num nó para destacar as ligações';
    const inView = (p: Point, margin = 30) => (p.x * scale + x >= -margin && p.x * scale + x <= w + margin && p.y * scale + y >= -margin && p.y * scale + y <= h + margin);
    const selectedEdges = current.edges.filter(edge => edge.a === selected || edge.b === selected);
    const neighbours = new Set(selectedEdges.flatMap(edge => [edge.a, edge.b]));
    if (overview) {
      const byId = new Map(placed.groups.map(group => [group.id, group]));
      for (const link of placed.links) {
        const a = byId.get(link.a), b = byId.get(link.b); if (!a || !b) continue;
        const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
        const horizontal = Math.abs(ac.x - bc.x) > Math.abs(ac.y - bc.y);
        const start = horizontal ? { x: ac.x + Math.sign(bc.x - ac.x) * a.w / 2, y: ac.y } : { x: ac.x, y: ac.y + Math.sign(bc.y - ac.y) * a.h / 2 };
        const end = horizontal ? { x: bc.x - Math.sign(bc.x - ac.x) * b.w / 2, y: bc.y } : { x: bc.x, y: bc.y - Math.sign(bc.y - ac.y) * b.h / 2 };
        ctx.beginPath(); ctx.moveTo(start.x, start.y);
        if (horizontal) ctx.bezierCurveTo((start.x + end.x) / 2, start.y, (start.x + end.x) / 2, end.y, end.x, end.y);
        else ctx.bezierCurveTo(start.x, (start.y + end.y) / 2, end.x, (start.y + end.y) / 2, end.x, end.y);
        ctx.strokeStyle = 'rgba(218,185,239,.42)'; ctx.lineWidth = Math.max(2 / scale, Math.min(18, 3 + Math.sqrt(link.count) * 2)); ctx.stroke();
      }
    }
    for (const group of placed.groups) {
      if ((group.x + group.w) * scale + x < 0 || group.x * scale + x > w || (group.y + group.h) * scale + y < 0 || group.y * scale + y > h) continue;
      ctx.fillStyle = '#202733'; ctx.strokeStyle = group.color; ctx.lineWidth = Math.max(1 / scale, 1.5);
      ctx.beginPath(); ctx.roundRect(group.x, group.y, group.w, group.h, 18); ctx.fill();
      ctx.save(); ctx.globalAlpha = .12; ctx.fillStyle = group.color; ctx.fill(); ctx.restore(); ctx.stroke();
      if (scale >= .75) { ctx.fillStyle = group.color; ctx.font = 'bold 20px system-ui'; ctx.fillText(`${group.title.slice(0, 68)} · ${group.count}`, group.x + 24, group.y + 36); }
    }
    if (!overview) {
      ctx.lineWidth = Math.max(.7, 1 / scale);
      ctx.strokeStyle = selected ? 'rgba(121,142,165,.10)' : 'rgba(172,191,211,.22)';
      ctx.beginPath();
      for (const edge of current.edges) {
        const a = placed.positions.get(edge.a), b = placed.positions.get(edge.b);
        if (!a || !b || (!inView(a) && !inView(b))) continue;
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
    }
    if (selected && !overview) {
      ctx.strokeStyle = '#ffd577'; ctx.lineWidth = Math.max(2, 3 / scale); ctx.beginPath();
      for (const edge of selectedEdges) {
        const a = placed.positions.get(edge.a), b = placed.positions.get(edge.b);
        if (a && b) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      }
      ctx.stroke();
    }
    if (scale >= .25) for (const node of placed.positions.values()) {
      if (!inView(node)) continue;
      const active = node.id === selected, linked = neighbours.has(node.id);
      ctx.beginPath(); ctx.arc(node.x, node.y, active ? 12 : node.hub ? 9 : linked ? 7 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = active ? '#fff4b0' : linked ? '#ffd577' : node.hub ? '#e6aa4e' : '#9cb1c8'; ctx.fill();
      if (active || (scale >= .65 && (node.hub || linked || scale >= 1.15))) {
        ctx.fillStyle = '#f5f1e9'; ctx.font = `${node.hub ? 'bold ' : ''}14px system-ui`;
        ctx.fillText(node.nome.length > 28 ? node.nome.slice(0, 27) + '…' : node.nome, node.x + 13, node.y - 8);
      }
    }
    ctx.restore();
    // Group names stay readable at the initial fit, when node labels would overlap.
    for (const group of placed.groups) {
      const gx = group.x * scale + x, gy = group.y * scale + y;
      if (gx > w || gy > h || gx + group.w * scale < 0 || gy + group.h * scale < 0) continue;
      if (scale < .75) {
        const label = group.title.length > 18 ? group.title.slice(0, 17) + '…' : group.title;
        ctx.fillStyle = group.color; ctx.font = 'bold 11px system-ui';
        ctx.fillText(label, gx + 5, gy + 14);
        if (group.h * scale >= 36) {
          ctx.fillStyle = '#e8eef6'; ctx.font = '10px system-ui';
          ctx.fillText(`${group.count} nós`, gx + 5, gy + 27);
        }
      }
    }
    const m = resize(mini), miniScale = Math.min((m.w - 12) / placed.width, (m.h - 12) / placed.height);
    miniCtx.setTransform(m.dpr, 0, 0, m.dpr, 0, 0); miniCtx.fillStyle = '#141b24'; miniCtx.fillRect(0, 0, m.w, m.h);
    miniCtx.save(); miniCtx.translate(6, 6); miniCtx.scale(miniScale, miniScale);
    for (const group of placed.groups) { miniCtx.fillStyle = group.color; miniCtx.fillRect(group.x, group.y, group.w, group.h); }
    miniCtx.strokeStyle = '#ffd577'; miniCtx.lineWidth = 2 / miniScale;
    miniCtx.strokeRect(-x / scale, -y / scale, w / scale, h / scale); miniCtx.restore();
  }
  function point(event: PointerEvent): Point { const rect = canvas.getBoundingClientRect(); return { x: event.clientX - rect.left, y: event.clientY - rect.top }; }
  canvas.addEventListener('pointerdown', event => { canvas.setPointerCapture(event.pointerId); pointers.set(event.pointerId, point(event)); moved = false; if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinchDistance = Math.hypot(a.x - b.x, a.y - b.y); } });
  canvas.addEventListener('pointermove', event => {
    const old = pointers.get(event.pointerId); if (!old) return;
    const next = point(event); pointers.set(event.pointerId, next);
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; const distance = Math.hypot(a.x - b.x, a.y - b.y); if (pinchDistance) zoomAt(distance / pinchDistance, (a.x + b.x) / 2, (a.y + b.y) / 2); pinchDistance = distance; moved = true; }
    else { x += next.x - old.x; y += next.y - old.y; if (Math.hypot(next.x - old.x, next.y - old.y) > 0) moved = true; draw(); }
  });
  canvas.addEventListener('pointerup', event => {
    const p = point(event); pointers.delete(event.pointerId);
    if (!moved) {
      const wx = (p.x - x) / scale, wy = (p.y - y) / scale;
      if (scale < .55) {
        const group = placed.groups.find(g => wx >= g.x && wx <= g.x + g.w && wy >= g.y && wy <= g.y + g.h);
        if (group) { scale = .7; x = size().w / 2 - (group.x + group.w / 2) * scale; y = size().h / 2 - (group.y + Math.min(group.h / 2, 500)) * scale; draw(); return; }
      }
      let nearest: Placed | undefined, distance = Infinity;
      for (const node of placed.positions.values()) { const d = Math.hypot(node.x - wx, node.y - wy); if (d < distance) { nearest = node; distance = d; } }
      if (nearest && distance < Math.max(18, 16 / scale)) onChoose(nearest.id);
    }
  });
  canvas.addEventListener('pointercancel', event => { pointers.delete(event.pointerId); });
  canvas.addEventListener('wheel', event => { event.preventDefault(); const rect = canvas.getBoundingClientRect(); zoomAt(Math.exp(-event.deltaY * .001), event.clientX - rect.left, event.clientY - rect.top); }, { passive: false });
  canvas.addEventListener('keydown', event => { const step = 80; if (event.key === '+' || event.key === '=') zoomAt(1.3, size().w / 2, size().h / 2); else if (event.key === '-') zoomAt(1 / 1.3, size().w / 2, size().h / 2); else if (event.key === '0') fit(); else if (event.key === 'ArrowLeft') x += step; else if (event.key === 'ArrowRight') x -= step; else if (event.key === 'ArrowUp') y += step; else if (event.key === 'ArrowDown') y -= step; else return; event.preventDefault(); draw(); });
  mini.addEventListener('click', event => { const rect = mini.getBoundingClientRect(), k = Math.min((mini.clientWidth - 12) / placed.width, (mini.clientHeight - 12) / placed.height); const wx = (event.clientX - rect.left - 6) / k, wy = (event.clientY - rect.top - 6) / k; x = size().w / 2 - wx * scale; y = size().h / 2 - wy * scale; draw(); });
  const observer = new ResizeObserver(() => draw()); observer.observe(host);
  requestAnimationFrame(fit);
  return {
    setGraph(next: Graph) { current = next; placed = layoutAtlas(next); selected = ''; if (host.offsetWidth) fit(); },
    select(id: string, focus = false) { selected = id; const p = placed.positions.get(id); if (focus && p) { scale = Math.max(scale, .9); x = size().w / 2 - p.x * scale; y = size().h / 2 - p.y * scale; } draw(); },
    fit,
    zoomBy(factor: number) { zoomAt(factor, size().w / 2, size().h / 2); },
    redraw: draw,
    destroy() { observer.disconnect(); },
  };
}
