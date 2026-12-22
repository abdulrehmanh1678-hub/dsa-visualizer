/**
 * Sorting algorithms that record every operation as a step.
 *
 * Each algorithm is a pure function: it never mutates its input and returns
 * `{ steps, result }`, where `result` is the sorted copy and `steps` is an
 * ordered list of operations the visualizer can replay:
 *
 *   { type: 'compare',   indices: [i, j], line }
 *   { type: 'swap',      indices: [i, j], line }
 *   { type: 'overwrite', index: i, value, line }
 *   { type: 'pivot',     index: i, line }
 *   { type: 'sorted',    indices: [...], line }
 *
 * `line` points into the algorithm's `pseudocode` array so the UI can
 * highlight the line that produced the step.
 */

function recorder() {
  const steps = [];
  return {
    steps,
    compare: (i, j, line) => steps.push({ type: 'compare', indices: [i, j], line }),
    swap: (i, j, line) => steps.push({ type: 'swap', indices: [i, j], line }),
    overwrite: (index, value, line) => steps.push({ type: 'overwrite', index, value, line }),
    pivot: (index, line) => steps.push({ type: 'pivot', index, line }),
    sorted: (indices, line) => steps.push({ type: 'sorted', indices: [...indices], line }),
  };
}

function swapInPlace(a, i, j) {
  const t = a[i];
  a[i] = a[j];
  a[j] = t;
}

function range(from, to) {
  const out = [];
  for (let i = from; i < to; i++) out.push(i);
  return out;
}

export function bubbleSort(input) {
  const a = [...input];
  const r = recorder();
  const n = a.length;
  for (let end = n - 1; end > 0; end--) {
    let swapped = false;
    for (let i = 0; i < end; i++) {
      r.compare(i, i + 1, 2);
      if (a[i] > a[i + 1]) {
        swapInPlace(a, i, i + 1);
        r.swap(i, i + 1, 3);
        swapped = true;
      }
    }
    r.sorted([end], 4);
    if (!swapped) {
      r.sorted(range(0, end), 5);
      return { steps: r.steps, result: a };
    }
  }
  if (n > 0) r.sorted([0], 4);
  return { steps: r.steps, result: a };
}

export function selectionSort(input) {
  const a = [...input];
  const r = recorder();
  const n = a.length;
  for (let i = 0; i < n - 1; i++) {
    let min = i;
    r.pivot(min, 1);
    for (let j = i + 1; j < n; j++) {
      r.compare(min, j, 3);
      if (a[j] < a[min]) {
        min = j;
        r.pivot(min, 4);
      }
    }
    if (min !== i) {
      swapInPlace(a, i, min);
      r.swap(i, min, 5);
    }
    r.sorted([i], 6);
  }
  if (n > 0) r.sorted([n - 1], 6);
  return { steps: r.steps, result: a };
}

export function insertionSort(input) {
  const a = [...input];
  const r = recorder();
  const n = a.length;
  if (n > 0) r.sorted([0], 0);
  for (let i = 1; i < n; i++) {
    let j = i;
    while (j > 0) {
      r.compare(j - 1, j, 3);
      if (a[j - 1] <= a[j]) break;
      swapInPlace(a, j - 1, j);
      r.swap(j - 1, j, 4);
      j--;
    }
    r.sorted(range(0, i + 1), 6);
  }
  return { steps: r.steps, result: a };
}

export function mergeSort(input) {
  const a = [...input];
  const r = recorder();

  function merge(lo, mid, hi) {
    const left = a.slice(lo, mid);
    const right = a.slice(mid, hi);
    let i = 0;
    let j = 0;
    let k = lo;
    while (i < left.length && j < right.length) {
      r.compare(lo + i, mid + j, 5);
      if (left[i] <= right[j]) {
        a[k] = left[i++];
      } else {
        a[k] = right[j++];
      }
      r.overwrite(k, a[k], 6);
      k++;
    }
    while (i < left.length) {
      a[k] = left[i++];
      r.overwrite(k, a[k], 7);
      k++;
    }
    while (j < right.length) {
      a[k] = right[j++];
      r.overwrite(k, a[k], 7);
      k++;
    }
  }

  function sort(lo, hi) {
    if (hi - lo <= 1) return;
    const mid = Math.floor((lo + hi) / 2);
    sort(lo, mid);
    sort(mid, hi);
    merge(lo, mid, hi);
  }

  sort(0, a.length);
  if (a.length > 0) r.sorted(range(0, a.length), 8);
  return { steps: r.steps, result: a };
}

export function quickSort(input) {
  const a = [...input];
  const r = recorder();

  // Lomuto partition with the last element as pivot.
  function partition(lo, hi) {
    const pivot = a[hi];
    r.pivot(hi, 2);
    let i = lo;
    for (let j = lo; j < hi; j++) {
      r.compare(j, hi, 4);
      if (a[j] < pivot) {
        if (i !== j) {
          swapInPlace(a, i, j);
          r.swap(i, j, 5);
        }
        i++;
      }
    }
    if (i !== hi) {
      swapInPlace(a, i, hi);
      r.swap(i, hi, 6);
    }
    r.sorted([i], 7);
    return i;
  }

  function sort(lo, hi) {
    if (lo > hi) return;
    if (lo === hi) {
      r.sorted([lo], 1);
      return;
    }
    const p = partition(lo, hi);
    sort(lo, p - 1);
    sort(p + 1, hi);
  }

  sort(0, a.length - 1);
  return { steps: r.steps, result: a };
}

export function heapSort(input) {
  const a = [...input];
  const r = recorder();
  const n = a.length;

  function siftDown(start, end) {
    let root = start;
    for (;;) {
      const left = 2 * root + 1;
      if (left >= end) return;
      let largest = root;
      r.compare(largest, left, 7);
      if (a[left] > a[largest]) largest = left;
      const right = left + 1;
      if (right < end) {
        r.compare(largest, right, 7);
        if (a[right] > a[largest]) largest = right;
      }
      if (largest === root) return;
      swapInPlace(a, root, largest);
      r.swap(root, largest, 8);
      root = largest;
    }
  }

  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) siftDown(i, n);
  for (let end = n - 1; end > 0; end--) {
    swapInPlace(a, 0, end);
    r.swap(0, end, 3);
    r.sorted([end], 3);
    siftDown(0, end);
  }
  if (n > 0) r.sorted([0], 4);
  return { steps: r.steps, result: a };
}

export const SORTING_ALGORITHMS = {
  bubble: {
    name: 'Bubble sort',
    run: bubbleSort,
    complexity: { best: 'O(n)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)', stable: true },
    pseudocode: [
      'for end = n-1 down to 1:',
      '  for i = 0 to end-1:',
      '    if a[i] > a[i+1]:',
      '      swap(a[i], a[i+1])',
      '  a[end] is in place',
      '  if no swaps: stop early',
    ],
  },
  selection: {
    name: 'Selection sort',
    run: selectionSort,
    complexity: { best: 'O(n²)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)', stable: false },
    pseudocode: [
      'for i = 0 to n-2:',
      '  min = i',
      '  for j = i+1 to n-1:',
      '    if a[j] < a[min]:',
      '      min = j',
      '  swap(a[i], a[min])',
      '  a[i] is in place',
    ],
  },
  insertion: {
    name: 'Insertion sort',
    run: insertionSort,
    complexity: { best: 'O(n)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)', stable: true },
    pseudocode: [
      'a[0] is a sorted prefix',
      'for i = 1 to n-1:',
      '  j = i',
      '  while j > 0 and a[j-1] > a[j]:',
      '    swap(a[j-1], a[j])',
      '    j = j - 1',
      '  a[0..i] is sorted',
    ],
  },
  merge: {
    name: 'Merge sort',
    run: mergeSort,
    complexity: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)', space: 'O(n)', stable: true },
    pseudocode: [
      'sort(lo, hi):',
      '  if hi - lo <= 1: return',
      '  sort(lo, mid); sort(mid, hi)',
      '  merge(lo, mid, hi):',
      '    while both halves have items:',
      '      compare left[i], right[j]',
      '      write the smaller to a[k]',
      '    copy the remaining items',
      'whole array is sorted',
    ],
  },
  quick: {
    name: 'Quick sort',
    run: quickSort,
    complexity: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n²)', space: 'O(log n)', stable: false },
    pseudocode: [
      'sort(lo, hi):',
      '  if lo >= hi: return',
      '  pivot = a[hi]',
      '  i = lo',
      '  for j = lo to hi-1: compare a[j], pivot',
      '    if a[j] < pivot: swap(a[i], a[j]); i++',
      '  swap(a[i], a[hi])',
      '  pivot is in place; recurse left and right',
    ],
  },
  heap: {
    name: 'Heap sort',
    run: heapSort,
    complexity: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)', space: 'O(1)', stable: false },
    pseudocode: [
      'build a max-heap:',
      '  for i = n/2-1 down to 0: siftDown(i, n)',
      'for end = n-1 down to 1:',
      '  swap(a[0], a[end]); a[end] is in place',
      '  siftDown(0, end)',
      'siftDown(root, end):',
      '  pick the larger child',
      '  compare it with the root',
      '  swap if the child is larger; continue down',
    ],
  },
};

/**
 * Turn a list of steps into renderable frames. Frame 0 is the untouched input;
 * frame k shows the state after applying step k-1.
 */
export function buildSortFrames(initial, steps) {
  const array = [...initial];
  const sorted = new Set();
  let comparisons = 0;
  let writes = 0;
  let pivot = null;
  const frames = [
    { array: [...array], active: [], kind: null, sorted: [], pivot, line: null, comparisons, writes },
  ];
  for (const step of steps) {
    let active;
    switch (step.type) {
      case 'compare':
        comparisons++;
        active = step.indices;
        break;
      case 'swap':
        swapInPlace(array, step.indices[0], step.indices[1]);
        writes += 2;
        active = step.indices;
        if (pivot === step.indices[0]) pivot = step.indices[1];
        else if (pivot === step.indices[1]) pivot = step.indices[0];
        break;
      case 'overwrite':
        array[step.index] = step.value;
        writes++;
        active = [step.index];
        break;
      case 'pivot':
        pivot = step.index;
        active = [step.index];
        break;
      case 'sorted':
        for (const i of step.indices) sorted.add(i);
        active = step.indices;
        break;
      default:
        throw new Error(`Unknown step type: ${step.type}`);
    }
    frames.push({
      array: [...array],
      active,
      kind: step.type,
      sorted: [...sorted],
      pivot,
      line: step.line ?? null,
      comparisons,
      writes,
    });
  }
  return frames;
}
