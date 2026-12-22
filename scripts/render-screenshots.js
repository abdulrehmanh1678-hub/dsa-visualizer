/**
 * Render real frames of the app (in jsdom) into standalone SVG images for the
 * README. Run with `npm run screenshots`; output goes to docs/.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { setupDom } from '../tests/helpers/dom.js';
import { randomArray } from '../src/core/random.js';

const root = new URL('..', import.meta.url);
const css = readFileSync(new URL('css/style.css', root), 'utf8');
mkdirSync(new URL('docs/', root), { recursive: true });

setupDom();
await import('../src/main.js');
const $ = (id) => document.getElementById(id);
const click = (id) => $(id).dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const total = () => Number($('p-count').textContent.split(' / ')[1]);
const seek = (i) => {
  $('p-scrub').value = String(i);
  $('p-scrub').dispatchEvent(new window.Event('input'));
};

function save(name, svgId, caption) {
  const svg = $(svgId);
  const [, , w, h] = svg.getAttribute('viewBox').split(' ').map(Number);
  const status = $('status').textContent.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const out = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h + 34}" viewBox="0 0 ${w} ${h + 34}">
<style>${css}
svg { font-family: Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
.caption { fill: var(--text); font-size: 13px; }
.caption-tag { fill: var(--accent-2); font-size: 13px; font-weight: 600; }
</style>
<rect width="100%" height="100%" rx="12" fill="var(--surface)" stroke="var(--border)"/>
<g>${svg.innerHTML}</g>
<text class="caption-tag" x="16" y="${h + 21}">${caption}</text>
<text class="caption" x="${16 + caption.length * 8 + 10}" y="${h + 21}">${status}</text>
</svg>
`;
  writeFileSync(new URL(`docs/${name}.svg`, root), out);
  console.log(`docs/${name}.svg`);
}

// Sorting: quick sort part way through.
$('sort-algo').value = 'quick';
$('sort-algo').dispatchEvent(new window.Event('change'));
$('sort-custom-input').value = randomArray(36, 7).join(', ');
$('sort-custom').dispatchEvent(new window.Event('submit', { cancelable: true }));
seek(Math.floor(total() * 0.45));
while (!/Compare/.test($('status').textContent)) click('p-forward');
save('sorting', 'sort-canvas', 'Quick sort');

// BST: deleting a node with two children, at the successor step.
click('tab-bst');
$('bst-value').value = '50';
document.querySelector('#bst-form [data-op="delete"]').click();
click('p-start');
while (!/takes its place/.test($('status').textContent)) click('p-forward');
save('bst', 'bst-canvas', 'BST delete');

// Graph: Dijkstra mid-run, then the final shortest path.
click('tab-graph');
seek(Math.floor(total() * 0.55));
while (!/Relax/.test($('status').textContent)) click('p-forward');
save('dijkstra-running', 'graph-canvas', 'Dijkstra');
click('p-end');
save('dijkstra-path', 'graph-canvas', 'Dijkstra');
process.exit(0);
