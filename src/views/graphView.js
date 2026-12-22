import { GRAPH_ALGORITHMS, buildGraphFrames, sampleGraph, randomGraph, edgeKey } from '../algorithms/graph.js';
import { newSeed } from '../core/random.js';
import { el, sizeOf, clear, pointer } from '../core/svg.js';

const $ = (id) => document.getElementById(id);
const R = 18;
const MAX_NODES = 30;

/** Graph coordinates are stored in an 800 x 420 design space and scaled to fit. */
const DESIGN = { width: 800, height: 420 };

function fmt(d) {
  return d === undefined || d === Infinity ? '∞' : String(d);
}

export function describeStep(step, prevDist, algo) {
  if (!step) return 'Ready. Pick a start node and press play.';
  switch (step.type) {
    case 'discover':
      return step.from === null ? `Start at node ${step.node}.` : `Discover node ${step.node} from ${step.from}.`;
    case 'visit':
      return algo === 'bfs' ? `Dequeue node ${step.node} and look at its neighbours.` : `Visit node ${step.node}.`;
    case 'skip':
      return `Edge ${step.from}–${step.node}: node ${step.node} was already seen, skip it.`;
    case 'extract':
      return `Settle node ${step.node}: its shortest distance is ${step.dist}.`;
    case 'relax': {
      const before = fmt(prevDist?.[step.node]);
      return step.improved
        ? `Relax ${step.from}→${step.node}: ${step.dist} is better than ${before}, update.`
        : `Relax ${step.from}→${step.node}: ${step.dist} is not better than ${before}, keep.`;
    }
    case 'done':
      return 'Finished exploring everything reachable from the start.';
    default:
      return '';
  }
}

export function createGraphView({ player, setStatus }) {
  const svg = $('graph-canvas');
  const algoSelect = $('graph-algo');
  const state = {
    graph: sampleGraph(),
    algo: 'dijkstra',
    start: 0,
    target: 8,
    frames: [],
    index: 0,
    mode: 'move',
    selected: null,
    drag: null,
    scale: 1,
    offset: { x: 0, y: 0 },
  };

  for (const [k, a] of Object.entries(GRAPH_ALGORITHMS)) algoSelect.append(new Option(a.name, k));
  algoSelect.value = state.algo;

  function fillNodeSelects() {
    const ids = state.graph.nodes.map((n) => n.id);
    if (!ids.includes(state.start)) state.start = ids[0] ?? null;
    if (state.target !== null && !ids.includes(state.target)) state.target = ids.at(-1) ?? null;
    for (const [id, value, allowNone] of [
      ['graph-start', state.start, false],
      ['graph-target', state.target, true],
    ]) {
      const sel = $(id);
      sel.innerHTML = '';
      if (allowNone) sel.append(new Option('None', ''));
      for (const n of ids) sel.append(new Option(`Node ${n}`, n));
      sel.value = value === null ? '' : String(value);
    }
  }

  function rebuild() {
    $('graph-error').textContent = '';
    fillNodeSelects();
    const meta = GRAPH_ALGORITHMS[state.algo];
    $('graph-note').textContent = meta.note;
    $('graph-complexity').textContent = meta.complexity;
    $('graph-frontier-title').textContent = meta.frontierName;
    if (state.start === null) {
      state.frames = [{ step: null, nodeState: {}, treeEdges: [], activeEdge: null, dist: {}, current: null, frontier: [], path: [] }];
      player.load(state.frames);
      return;
    }
    try {
      const result = meta.run(state.graph, state.start);
      state.frames = buildGraphFrames(state.graph, result, state.target);
      state.result = result;
    } catch (err) {
      $('graph-error').textContent = err.message;
      state.frames = [{ step: null, nodeState: {}, treeEdges: [], activeEdge: null, dist: {}, current: null, frontier: [], path: [] }];
      state.result = null;
    }
    player.load(state.frames);
  }

  function computeTransform() {
    const { width, height } = sizeOf(svg);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const s = Math.min(width / (DESIGN.width + 60), height / (DESIGN.height + 60));
    state.scale = s;
    state.offset = { x: (width - DESIGN.width * s) / 2, y: (height - DESIGN.height * s) / 2 + 16 };
    return { width, height };
  }

  const toScreen = (n) => ({ x: state.offset.x + n.x * state.scale, y: state.offset.y + n.y * state.scale });
  const toDesign = (p) => ({
    x: Math.round(Math.min(DESIGN.width, Math.max(0, (p.x - state.offset.x) / state.scale))),
    y: Math.round(Math.min(DESIGN.height, Math.max(0, (p.y - state.offset.y) / state.scale))),
  });

  function render(frame, index) {
    state.index = index;
    clear(svg);
    const { width, height } = computeTransform();
    svg.append(el('rect', { class: 'bg', x: 0, y: 0, width, height, fill: 'transparent' }));
    const tree = new Set(frame.treeEdges);
    const pathEdges = new Set();
    for (let k = 1; k < frame.path.length; k++) pathEdges.add(edgeKey(frame.path[k - 1], frame.path[k]));
    const onPath = new Set(frame.path);
    const byId = new Map(state.graph.nodes.map((n) => [n.id, n]));

    if (state.graph.nodes.length === 0) {
      svg.append(el('text', { class: 'empty-hint', x: width / 2, y: height / 2 }, 'Choose "Add node" and click here to build a graph.'));
    }

    for (const e of state.graph.edges) {
      const a = toScreen(byId.get(e.from));
      const b = toScreen(byId.get(e.to));
      const key = edgeKey(e.from, e.to);
      let cls = 'edge';
      if (pathEdges.has(key)) cls += ' path';
      else if (frame.activeEdge === key) cls += ' active';
      else if (tree.has(key)) cls += ' tree';
      svg.append(el('line', { class: cls, x1: a.x, y1: a.y, x2: b.x, y2: b.y }));
      const hit = el('line', { class: 'edge hit', x1: a.x, y1: a.y, x2: b.x, y2: b.y, 'data-edge': key });
      svg.append(hit);
      if (state.algo === 'dijkstra') {
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const label = String(e.weight);
        svg.append(el('rect', { class: 'weight-bg', x: mx - 4 - label.length * 3.5, y: my - 9, width: 8 + label.length * 7, height: 18, rx: 5 }));
        svg.append(el('text', { class: 'weight-label', x: mx, y: my }, label));
      }
    }

    for (const n of state.graph.nodes) {
      const p = toScreen(n);
      const st = frame.nodeState[n.id] ?? 'idle';
      const cls = ['node'];
      if (st === 'frontier') cls.push('frontier');
      if (st === 'current') cls.push('processing');
      if (st === 'visited') cls.push('visited');
      if (onPath.has(n.id)) cls.push('on-path');
      if (state.selected === n.id) cls.push('selected');
      const g = el('g', { class: cls.join(' '), transform: `translate(${p.x} ${p.y})`, 'data-node': n.id });
      g.append(el('circle', { r: R }));
      g.append(el('text', {}, String(n.id)));
      const d = frame.dist[n.id];
      if (d !== undefined || state.algo === 'dijkstra') {
        const label = state.algo === 'dijkstra' ? `d=${fmt(d)}` : state.algo === 'bfs' ? `hops ${fmt(d)}` : `depth ${fmt(d)}`;
        g.append(el('text', { class: 'dist', y: R + 13 }, label));
      }
      if (n.id === state.start) g.append(el('text', { class: 'dist', y: -R - 8 }, 'start'));
      else if (n.id === state.target) g.append(el('text', { class: 'dist', y: -R - 8 }, 'target'));
      svg.append(g);
    }

    // Side panel
    const frontier = $('graph-frontier');
    frontier.innerHTML = '';
    for (const item of frame.frontier) {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = typeof item === 'object' ? `${item.node} (${item.dist})` : item;
      frontier.append(chip);
    }
    const prev = state.frames[Math.max(0, index - 1)];
    if (frame.step?.type === 'result') {
      $('graph-result').innerHTML = '';
      const order = state.result?.order ?? [];
      const lines = [`Visit order: ${order.join(' → ')}`];
      if (state.target !== null) {
        if (frame.path.length) {
          const cost = state.algo === 'dijkstra' ? `, total weight ${frame.dist[state.target]}` : `, ${frame.path.length - 1} edges`;
          lines.push(`Path to ${state.target}: ${frame.path.join(' → ')}${cost}`);
        } else {
          lines.push(`Node ${state.target} cannot be reached from ${state.start}.`);
        }
      }
      for (const l of lines) {
        const p = document.createElement('div');
        p.textContent = l;
        $('graph-result').append(p);
      }
      setStatus(lines.at(-1));
    } else {
      $('graph-result').textContent = index === 0 ? 'Press play to run the algorithm.' : 'Running…';
      setStatus(describeStep(frame.step, prev?.dist, state.algo));
    }
  }

  function rerender() {
    if (state.frames.length) render(state.frames[state.index], state.index);
  }

  // Editing
  function setMode(mode) {
    state.mode = mode;
    state.selected = null;
    svg.setAttribute('class', `canvas mode-${mode}`);
    for (const b of document.querySelectorAll('.tool')) b.classList.toggle('active', b.dataset.mode === mode);
    rerender();
  }

  function nodeFromEvent(e) {
    const g = e.target.closest?.('[data-node]');
    return g ? Number(g.dataset.node) : null;
  }

  function weightValue() {
    const w = Number($('graph-weight').value);
    if (!Number.isFinite(w) || w < 0) return null;
    return Math.min(99, Math.round(w));
  }

  svg.addEventListener('pointerdown', (e) => {
    const id = nodeFromEvent(e);
    const edgeEl = e.target.closest?.('[data-edge]');
    player.pause();
    if (state.mode === 'move' && id !== null) {
      state.drag = id;
      svg.setPointerCapture(e.pointerId);
      return;
    }
    if (state.mode === 'node' && id === null) {
      if (state.graph.nodes.length >= MAX_NODES) {
        $('graph-error').textContent = `Up to ${MAX_NODES} nodes.`;
        return;
      }
      const p = toDesign(pointer(svg, e));
      const nextId = state.graph.nodes.reduce((m, n) => Math.max(m, n.id), -1) + 1;
      state.graph.nodes.push({ id: nextId, ...p });
      rebuild();
      return;
    }
    if (state.mode === 'edge' && id !== null) {
      if (state.selected === null) {
        state.selected = id;
        rerender();
        return;
      }
      if (state.selected !== id) {
        const w = weightValue();
        if (w === null) {
          $('graph-error').textContent = 'Weight must be a number from 0 to 99.';
          return;
        }
        const key = edgeKey(state.selected, id);
        const existing = state.graph.edges.find((x) => edgeKey(x.from, x.to) === key);
        if (existing) existing.weight = w;
        else state.graph.edges.push({ from: Math.min(state.selected, id), to: Math.max(state.selected, id), weight: w });
      }
      state.selected = null;
      rebuild();
      return;
    }
    if (state.mode === 'delete') {
      if (id !== null) {
        state.graph.nodes = state.graph.nodes.filter((n) => n.id !== id);
        state.graph.edges = state.graph.edges.filter((x) => x.from !== id && x.to !== id);
        rebuild();
      } else if (edgeEl) {
        const key = edgeEl.dataset.edge;
        state.graph.edges = state.graph.edges.filter((x) => edgeKey(x.from, x.to) !== key);
        rebuild();
      }
    }
  });

  svg.addEventListener('pointermove', (e) => {
    if (state.drag === null) return;
    const n = state.graph.nodes.find((x) => x.id === state.drag);
    Object.assign(n, toDesign(pointer(svg, e)));
    rerender();
  });

  const endDrag = () => {
    state.drag = null;
  };
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);

  for (const b of document.querySelectorAll('.tool')) b.addEventListener('click', () => setMode(b.dataset.mode));

  algoSelect.addEventListener('change', () => {
    state.algo = algoSelect.value;
    rebuild();
  });
  $('graph-start').addEventListener('change', (e) => {
    state.start = Number(e.target.value);
    rebuild();
  });
  $('graph-target').addEventListener('change', (e) => {
    state.target = e.target.value === '' ? null : Number(e.target.value);
    rebuild();
  });
  $('graph-sample').addEventListener('click', () => {
    state.graph = sampleGraph();
    state.start = 0;
    state.target = 8;
    rebuild();
  });
  $('graph-random').addEventListener('click', () => {
    state.graph = randomGraph(12, newSeed(), DESIGN.width, DESIGN.height);
    state.start = 0;
    state.target = 11;
    rebuild();
  });

  setMode('move');

  return {
    name: 'graph',
    activate() {
      if (state.frames.length === 0) rebuild();
      else {
        player.load(state.frames);
        player.seek(state.index);
      }
    },
    render,
    resize: rerender,
  };
}
