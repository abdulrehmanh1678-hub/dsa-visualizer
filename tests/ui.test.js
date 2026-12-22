/**
 * Smoke test of the real interface in jsdom: tabs, playback controls,
 * custom input, BST operations and graph search, all through the DOM.
 */
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { setupDom } from './helpers/dom.js';

let doc;
const $ = (id) => doc.getElementById(id);
const click = (id) => $(id).dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const count = () => $('p-count').textContent.split(' / ').map(Number);

before(async () => {
  setupDom();
  doc = document;
  await import('../src/main.js');
});

describe('sorting view', () => {
  test('starts on the sorting tab with 30 bars', () => {
    assert.equal($('view-sorting').hidden, false);
    assert.equal($('tab-sorting').getAttribute('aria-selected'), 'true');
    assert.equal(doc.querySelectorAll('#sort-canvas .bar').length, 30);
    assert.deepEqual(count().slice(0, 1), [0]);
  });

  test('step forward and back move one frame', () => {
    click('p-forward');
    assert.equal(count()[0], 1);
    assert.match($('status').textContent, /Compare|Mark/);
    click('p-back');
    assert.equal(count()[0], 0);
  });

  test('jumping to the end shows a sorted array', () => {
    click('p-end');
    const [i, total] = count();
    assert.equal(i, total);
    assert.equal(doc.querySelectorAll('#sort-canvas .bar.sorted').length, 30);
    assert.match($('status').textContent, /^Done/);
    assert.ok(Number($('sort-comparisons').textContent) > 0);
  });

  test('custom input is visualized and sorted', () => {
    $('sort-custom-input').value = '5, 3, 8, 1';
    $('sort-custom').dispatchEvent(new window.Event('submit', { cancelable: true, bubbles: true }));
    assert.equal(doc.querySelectorAll('#sort-canvas .bar').length, 4);
    click('p-end');
    const labels = [...doc.querySelectorAll('#sort-canvas .bar-label')].map((t) => Number(t.textContent));
    assert.deepEqual(labels, [1, 3, 5, 8]);
  });

  test('bad custom input shows an error', () => {
    $('sort-custom-input').value = '5, banana';
    $('sort-custom').dispatchEvent(new window.Event('submit', { cancelable: true, bubbles: true }));
    assert.match($('sort-error').textContent, /Only numbers/);
  });

  test('switching algorithm updates pseudocode and complexity', () => {
    $('sort-algo').value = 'merge';
    $('sort-algo').dispatchEvent(new window.Event('change'));
    assert.match($('sort-code').textContent, /merge\(lo, mid, hi\)/);
    assert.match($('sort-complexity').textContent, /O\(n log n\)/);
  });

  test('keyboard arrows step through frames', () => {
    click('p-start');
    doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    assert.equal(count()[0], 1);
  });

  test('scrubber seeks', () => {
    $('p-scrub').value = '3';
    $('p-scrub').dispatchEvent(new window.Event('input'));
    assert.equal(count()[0], 3);
  });
});

describe('BST view', () => {
  test('tab switch shows the starter tree', () => {
    click('tab-bst');
    assert.equal($('view-bst').hidden, false);
    assert.equal($('view-sorting').hidden, true);
    assert.equal(doc.querySelectorAll('#bst-canvas .node').length, 9);
    assert.equal($('bst-size').textContent, '9');
  });

  test('insert animates the path then adds the node', () => {
    $('bst-value').value = '45';
    $('bst-form').dispatchEvent(new window.Event('submit', { cancelable: true, bubbles: true }));
    click('p-forward');
    assert.ok(doc.querySelector('#bst-canvas .node.current'));
    click('p-end');
    assert.equal(doc.querySelectorAll('#bst-canvas .node').length, 10);
    assert.equal(doc.querySelector('#bst-canvas .node.found text').textContent, '45');
  });

  test('delete a node with two children', () => {
    $('bst-value').value = '50';
    doc.querySelector('#bst-form [data-op="delete"]').click();
    click('p-end');
    assert.equal($('bst-size').textContent, '9');
    assert.match($('status').textContent, /Replaced 50 with 60/);
  });

  test('in-order traversal lists values in sorted order', () => {
    $('bst-traversal').value = 'inorder';
    click('bst-traverse');
    click('p-end');
    const out = [...doc.querySelectorAll('#bst-output .chip')].map((c) => Number(c.textContent));
    assert.deepEqual(out, [...out].sort((a, b) => a - b));
    assert.equal(out.length, 9);
  });

  test('invalid values are rejected', () => {
    $('bst-value').value = '1234';
    $('bst-form').dispatchEvent(new window.Event('submit', { cancelable: true, bubbles: true }));
    assert.match($('bst-error').textContent, /0 to 999/);
  });

  test('clear empties the tree', () => {
    click('bst-clear');
    assert.equal(doc.querySelectorAll('#bst-canvas .node').length, 0);
    assert.match(doc.querySelector('#bst-canvas .empty-hint').textContent, /empty/);
  });
});

describe('graph view', () => {
  test('sample graph renders with weights', () => {
    click('tab-graph');
    assert.equal(doc.querySelectorAll('#graph-canvas .node').length, 9);
    assert.equal(doc.querySelectorAll('#graph-canvas .weight-label').length, 13);
    assert.equal(location.hash, '#graph');
  });

  test("Dijkstra finds the shortest path to the target", () => {
    click('p-end');
    assert.match($('graph-result').textContent, /Path to 8: 0 → 2 → 4 → 7 → 8, total weight 13/);
    assert.equal(doc.querySelectorAll('#graph-canvas .edge.path').length, 4);
  });

  test('BFS shows hop counts and a queue', () => {
    $('graph-algo').value = 'bfs';
    $('graph-algo').dispatchEvent(new window.Event('change'));
    click('p-forward');
    click('p-forward');
    assert.equal($('graph-frontier-title').textContent, 'Queue');
    click('p-end');
    assert.match($('graph-result').textContent, /edges/);
  });

  test('changing the target updates the path', () => {
    $('graph-target').value = '3';
    $('graph-target').dispatchEvent(new window.Event('change'));
    click('p-end');
    assert.match($('graph-result').textContent, /Path to 3: 0 → 1 → 3/);
  });

  test('random graph replaces the graph', () => {
    click('graph-random');
    assert.equal(doc.querySelectorAll('#graph-canvas .node').length, 12);
  });
});
