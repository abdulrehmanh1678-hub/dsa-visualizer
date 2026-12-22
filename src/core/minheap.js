/** Binary min-heap keyed by `priority`. Ties are broken by insertion order. */
export class MinHeap {
  constructor() {
    this.items = [];
    this.counter = 0;
  }

  get size() {
    return this.items.length;
  }

  push(value, priority) {
    this.items.push({ value, priority, order: this.counter++ });
    this.#up(this.items.length - 1);
  }

  peek() {
    return this.items[0]?.value;
  }

  pop() {
    if (this.items.length === 0) return undefined;
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0) {
      this.items[0] = last;
      this.#down(0);
    }
    return { value: top.value, priority: top.priority };
  }

  toArray() {
    return [...this.items]
      .sort((x, y) => this.#cmp(x, y))
      .map(({ value, priority }) => ({ value, priority }));
  }

  #cmp(x, y) {
    return x.priority - y.priority || x.order - y.order;
  }

  #up(i) {
    const a = this.items;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.#cmp(a[i], a[p]) >= 0) break;
      [a[i], a[p]] = [a[p], a[i]];
      i = p;
    }
  }

  #down(i) {
    const a = this.items;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let m = i;
      if (l < a.length && this.#cmp(a[l], a[m]) < 0) m = l;
      if (r < a.length && this.#cmp(a[r], a[m]) < 0) m = r;
      if (m === i) return;
      [a[i], a[m]] = [a[m], a[i]];
      i = m;
    }
  }
}
