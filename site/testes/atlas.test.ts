import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { extrairAtlas } from '../src/atlas-dados.ts';
import { layoutAtlas } from '../scripts/atlas-layout.ts';

test('o mapa completo posiciona todos os nós dos dois diagramas', () => {
  const source = readFileSync(resolve('..', 'docs', 'PLANO_RECONSTRUCAO_EVENTO_HISTORICO_BALUARTE.md'), 'utf8');
  for (const graph of extrairAtlas(source)) {
    const map = layoutAtlas(graph);
    assert.equal(Object.keys(map.nodes).length, graph.nodes.length);
    assert.equal(map.edges.length, graph.edges.length);
    assert.ok(map.width > 0 && map.height > 0);
    for (const node of graph.nodes) {
      const point = map.nodes[node.id];
      assert.ok(point, `nó ausente: ${node.id}`);
      assert.ok(point.x >= 0 && point.x <= map.width && point.y >= 0 && point.y <= map.height);
    }
    for (const [index, edge] of graph.edges.entries()) {
      assert.ok(map.nodes[edge.a] && map.nodes[edge.b]);
      assert.ok(map.edges[index].points.length >= 2);
    }
  }
});
