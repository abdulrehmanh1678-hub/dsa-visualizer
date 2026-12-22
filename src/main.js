import { Player } from './core/player.js';
import { createSortView } from './views/sortView.js';
import { createBstView } from './views/bstView.js';
import { createGraphView } from './views/graphView.js';

const $ = (id) => document.getElementById(id);

const status = $('status');
const setStatus = (text) => {
  if (status.textContent !== text) status.textContent = text;
};

let active = null;

const player = new Player({
  onFrame: (frame, index, total) => {
    active?.render(frame, index);
    $('p-scrub').max = String(total - 1);
    $('p-scrub').value = String(index);
    $('p-count').textContent = `${index} / ${total - 1}`;
  },
  onStateChange: ({ playing }) => {
    document.body.classList.toggle('playing', playing);
    $('p-play').setAttribute('aria-label', playing ? 'Pause' : 'Play');
  },
});

const views = {};
const ctx = { player, setStatus };
views.sorting = createSortView(ctx);
views.bst = createBstView(ctx);
views.graph = createGraphView(ctx);

function show(name) {
  if (!views[name]) name = 'sorting';
  player.pause();
  for (const [key] of Object.entries(views)) {
    $(`view-${key}`).hidden = key !== name;
    $(`tab-${key}`).setAttribute('aria-selected', String(key === name));
    $(`tab-${key}`).tabIndex = key === name ? 0 : -1;
  }
  active = views[name];
  active.activate();
  if (location.hash !== `#${name}`) history.replaceState(null, '', `#${name}`);
}

for (const tab of document.querySelectorAll('[role="tab"]')) {
  tab.addEventListener('click', () => show(tab.dataset.view));
}

// Playback controls
$('p-play').addEventListener('click', () => player.toggle());
$('p-back').addEventListener('click', () => player.stepBack());
$('p-forward').addEventListener('click', () => player.stepForward());
$('p-start').addEventListener('click', () => player.toStart());
$('p-end').addEventListener('click', () => player.toEnd());
$('p-scrub').addEventListener('input', (e) => {
  player.pause();
  player.seek(Number(e.target.value));
});
$('p-speed').addEventListener('input', (e) => player.setSpeed(e.target.value));
player.setSpeed($('p-speed').value);

document.addEventListener('keydown', (e) => {
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;
  const actions = {
    ' ': () => player.toggle(),
    ArrowRight: () => player.stepForward(),
    ArrowLeft: () => player.stepBack(),
    Home: () => player.toStart(),
    End: () => player.toEnd(),
  };
  if (actions[e.key]) {
    e.preventDefault();
    actions[e.key]();
  }
});

// Theme
const root = document.documentElement;
const saved = localStorage.getItem('theme');
if (saved) root.dataset.theme = saved;
else if (matchMedia('(prefers-color-scheme: light)').matches) root.dataset.theme = 'light';
$('theme-toggle').addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  localStorage.setItem('theme', root.dataset.theme);
  active?.resize();
});

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => active?.resize(), 80);
});

window.addEventListener('hashchange', () => show(location.hash.slice(1)));
show(location.hash.slice(1) || 'sorting');
