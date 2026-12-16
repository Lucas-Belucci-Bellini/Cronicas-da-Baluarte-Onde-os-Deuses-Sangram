import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { extrairAtlas } from '../src/atlas-dados.ts';
import { layoutAtlas } from '../src/atlas-mapa.ts';

test('o mapa completo posiciona todos os nós dos dois diagramas', () => {
  const source = readFileSync(resolve('..', 'docs', 'PLANO_RECONSTRUCAO_EVENTO_HISTORICO_BALUARTE.md'), 'utf8');
  for (const graph of extrairAtlas(source)) {
    const map = layoutAtlas(graph);
    assert.equal(map.positions.size, graph.nodes.length);
    assert.equal(map.groups.reduce((total, group) => total + group.count, 0), graph.nodes.length);
    assert.equal(map.links.reduce((total, link) => total + link.count, 0),
      graph.edges.filter(edge => map.owner.get(edge.a) !== map.owner.get(edge.b)).length);
    assert.ok(map.width > 0 && map.height > 0);
    for (const node of graph.nodes) {
      const point = map.positions.get(node.id);
      assert.ok(point, `nó ausente: ${node.id}`);
      assert.ok(point.x >= 0 && point.x <= map.width && point.y >= 0 && point.y <= map.height);
    }
    for (const edge of graph.edges) {
      assert.ok(map.positions.has(edge.a) && map.positions.has(edge.b));
    }
  }
});
