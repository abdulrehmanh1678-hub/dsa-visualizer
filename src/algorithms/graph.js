import { MinHeap } from '../core/minheap.js';
import { mulberry32, randomInt } from '../core/random.js';

/**
 * Weighted graph plus BFS, DFS and Dijkstra with step recording.
 *
 * A graph is plain data: { nodes: [{ id, x, y }], edges: [{ from, to, weight }], directed }.
 * Neighbours are always visited in ascending id order so results are deterministic.
 *
 * Step types:
 *   { type: 'visit',    node, frontier }            // node is processed
 *   { type: 'discover', node, from, frontier }      // edge from -> node first reaches node
 *   { type: 'skip',     node, from }                // edge to an already-seen node
 *   { type: 'extract',  node, dist, frontier }      // Dijkstra pops the closest node
 *   { type: 'relax',    from, node, dist, improved, frontier }
 *   { type: 'done' }
 *
 * `frontier` is a snapshot of the queue, stack or priority queue.
 */

export function edgeKey(a, b, directed = false) {
  if (directed) return `${a}->${b}`;
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function adjacency(graph) {
  const adj = new Map(graph.nodes.map((n) => [n.id, []]));
  for (const e of graph.edges) {
    if (!adj.has(e.from) || !adj.has(e.to)) {
      throw new Error(`Edge ${e.from}-${e.to} uses an unknown node`);
    }
    adj.get(e.from).push({ to: e.to, weight: e.weight });
    if (!graph.directed) adj.get(e.to).push({ to: e.from, weight: e.weight });
  }
  for (const list of adj.values()) list.sort((x, y) => x.to - y.to);
  return adj;
}

function assertNode(graph, id) {
  if (!graph.nodes.some((n) => n.id === id)) throw new Error(`Unknown start node ${id}`);
}

export function bfs(graph, start) {
  assertNode(graph, start);
  const adj = adjacency(graph);
  const steps = [];
  const seen = new Set([start]);
  const parent = new Map([[start, null]]);
  const order = [];
  const queue = [start];
  steps.push({ type: 'discover', node: start, from: null, frontier: [...queue] });
  while (queue.length) {
    const u = queue.shift();
    order.push(u);
    steps.push({ type: 'visit', node: u, frontier: [...queue] });
    for (const { to } of adj.get(u)) {
      if (seen.has(to)) {
        steps.push({ type: 'skip', node: to, from: u });
        continue;
      }
      seen.add(to);
      parent.set(to, u);
      queue.push(to);
      steps.push({ type: 'discover', node: to, from: u, frontier: [...queue] });
    }
  }
  steps.push({ type: 'done' });
  return { steps, order, parent };
}

export function dfs(graph, start) {
  assertNode(graph, start);
  const adj = adjacency(graph);
  const steps = [];
  const seen = new Set();
  const parent = new Map([[start, null]]);
  const order = [];
  const stack = [];

  function visit(u) {
    seen.add(u);
    stack.push(u);
    order.push(u);
    steps.push({ type: 'visit', node: u, frontier: [...stack] });
    for (const { to } of adj.get(u)) {
      if (seen.has(to)) {
        steps.push({ type: 'skip', node: to, from: u });
        continue;
      }
      parent.set(to, u);
      steps.push({ type: 'discover', node: to, from: u, frontier: [...stack] });
      visit(to);
    }
    stack.pop();
  }

  steps.push({ type: 'discover', node: start, from: null, frontier: [] });
  visit(start);
  steps.push({ type: 'done' });
  return { steps, order, parent };
}

export function dijkstra(graph, start) {
  assertNode(graph, start);
  for (const e of graph.edges) {
    if (e.weight < 0) throw new Error('Dijkstra needs non-negative edge weights');
  }
  const adj = adjacency(graph);
  const steps = [];
  const dist = new Map(graph.nodes.map((n) => [n.id, Infinity]));
  const parent = new Map([[start, null]]);
  const done = new Set();
  const order = [];
  const pq = new MinHeap();
  dist.set(start, 0);
  pq.push(start, 0);
  const frontier = () => pq.toArray().map(({ value, priority }) => ({ node: value, dist: priority }));

  while (pq.size) {
    const { value: u, priority: d } = pq.pop();
    if (done.has(u) || d > dist.get(u)) continue; // stale queue entry
    done.add(u);
    order.push(u);
    steps.push({ type: 'extract', node: u, dist: d, frontier: frontier() });
    for (const { to, weight } of adj.get(u)) {
      if (done.has(to)) continue;
      const nd = d + weight;
      const improved = nd < dist.get(to);
      if (improved) {
        dist.set(to, nd);
        parent.set(to, u);
        pq.push(to, nd);
      }
      steps.push({ type: 'relax', from: u, node: to, dist: nd, improved, frontier: frontier() });
    }
  }
  steps.push({ type: 'done' });
  return { steps, order, dist, parent };
}

/** Walk the parent map back from `target`. Returns [] when unreachable. */
export function pathTo(parent, target) {
  if (!parent.has(target)) return [];
  const path = [];
  for (let cur = target; cur !== null; cur = parent.get(cur)) path.push(cur);
  return path.reverse();
}

export const GRAPH_ALGORITHMS = {
  bfs: {
    name: 'Breadth-first search',
    run: bfs,
    frontierName: 'Queue',
    complexity: 'O(V + E) time, O(V) space',
    note: 'Explores in rings around the start. Finds the fewest-edges path in an unweighted graph.',
  },
  dfs: {
    name: 'Depth-first search',
    run: dfs,
    frontierName: 'Call stack',
    complexity: 'O(V + E) time, O(V) space',
    note: 'Goes as deep as it can before backtracking. Basis for cycle detection and topological sort.',
  },
  dijkstra: {
    name: "Dijkstra's shortest path",
    run: dijkstra,
    frontierName: 'Priority queue',
    complexity: 'O((V + E) log V) time with a binary heap',
    note: 'Always settles the closest unsettled node next. Needs non-negative weights.',
  },
};

/**
 * Replay steps into frames for rendering. Each frame lists node states
 * (frontier, visited, current), highlighted edges, distances and the frontier.
 */
export function buildGraphFrames(graph, result, target = null) {
  const frames = [];
  const nodeState = new Map(graph.nodes.map((n) => [n.id, 'idle']));
  const liveParent = new Map(); // node -> parent on the current search tree
  const dist = new Map();
  let current = null;
  let frontier = [];
  const treeEdges = () => [...liveParent].map(([child, par]) => edgeKey(par, child, graph.directed));
  const snapshot = (step, extra = {}) =>
    frames.push({
      step,
      nodeState: Object.fromEntries(nodeState),
      treeEdges: treeEdges(),
      activeEdge: extra.activeEdge ?? null,
      dist: Object.fromEntries(dist),
      current,
      frontier,
      path: extra.path ?? [],
    });

  snapshot(null);
  for (const step of result.steps) {
    let activeEdge = null;
    switch (step.type) {
      case 'discover':
        if (nodeState.get(step.node) !== 'visited') nodeState.set(step.node, 'frontier');
        if (step.from !== null) {
          liveParent.set(step.node, step.from);
          activeEdge = edgeKey(step.from, step.node, graph.directed);
          // BFS: hop count. DFS: depth in the search tree.
          dist.set(step.node, (dist.get(step.from) ?? 0) + 1);
        } else {
          dist.set(step.node, 0);
        }
        frontier = step.frontier;
        break;
      case 'visit':
      case 'extract':
        if (current !== null && nodeState.get(current) === 'current') nodeState.set(current, 'visited');
        current = step.node;
        nodeState.set(step.node, 'current');
        if (step.type === 'extract') dist.set(step.node, step.dist);
        frontier = step.frontier;
        break;
      case 'relax':
        activeEdge = edgeKey(step.from, step.node, graph.directed);
        if (step.improved) {
          dist.set(step.node, step.dist);
          nodeState.set(step.node, 'frontier');
          liveParent.set(step.node, step.from);
        }
        frontier = step.frontier;
        break;
      case 'skip':
        activeEdge = edgeKey(step.from, step.node, graph.directed);
        break;
      case 'done':
        if (current !== null) nodeState.set(current, 'visited');
        current = null;
        frontier = [];
        break;
      default:
        throw new Error(`Unknown step type: ${step.type}`);
    }
    snapshot(step, { activeEdge });
  }

  const path = target !== null ? pathTo(result.parent, target) : [];
  snapshot({ type: 'result' }, { path });
  return frames;
}

/** A hand-placed example graph that shows the difference between the algorithms. */
export function sampleGraph() {
  const nodes = [
    { id: 0, x: 90, y: 200 },
    { id: 1, x: 230, y: 80 },
    { id: 2, x: 230, y: 320 },
    { id: 3, x: 400, y: 70 },
    { id: 4, x: 400, y: 210 },
    { id: 5, x: 400, y: 340 },
    { id: 6, x: 570, y: 120 },
    { id: 7, x: 570, y: 300 },
    { id: 8, x: 720, y: 210 },
  ];
  const edges = [
    [0, 1, 4],
    [0, 2, 2],
    [1, 3, 5],
    [1, 4, 10],
    [2, 4, 3],
    [2, 5, 8],
    [3, 6, 3],
    [4, 6, 4],
    [4, 7, 6],
    [5, 7, 1],
    [6, 8, 7],
    [7, 8, 2],
    [1, 2, 1],
  ].map(([from, to, weight]) => ({ from, to, weight }));
  return { nodes, edges, directed: false };
}

/**
 * Random connected graph: a random spanning tree plus a few extra edges.
 * Nodes are spread over a jittered grid inside width x height.
 */
export function randomGraph(count, seed, width = 800, height = 420) {
  const rng = mulberry32(seed);
  const cols = Math.ceil(Math.sqrt(count * (width / height)));
  const rows = Math.ceil(count / cols);
  const cellW = width / cols;
  const cellH = height / rows;
  const nodes = [];
  for (let i = 0; i < count; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    nodes.push({
      id: i,
      x: Math.round(cellW * (c + 0.5) + (rng() - 0.5) * cellW * 0.5),
      y: Math.round(cellH * (r + 0.5) + (rng() - 0.5) * cellH * 0.5),
    });
  }
  const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const keys = new Set();
  const edges = [];
  const add = (a, b) => {
    const k = edgeKey(a, b);
    if (a === b || keys.has(k)) return;
    keys.add(k);
    const w = Math.max(1, Math.round(Math.sqrt(dist2(nodes[a], nodes[b])) / 40) + randomInt(rng, 0, 3));
    edges.push({ from: Math.min(a, b), to: Math.max(a, b), weight: w });
  };
  // Spanning tree: connect each node to its nearest earlier node.
  for (let i = 1; i < count; i++) {
    let best = 0;
    for (let j = 1; j < i; j++) if (dist2(nodes[i], nodes[j]) < dist2(nodes[i], nodes[best])) best = j;
    add(i, best);
  }
  // Extra edges to nearby nodes to create cycles.
  const extra = Math.floor(count * 0.6);
  for (let k = 0; k < extra; k++) {
    const a = randomInt(rng, 0, count - 1);
    const near = nodes
      .filter((n) => n.id !== a)
      .sort((p, q) => dist2(nodes[a], p) - dist2(nodes[a], q))
      .slice(0, 3);
    add(a, near[randomInt(rng, 0, near.length - 1)].id);
  }
  return { nodes, edges, directed: false };
}
