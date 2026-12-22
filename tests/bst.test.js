import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { BST, layoutTree } from '../src/algorithms/bst.js';
import { mulberry32 } from '../src/core/random.js';

//        50
//      /    \
//    30      70
//   /  \    /  \
//  20  40  60  80
const values = [50, 30, 70, 20, 40, 60, 80];

describe('BST', () => {
  test('insert keeps the tree valid and sorted', () => {
    const t = BST.from(values);
    assert.equal(t.size, 7);
    assert.equal(t.height, 3);
    assert.ok(t.isValid());
    assert.deepEqual(t.inorder(), [20, 30, 40, 50, 60, 70, 80]);
  });

  test('traversals', () => {
    const t = BST.from(values);
    assert.deepEqual(t.preorder(), [50, 30, 20, 40, 70, 60, 80]);
    assert.deepEqual(t.postorder(), [20, 40, 30, 60, 80, 70, 50]);
    assert.deepEqual(t.levelorder(), [50, 30, 70, 20, 40, 60, 80]);
  });

  test('empty tree', () => {
    const t = new BST();
    assert.equal(t.size, 0);
    assert.equal(t.height, 0);
    assert.deepEqual(t.inorder(), []);
    assert.deepEqual(t.levelorder(), []);
    assert.equal(t.search(1).found, false);
    assert.equal(t.delete(1).removed, false);
  });

  test('insert records the search path', () => {
    const { steps } = BST.from(values).insert(45);
    assert.deepEqual(
      steps.map((s) => [s.type, s.value]),
      [
        ['visit', 50],
        ['visit', 30],
        ['visit', 40],
        ['insert', 45],
      ],
    );
  });

  test('insert ignores duplicates', () => {
    const t = BST.from(values);
    const { tree, steps } = t.insert(40);
    assert.equal(tree.size, 7);
    assert.equal(steps.at(-1).type, 'duplicate');
  });

  test('operations do not mutate the original tree', () => {
    const t = BST.from(values);
    t.insert(99);
    t.delete(50);
    assert.deepEqual(t.inorder(), [20, 30, 40, 50, 60, 70, 80]);
  });

  test('search finds and misses', () => {
    const t = BST.from(values);
    const hit = t.search(60);
    assert.equal(hit.found, true);
    assert.deepEqual(hit.steps.map((s) => s.value), [50, 70, 60, 60]);
    const miss = t.search(65);
    assert.equal(miss.found, false);
    assert.equal(miss.steps.at(-1).type, 'not-found');
  });

  test('delete a leaf', () => {
    const { tree, removed } = BST.from(values).delete(20);
    assert.ok(removed);
    assert.deepEqual(tree.inorder(), [30, 40, 50, 60, 70, 80]);
    assert.ok(tree.isValid());
  });

  test('delete a node with one child', () => {
    const t = BST.from([50, 30, 20]);
    const { tree } = t.delete(30);
    assert.deepEqual(tree.preorder(), [50, 20]);
  });

  test('delete a node with two children uses the in-order successor', () => {
    const { tree, steps } = BST.from(values).delete(50);
    assert.deepEqual(tree.preorder(), [60, 30, 20, 40, 70, 80]);
    const succ = steps.find((s) => s.type === 'successor');
    assert.equal(succ.value, 60);
    assert.ok(tree.isValid());
  });

  test('delete a missing value', () => {
    const { tree, removed, steps } = BST.from(values).delete(65);
    assert.equal(removed, false);
    assert.equal(tree.size, 7);
    assert.equal(steps.at(-1).type, 'not-found');
  });

  test('random inserts and deletes keep the tree valid', () => {
    const rng = mulberry32(2026);
    let t = new BST();
    const model = new Set();
    for (let k = 0; k < 2000; k++) {
      const v = Math.floor(rng() * 100);
      if (rng() < 0.6) {
        t = t.insert(v).tree;
        model.add(v);
      } else {
        const { tree, removed } = t.delete(v);
        assert.equal(removed, model.has(v));
        t = tree;
        model.delete(v);
      }
      assert.ok(t.isValid());
    }
    assert.deepEqual(t.inorder(), [...model].sort((a, b) => a - b));
  });

  test('layout gives every node a unique column ordered by value', () => {
    const { nodes, edges } = layoutTree(BST.from(values));
    assert.equal(nodes.length, 7);
    assert.equal(edges.length, 6);
    const byValue = [...nodes].sort((a, b) => a.value - b.value);
    assert.deepEqual(byValue.map((n) => n.x), [0, 1, 2, 3, 4, 5, 6]);
    assert.equal(nodes.find((n) => n.value === 50).y, 0);
    assert.equal(nodes.find((n) => n.value === 80).y, 2);
  });
});
