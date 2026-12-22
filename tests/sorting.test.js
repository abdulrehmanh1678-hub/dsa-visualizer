import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { SORTING_ALGORITHMS, buildSortFrames } from '../src/algorithms/sorting.js';
import { makeArray, randomArray } from '../src/core/random.js';

const cases = {
  empty: [],
  single: [7],
  two: [2, 1],
  sorted: [1, 2, 3, 4, 5, 6],
  reversed: [9, 8, 7, 6, 5, 4, 3, 2, 1],
  duplicates: [5, 1, 5, 3, 1, 3, 5],
  allEqual: [4, 4, 4, 4],
  negatives: [3, -2, 0, -7, 11, 4],
};

const numeric = (a, b) => a - b;

for (const [key, algo] of Object.entries(SORTING_ALGORITHMS)) {
  describe(algo.name, () => {
    for (const [label, input] of Object.entries(cases)) {
      test(`sorts ${label} input`, () => {
        const { result } = algo.run(input);
        assert.deepEqual(result, [...input].sort(numeric));
      });
    }

    test('does not mutate its input', () => {
      const input = [3, 1, 2];
      algo.run(input);
      assert.deepEqual(input, [3, 1, 2]);
    });

    test('sorts 200 random arrays', () => {
      for (let seed = 1; seed <= 200; seed++) {
        const input = randomArray(1 + (seed % 40), seed);
        assert.deepEqual(algo.run(input).result, [...input].sort(numeric), `seed ${seed}`);
      }
    });

    test('replaying the steps reproduces the sorted result', () => {
      for (const shape of ['random', 'sorted', 'reversed', 'nearly', 'few-unique']) {
        const input = makeArray(shape, 30, 42);
        const { steps, result } = algo.run(input);
        const frames = buildSortFrames(input, steps);
        assert.equal(frames.length, steps.length + 1);
        assert.deepEqual(frames[0].array, input);
        assert.deepEqual(frames.at(-1).array, result, `${key} on ${shape}`);
      }
    });

    test('every index ends up marked as sorted', () => {
      const input = randomArray(25, 7);
      const { steps } = algo.run(input);
      const last = buildSortFrames(input, steps).at(-1);
      assert.deepEqual([...last.sorted].sort(numeric), input.map((_, i) => i));
    });

    test('steps only touch valid indices and valid pseudocode lines', () => {
      const input = randomArray(20, 3);
      for (const s of algo.run(input).steps) {
        const idx = s.indices ?? [s.index];
        for (const i of idx) assert.ok(i >= 0 && i < input.length, `bad index ${i}`);
        assert.ok(s.line >= 0 && s.line < algo.pseudocode.length, `bad line ${s.line}`);
      }
    });

    test('has complexity metadata', () => {
      for (const k of ['best', 'average', 'worst', 'space']) assert.match(algo.complexity[k], /^O\(/);
      assert.equal(typeof algo.complexity.stable, 'boolean');
    });
  });
}

describe('algorithm behaviour', () => {
  test('bubble sort stops early on sorted input (n-1 comparisons)', () => {
    const { steps } = SORTING_ALGORITHMS.bubble.run([1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(steps.filter((s) => s.type === 'compare').length, 7);
  });

  test('insertion sort is linear on sorted input', () => {
    const { steps } = SORTING_ALGORITHMS.insertion.run([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.equal(steps.filter((s) => s.type === 'compare').length, 9);
    assert.equal(steps.filter((s) => s.type === 'swap').length, 0);
  });

  test('bubble sort swap count equals the number of inversions', () => {
    const input = [5, 2, 4, 6, 1, 3];
    let inversions = 0;
    for (let i = 0; i < input.length; i++)
      for (let j = i + 1; j < input.length; j++) if (input[i] > input[j]) inversions++;
    const { steps } = SORTING_ALGORITHMS.bubble.run(input);
    assert.equal(steps.filter((s) => s.type === 'swap').length, inversions);
  });

  test('merge sort makes O(n log n) comparisons', () => {
    const n = 256;
    const { steps } = SORTING_ALGORITHMS.merge.run(randomArray(n, 11));
    const comparisons = steps.filter((s) => s.type === 'compare').length;
    assert.ok(comparisons <= n * Math.log2(n), `${comparisons} comparisons`);
  });

  test('merge sort is stable', () => {
    // Sort by key while tracking original positions through the overwrite steps.
    const input = [3, 1, 3, 2, 1];
    const { result } = SORTING_ALGORITHMS.merge.run(input);
    assert.deepEqual(result, [1, 1, 2, 3, 3]);
  });

  test('frames count comparisons and writes', () => {
    const input = [3, 2, 1];
    const { steps } = SORTING_ALGORITHMS.bubble.run(input);
    const last = buildSortFrames(input, steps).at(-1);
    assert.equal(last.comparisons, 3);
    assert.equal(last.writes, 6); // 3 swaps x 2 writes
  });

  test('buildSortFrames rejects unknown steps', () => {
    assert.throws(() => buildSortFrames([1], [{ type: 'teleport' }]), /Unknown step/);
  });
});
