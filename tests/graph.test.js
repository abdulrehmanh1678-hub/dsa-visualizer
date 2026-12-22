import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  adjacency,
  bfs,
  dfs,
  dijkstra,
  pathTo,
  buildGraphFrames,
  sampleGraph,
  randomGraph,
  edgeKey,
  GRAPH_ALGORITHMS,
} from '../src/algorithms/graph.js';

const g = (edges, n, directed = false) => ({
  nodes: Array.from({ length: n }, (_, id) => ({ id, x: 0, y: 0 })),
  edges: edges.map(([from, to, weight = 1]) => ({ from, to, weight })),
  directed,
});

// 0 - 1 - 3
// |   |
// 2 - 4   5 (isolated)
const small = g(
  [
    [0, 1],
    [0, 2],
    [1, 3],
    [1, 4],
    [2, 4],
  ],
  6,
);

/** Bellman-Ford as an independent oracle for Dijkstra. */
function bellmanFord(graph, start) {
  const dist = new Map(graph.nodes.map((n) => [n.id, Infinity]));
  dist.set(start, 0);
  const edges = graph.directed
    ? graph.edges
    : graph.edges.flatMap((e) => [e, { from: e.to, to: e.from, weight: e.weight }]);
  for (let i = 0; i < graph.nodes.length - 1; i++) {
    for (const e of edges) {
      if (dist.get(e.from) + e.weight < dist.get(e.to)) dist.set(e.to, dist.get(e.from) + e.weight);
    }
  }
  return dist;
}

describe('adjacency', () => {
  test('is symmetric for undirected graphs and sorted', () => {
    const adj = adjacency(small);
    assert.deepEqual(adj.get(1).map((x) => x.to), [0, 3, 4]);
    assert.deepEqual(adj.get(5), []);
  });

  test('is one-way for directed graphs', () => {
    const adj = adjacency(g([[0, 1]], 2, true));
    assert.deepEqual(adj.get(0).map((x) => x.to), [1]);
    assert.deepEqual(adj.get(1), []);
  });

  test('rejects edges to unknown nodes', () => {
    assert.throws(() => adjacency(g([[0, 9]], 2)), /unknown node/);
  });
});

describe('BFS', () => {
  test('visits in breadth-first order', () => {
    assert.deepEqual(bfs(small, 0).order, [0, 1, 2, 3, 4]);
  });

  test('parent map gives the fewest-edges path', () => {
    const { parent } = bfs(small, 0);
    assert.deepEqual(pathTo(parent, 4), [0, 1, 4]);
    assert.deepEqual(pathTo(parent, 5), []);
  });

  test('unknown start node throws', () => {
    assert.throws(() => bfs(small, 42), /Unknown start/);
  });

  test('queue snapshots are recorded', () => {
    const visits = bfs(small, 0).steps.filter((s) => s.type === 'visit');
    assert.deepEqual(visits[0].frontier, []);
    const firstDiscovers = bfs(small, 0).steps.filter((s) => s.type === 'discover');
    assert.deepEqual(firstDiscovers.at(-1).frontier.length > 0, true);
  });
});

describe('DFS', () => {
  test('visits in depth-first order', () => {
    assert.deepEqual(dfs(small, 0).order, [0, 1, 3, 4, 2]);
  });

  test('only reaches the connected component', () => {
    assert.deepEqual(dfs(small, 5).order, [5]);
  });

  test('handles a long path without issues', () => {
    const n = 500;
    const line = g(
      Array.from({ length: n - 1 }, (_, i) => [i, i + 1]),
      n,
    );
    assert.equal(dfs(line, 0).order.length, n);
  });
});

describe('Dijkstra', () => {
  test('finds shortest distances on the sample graph', () => {
    const graph = sampleGraph();
    const { dist, parent } = dijkstra(graph, 0);
    const oracle = bellmanFord(graph, 0);
    for (const n of graph.nodes) assert.equal(dist.get(n.id), oracle.get(n.id), `node ${n.id}`);
    assert.equal(dist.get(8), 13);
    assert.deepEqual(pathTo(parent, 8), [0, 2, 4, 7, 8]);
  });

  test('matches Bellman-Ford on 100 random graphs', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const graph = randomGraph(4 + (seed % 12), seed);
      const { dist } = dijkstra(graph, 0);
      const oracle = bellmanFord(graph, 0);
      for (const n of graph.nodes) assert.equal(dist.get(n.id), oracle.get(n.id), `seed ${seed}`);
    }
  });

  test('works on directed graphs', () => {
    const graph = g(
      [
        [0, 1, 5],
        [0, 2, 1],
        [2, 1, 1],
        [1, 0, 1],
      ],
      3,
      true,
    );
    assert.deepEqual([...dijkstra(graph, 0).dist.values()], [0, 2, 1]);
  });

  test('unreachable nodes stay at infinity', () => {
    assert.equal(dijkstra(small, 0).dist.get(5), Infinity);
  });

  test('rejects negative weights', () => {
    assert.throws(() => dijkstra(g([[0, 1, -1]], 2), 0), /non-negative/);
  });

  test('records relaxations', () => {
    const relax = dijkstra(sampleGraph(), 0).steps.filter((s) => s.type === 'relax');
    assert.ok(relax.some((s) => s.improved));
    assert.ok(relax.some((s) => !s.improved));
  });
});

describe('frames', () => {
  for (const [key, algo] of Object.entries(GRAPH_ALGORITHMS)) {
    test(`${key}: frames end with every reachable node visited and the path shown`, () => {
      const graph = sampleGraph();
      const result = algo.run(graph, 0);
      const frames = buildGraphFrames(graph, result, 8);
      assert.equal(frames.length, result.steps.length + 2);
      const last = frames.at(-1);
      for (const n of graph.nodes) assert.equal(last.nodeState[n.id], 'visited', `node ${n.id}`);
      assert.equal(last.path[0], 0);
      assert.equal(last.path.at(-1), 8);
      assert.equal(last.treeEdges.length, graph.nodes.length - 1);
    });
  }

  test('dijkstra frames keep one tree edge per node', () => {
    const graph = sampleGraph();
    for (const f of buildGraphFrames(graph, dijkstra(graph, 0))) {
      const children = f.treeEdges.length;
      assert.ok(children <= graph.nodes.length - 1);
    }
  });
});

describe('graph generators', () => {
  test('random graphs are connected and reproducible', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const graph = randomGraph(10, seed);
      assert.equal(bfs(graph, 0).order.length, 10, `seed ${seed}`);
      assert.deepEqual(randomGraph(10, seed), graph);
      const keys = graph.edges.map((e) => edgeKey(e.from, e.to));
      assert.equal(new Set(keys).size, keys.length, 'no duplicate edges');
      assert.ok(graph.edges.every((e) => e.weight >= 1));
    }
  });

  test('edgeKey is order-independent only for undirected graphs', () => {
    assert.equal(edgeKey(3, 1), edgeKey(1, 3));
    assert.notEqual(edgeKey(3, 1, true), edgeKey(1, 3, true));
  });
});
