import { BST, TRAVERSALS, layoutTree } from '../algorithms/bst.js';
import { mulberry32, newSeed } from '../core/random.js';
import { el, sizeOf, clear } from '../core/svg.js';

const $ = (id) => document.getElementById(id);
const MAX_NODES = 63;

/**
 * Turn a BST operation into frames. While the search path is shown the
 * original tree is drawn; once the change happens the new tree is drawn.
 * Exported for tests.
 */
export function operationFrames(tree, op, value) {
  const base = { tree, path: [], current: null, found: null, removed: null, successor: null, output: [] };
  const frames = [{ ...base, message: `${op[0].toUpperCase()}${op.slice(1)} ${value}.` }];
  let result;
  if (op === 'insert') result = tree.insert(value);
  else if (op === 'delete') result = tree.delete(value);
  else result = tree.search(value);

  const path = [];
  let successor = null;
  let removed = null;
  for (const s of result.steps) {
    switch (s.type) {
      case 'visit': {
        const msg =
          successor === null && removed !== null
            ? `Look for the in-order successor: ${s.value}.`
            : value === s.value
              ? `${s.value} equals ${value}.`
              : `${value} ${value < s.value ? '<' : '>'} ${s.value}, go ${value < s.value ? 'left' : 'right'}.`;
        path.push(s.value);
        frames.push({ ...base, path: [...path], current: s.value, removed, message: msg });
        break;
      }
      case 'found':
        removed = op === 'delete' ? s.value : null;
        frames.push({
          ...base,
          path: [...path],
          found: op === 'delete' ? null : s.value,
          removed,
          message: op === 'delete' ? `Found ${s.value}.` : `Found ${s.value} after ${path.length} comparisons.`,
        });
        break;
      case 'not-found':
        frames.push({ ...base, path: [...path], message: `${s.value} is not in the tree.` });
        break;
      case 'duplicate':
        frames.push({ ...base, path: [...path], found: s.value, message: `${s.value} is already in the tree.` });
        break;
      case 'successor':
        successor = s.value;
        frames.push({
          ...base,
          path: [...path],
          removed,
          successor,
          message: `${removed} has two children. Its successor ${s.value} takes its place.`,
        });
        break;
      case 'insert':
        frames.push({ ...base, tree: result.tree, found: s.value, message: `Insert ${s.value} here.` });
        break;
      case 'remove':
        frames.push({
          ...base,
          tree: result.tree,
          found: successor,
          message: successor !== null ? `Replaced ${s.value} with ${successor}.` : `Removed ${s.value}.`,
        });
        break;
      default:
        break;
    }
  }
  return { frames, tree: result.tree ?? tree };
}

export function traversalFrames(tree, kind) {
  const order = tree[kind]();
  const frames = [{ tree, path: [], current: null, found: null, removed: null, successor: null, output: [], message: `${TRAVERSALS[kind].name} traversal.` }];
  const out = [];
  for (const v of order) {
    out.push(v);
    frames.push({
      tree,
      path: [],
      visited: [...out],
      current: v,
      found: null,
      removed: null,
      successor: null,
      output: [...out],
      message: `Visit ${v}.`,
    });
  }
  frames.push({ tree, path: [], visited: [...out], current: null, found: null, removed: null, successor: null, output: [...out], message: `Done: ${out.join(', ') || 'empty tree'}.` });
  return frames;
}

export function parseValue(text) {
  const v = Number(text);
  if (text.trim() === '' || !Number.isInteger(v)) throw new Error('Enter a whole number.');
  if (v < 0 || v > 999) throw new Error('Use a value from 0 to 999.');
  return v;
}

function randomTree(seed, count = 12) {
  const rng = mulberry32(seed);
  let tree = new BST();
  while (tree.size < count) tree = tree.insert(Math.floor(rng() * 99) + 1).tree;
  return tree;
}

export function createBstView({ player, setStatus }) {
  const svg = $('bst-canvas');
  const state = {
    tree: BST.from([50, 30, 70, 20, 40, 60, 80, 35, 65]),
    frames: [],
    index: 0,
  };

  const travSelect = $('bst-traversal');
  for (const [k, t] of Object.entries(TRAVERSALS)) travSelect.append(new Option(t.name, k));
  const showNote = () => ($('bst-traversal-note').textContent = TRAVERSALS[travSelect.value].note);
  travSelect.addEventListener('change', showNote);
  showNote();

  function load(frames) {
    state.frames = frames;
    player.load(frames);
  }

  function idle() {
    load([{ tree: state.tree, path: [], current: null, found: null, removed: null, successor: null, output: [], message: 'Insert, delete or search a value.' }]);
  }

  function run(op) {
    $('bst-error').textContent = '';
    let value;
    try {
      value = parseValue($('bst-value').value);
    } catch (err) {
      $('bst-error').textContent = err.message;
      return;
    }
    if (op === 'insert' && state.tree.size >= MAX_NODES && !state.tree.search(value).found) {
      $('bst-error').textContent = `The tree is full (${MAX_NODES} nodes). Delete some first.`;
      return;
    }
    const { frames, tree } = operationFrames(state.tree, op, value);
    state.tree = tree;
    load(frames);
    player.play();
    $('bst-value').select();
  }

  function render(frame, index) {
    state.index = index;
    clear(svg);
    const { width, height } = sizeOf(svg);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const { nodes, edges } = layoutTree(frame.tree);
    $('bst-size').textContent = frame.tree.size;
    $('bst-height').textContent = frame.tree.height;

    const out = $('bst-output');
    out.innerHTML = '';
    frame.output.forEach((v, k) => {
      const chip = document.createElement('span');
      chip.className = `chip${k === frame.output.length - 1 && frame.current === v ? ' hot' : ''}`;
      chip.textContent = v;
      out.append(chip);
    });

    setStatus(frame.message);
    if (nodes.length === 0) {
      svg.append(el('text', { class: 'empty-hint', x: width / 2, y: height / 2 }, 'The tree is empty. Insert a value to start.'));
      return;
    }

    const depth = Math.max(...nodes.map((n) => n.depth)) + 1;
    const r = Math.max(12, Math.min(22, (width / (nodes.length + 1)) * 0.42));
    const xStep = (width - 40) / nodes.length;
    const yStep = Math.min(100, (height - 90) / Math.max(1, depth - 1));
    const pos = new Map(nodes.map((n) => [n.value, { x: 20 + xStep * (n.x + 0.5), y: 44 + n.y * yStep }]));
    const path = new Set(frame.path);
    const visited = new Set(frame.visited ?? []);

    for (const e of edges) {
      const a = pos.get(e.from);
      const b = pos.get(e.to);
      const onPath = path.has(e.from) && path.has(e.to);
      svg.append(el('line', { class: `edge${onPath ? ' path' : ''}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y }));
    }
    for (const n of nodes) {
      const p = pos.get(n.value);
      const cls = ['node'];
      if (path.has(n.value)) cls.push('path');
      if (visited.has(n.value)) cls.push('visited');
      if (frame.current === n.value) cls.push('current');
      if (frame.found === n.value) cls.push('found');
      if (frame.removed === n.value) cls.push('removed');
      if (frame.successor === n.value) cls.push('successor');
      const g = el('g', { class: cls.join(' '), transform: `translate(${p.x} ${p.y})` });
      g.append(el('circle', { r }));
      g.append(el('text', { style: r < 16 ? 'font-size:11px' : null }, String(n.value)));
      svg.append(g);
    }
  }

  $('bst-form').addEventListener('submit', (e) => {
    e.preventDefault();
    run('insert');
  });
  for (const b of document.querySelectorAll('#bst-form [data-op]')) {
    if (b.dataset.op !== 'insert') b.addEventListener('click', () => run(b.dataset.op));
  }
  $('bst-random').addEventListener('click', () => {
    state.tree = randomTree(newSeed());
    idle();
  });
  $('bst-clear').addEventListener('click', () => {
    state.tree = new BST();
    idle();
  });
  $('bst-traverse').addEventListener('click', () => {
    load(traversalFrames(state.tree, travSelect.value));
    player.play();
  });

  return {
    name: 'bst',
    activate() {
      if (state.frames.length === 0) idle();
      else {
        player.load(state.frames);
        player.seek(state.index);
      }
    },
    render,
    resize() {
      if (state.frames.length) render(state.frames[state.index], state.index);
    },
  };
}
