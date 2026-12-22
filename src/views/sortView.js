import { SORTING_ALGORITHMS, buildSortFrames } from '../algorithms/sorting.js';
import { makeArray, newSeed } from '../core/random.js';
import { el, sizeOf, clear } from '../core/svg.js';

const $ = (id) => document.getElementById(id);

export function parseNumbers(text) {
  const parts = text
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length < 2) throw new Error('Enter at least two numbers.');
  if (parts.length > 120) throw new Error('Use at most 120 numbers.');
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isFinite(n))) throw new Error('Only numbers, separated by commas or spaces.');
  if (nums.some((n) => n < 0 || n > 999)) throw new Error('Keep numbers between 0 and 999.');
  return nums;
}

function describe(frame, prev) {
  if (!frame.kind) return 'Ready. Press play or step forward.';
  const a = prev.array;
  const [i, j] = frame.active;
  switch (frame.kind) {
    case 'compare':
      return `Compare a[${i}] = ${a[i]} with a[${j}] = ${a[j]}.`;
    case 'swap':
      return `Swap a[${i}] and a[${j}].`;
    case 'overwrite':
      return `Write ${frame.array[i]} into a[${i}].`;
    case 'pivot':
      return `Mark a[${i}] = ${a[i]}.`;
    case 'sorted':
      return frame.active.length > 1 ? `${frame.active.length} items are in their final place.` : `a[${i}] is in its final place.`;
    default:
      return '';
  }
}

export function createSortView({ player, setStatus }) {
  const svg = $('sort-canvas');
  const algoSelect = $('sort-algo');
  const state = {
    algo: 'quick',
    shape: 'random',
    size: 30,
    seed: newSeed(),
    custom: null,
    frames: [],
    index: 0,
  };

  for (const [key, a] of Object.entries(SORTING_ALGORITHMS)) {
    algoSelect.append(new Option(a.name, key));
  }
  algoSelect.value = state.algo;

  function input() {
    return state.custom ?? makeArray(state.shape, state.size, state.seed);
  }

  function rebuild() {
    const data = input();
    const algo = SORTING_ALGORITHMS[state.algo];
    const { steps } = algo.run(data);
    state.frames = buildSortFrames(data, steps);
    state.max = Math.max(...data, 1);

    $('sort-seed').textContent = state.custom ? 'Custom input' : `Seed ${state.seed}`;
    const c = algo.complexity;
    $('sort-complexity').innerHTML = '';
    for (const [label, value] of [
      ['Best', c.best],
      ['Average', c.average],
      ['Worst', c.worst],
      ['Extra space', c.space],
      ['Stable', c.stable ? 'Yes' : 'No'],
    ]) {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${label}</td><td>${value}</td>`;
      $('sort-complexity').append(tr);
    }
    const code = $('sort-code');
    code.innerHTML = '';
    for (const line of algo.pseudocode) {
      const li = document.createElement('li');
      li.textContent = line;
      code.append(li);
    }
    player.load(state.frames);
  }

  function render(frame, index) {
    state.index = index;
    clear(svg);
    const { width, height } = sizeOf(svg);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const n = frame.array.length;
    const padX = 24;
    const top = 28;
    const bottom = 18;
    const slot = (width - padX * 2) / n;
    const gap = slot > 10 ? Math.min(6, slot * 0.18) : 1;
    const showLabels = n <= 40;
    const active = new Set(frame.active);
    const sorted = new Set(frame.sorted);

    frame.array.forEach((value, i) => {
      const h = Math.max(3, (value / state.max) * (height - top - bottom - (showLabels ? 14 : 0)));
      const x = padX + i * slot + gap / 2;
      const y = height - bottom - h;
      let cls = 'bar';
      if (sorted.has(i)) cls += ' sorted';
      if (frame.pivot === i) cls += ' pivot';
      if (active.has(i) && frame.kind !== 'sorted' && frame.kind !== 'pivot') cls += ` ${frame.kind}`;
      svg.append(el('rect', { class: cls, x, y, width: Math.max(1, slot - gap), height: h, rx: Math.min(4, slot / 6) }));
      if (showLabels) {
        svg.append(el('text', { class: 'bar-label', x: x + (slot - gap) / 2, y: y - 5 }, String(value)));
      }
    });

    $('sort-comparisons').textContent = frame.comparisons;
    $('sort-writes').textContent = frame.writes;
    [...$('sort-code').children].forEach((li, k) => li.classList.toggle('active', k === frame.line));
    const prev = state.frames[Math.max(0, index - 1)];
    const done = index === state.frames.length - 1;
    setStatus(done ? `Done: ${frame.comparisons} comparisons and ${frame.writes} writes.` : describe(frame, prev));
  }

  algoSelect.addEventListener('change', () => {
    state.algo = algoSelect.value;
    rebuild();
  });
  $('sort-shape').addEventListener('change', (e) => {
    state.shape = e.target.value;
    state.custom = null;
    rebuild();
  });
  $('sort-size').addEventListener('input', (e) => {
    state.size = Number(e.target.value);
    $('sort-size-out').textContent = state.size;
    state.custom = null;
    rebuild();
  });
  $('sort-new').addEventListener('click', () => {
    state.seed = newSeed();
    state.custom = null;
    rebuild();
  });
  $('sort-custom').addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      state.custom = parseNumbers($('sort-custom-input').value);
      $('sort-error').textContent = '';
      rebuild();
    } catch (err) {
      $('sort-error').textContent = err.message;
    }
  });

  return {
    name: 'sorting',
    activate() {
      if (state.frames.length === 0) rebuild();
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
