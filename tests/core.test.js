import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { MinHeap } from '../src/core/minheap.js';
import { Player } from '../src/core/player.js';
import { mulberry32, randomArray, makeArray } from '../src/core/random.js';

describe('MinHeap', () => {
  test('pops in priority order', () => {
    const h = new MinHeap();
    const rng = mulberry32(5);
    const values = Array.from({ length: 300 }, () => Math.floor(rng() * 1000));
    values.forEach((v) => h.push(v, v));
    const out = [];
    while (h.size) out.push(h.pop().priority);
    assert.deepEqual(out, [...values].sort((a, b) => a - b));
  });

  test('breaks ties by insertion order', () => {
    const h = new MinHeap();
    h.push('a', 1);
    h.push('b', 1);
    h.push('c', 0);
    assert.deepEqual([h.pop().value, h.pop().value, h.pop().value], ['c', 'a', 'b']);
  });

  test('empty heap', () => {
    const h = new MinHeap();
    assert.equal(h.pop(), undefined);
    assert.equal(h.peek(), undefined);
  });

  test('toArray is sorted and non-destructive', () => {
    const h = new MinHeap();
    [5, 2, 8].forEach((v) => h.push(v, v));
    assert.deepEqual(h.toArray().map((x) => x.value), [2, 5, 8]);
    assert.equal(h.size, 3);
  });
});

/** Fake scheduler: timers run only when `run()` is called. */
function fakeScheduler() {
  const queue = new Map();
  let id = 0;
  return {
    set: (fn) => (queue.set(++id, fn), id),
    clear: (i) => queue.delete(i),
    run() {
      const [first] = queue;
      if (!first) return false;
      queue.delete(first[0]);
      first[1]();
      return true;
    },
    get pending() {
      return queue.size;
    },
  };
}

describe('Player', () => {
  const frames = ['a', 'b', 'c', 'd', 'e'];

  function setup() {
    const seen = [];
    const scheduler = fakeScheduler();
    const p = new Player({ onFrame: (f) => seen.push(f), scheduler });
    p.load(frames);
    return { p, seen, scheduler };
  }

  test('load shows the first frame', () => {
    const { p, seen } = setup();
    assert.equal(p.index, 0);
    assert.deepEqual(seen, ['a']);
  });

  test('step forward and back stay in range', () => {
    const { p } = setup();
    p.stepBack();
    assert.equal(p.index, 0);
    for (let i = 0; i < 10; i++) p.stepForward();
    assert.equal(p.index, 4);
    assert.ok(p.atEnd);
    p.toStart();
    assert.equal(p.index, 0);
    p.toEnd();
    assert.equal(p.index, 4);
  });

  test('play runs to the end then stops', () => {
    const { p, seen, scheduler } = setup();
    p.setSpeed(5);
    p.play();
    while (scheduler.run());
    assert.equal(p.index, 4);
    assert.equal(p.playing, false);
    assert.equal(seen.at(-1), 'e');
  });

  test('play from the end restarts', () => {
    const { p } = setup();
    p.toEnd();
    p.play();
    assert.equal(p.index, 0);
    assert.equal(p.playing, true);
  });

  test('pause stops scheduled ticks', () => {
    const { p, scheduler } = setup();
    p.play();
    scheduler.run();
    p.pause();
    assert.equal(scheduler.pending, 0);
    assert.equal(p.index, 1);
  });

  test('speed is clamped and changes the delay', () => {
    const { p } = setup();
    p.setSpeed(1);
    const slow = p.delay;
    p.setSpeed(99);
    assert.equal(p.speed, 10);
    assert.ok(p.delay < slow);
    p.setSpeed(-3);
    assert.equal(p.speed, 1);
  });

  test('top speed skips frames but always lands on the last one', () => {
    const { p, seen, scheduler } = setup();
    p.setSpeed(10);
    p.play();
    while (scheduler.run());
    assert.equal(seen.at(-1), 'e');
    assert.ok(seen.length < frames.length + 1);
  });

  test('state changes are reported', () => {
    const states = [];
    const p = new Player({ onFrame: () => {}, onStateChange: (s) => states.push(s), scheduler: fakeScheduler() });
    p.load(frames);
    p.play();
    p.pause();
    assert.ok(states.some((s) => s.playing));
    assert.equal(states.at(-1).playing, false);
  });
});

describe('random inputs', () => {
  test('same seed gives the same array', () => {
    assert.deepEqual(randomArray(20, 9), randomArray(20, 9));
    assert.notDeepEqual(randomArray(20, 9), randomArray(20, 10));
  });

  test('values stay in range', () => {
    assert.ok(randomArray(500, 1).every((v) => v >= 5 && v <= 100 && Number.isInteger(v)));
  });

  test('shapes', () => {
    const asc = (a) => a.every((v, i) => i === 0 || a[i - 1] <= v);
    assert.ok(asc(makeArray('sorted', 30, 1)));
    assert.ok(asc([...makeArray('reversed', 30, 1)].reverse()));
    assert.ok(new Set(makeArray('few-unique', 30, 1)).size <= 4);
    assert.equal(makeArray('nearly', 30, 1).length, 30);
    assert.equal(makeArray('random', 30, 1).length, 30);
  });
});
