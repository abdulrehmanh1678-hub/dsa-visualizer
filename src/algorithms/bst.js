/**
 * Binary search tree with step recording.
 *
 * The tree is immutable from the outside: every operation returns a new tree
 * plus the steps taken, so the visualizer can show the "before" tree while
 * the search path is highlighted and then the "after" tree.
 *
 * Step types:
 *   { type: 'visit',     value }          // compared with this node
 *   { type: 'found',     value }
 *   { type: 'not-found', value }
 *   { type: 'insert',    value }
 *   { type: 'duplicate', value }
 *   { type: 'successor', value }          // in-order successor used for delete
 *   { type: 'remove',    value }
 */

function node(value, left = null, right = null) {
  return { value, left, right };
}

function clone(n) {
  return n ? node(n.value, clone(n.left), clone(n.right)) : null;
}

export class BST {
  constructor(root = null) {
    this.root = root;
  }

  static from(values) {
    let tree = new BST();
    for (const v of values) tree = tree.insert(v).tree;
    return tree;
  }

  clone() {
    return new BST(clone(this.root));
  }

  get size() {
    return countNodes(this.root);
  }

  get height() {
    return heightOf(this.root);
  }

  insert(value) {
    const steps = [];
    const root = clone(this.root);
    if (!root) {
      steps.push({ type: 'insert', value });
      return { tree: new BST(node(value)), steps };
    }
    let cur = root;
    for (;;) {
      steps.push({ type: 'visit', value: cur.value });
      if (value === cur.value) {
        steps.push({ type: 'duplicate', value });
        return { tree: new BST(root), steps };
      }
      const side = value < cur.value ? 'left' : 'right';
      if (!cur[side]) {
        cur[side] = node(value);
        steps.push({ type: 'insert', value });
        return { tree: new BST(root), steps };
      }
      cur = cur[side];
    }
  }

  search(value) {
    const steps = [];
    let cur = this.root;
    while (cur) {
      steps.push({ type: 'visit', value: cur.value });
      if (value === cur.value) {
        steps.push({ type: 'found', value });
        return { found: true, steps };
      }
      cur = value < cur.value ? cur.left : cur.right;
    }
    steps.push({ type: 'not-found', value });
    return { found: false, steps };
  }

  delete(value) {
    const steps = [];
    const root = clone(this.root);

    function remove(n, v) {
      if (!n) {
        steps.push({ type: 'not-found', value: v });
        return null;
      }
      steps.push({ type: 'visit', value: n.value });
      if (v < n.value) {
        n.left = remove(n.left, v);
        return n;
      }
      if (v > n.value) {
        n.right = remove(n.right, v);
        return n;
      }
      steps.push({ type: 'found', value: v });
      if (!n.left || !n.right) {
        steps.push({ type: 'remove', value: v });
        return n.left || n.right;
      }
      // Two children: replace with the in-order successor.
      let succ = n.right;
      steps.push({ type: 'visit', value: succ.value });
      while (succ.left) {
        succ = succ.left;
        steps.push({ type: 'visit', value: succ.value });
      }
      steps.push({ type: 'successor', value: succ.value });
      steps.push({ type: 'remove', value: v });
      n.value = succ.value;
      n.right = removeMin(n.right);
      return n;
    }

    const newRoot = remove(root, value);
    const removed = steps.some((s) => s.type === 'remove');
    return { tree: new BST(newRoot), steps, removed };
  }

  inorder() {
    const out = [];
    (function walk(n) {
      if (!n) return;
      walk(n.left);
      out.push(n.value);
      walk(n.right);
    })(this.root);
    return out;
  }

  preorder() {
    const out = [];
    (function walk(n) {
      if (!n) return;
      out.push(n.value);
      walk(n.left);
      walk(n.right);
    })(this.root);
    return out;
  }

  postorder() {
    const out = [];
    (function walk(n) {
      if (!n) return;
      walk(n.left);
      walk(n.right);
      out.push(n.value);
    })(this.root);
    return out;
  }

  levelorder() {
    const out = [];
    const queue = this.root ? [this.root] : [];
    while (queue.length) {
      const n = queue.shift();
      out.push(n.value);
      if (n.left) queue.push(n.left);
      if (n.right) queue.push(n.right);
    }
    return out;
  }

  /** True when every node respects the BST ordering. */
  isValid() {
    return (function check(n, lo, hi) {
      if (!n) return true;
      if (n.value <= lo || n.value >= hi) return false;
      return check(n.left, lo, n.value) && check(n.right, n.value, hi);
    })(this.root, -Infinity, Infinity);
  }
}

function removeMin(n) {
  if (!n.left) return n.right;
  n.left = removeMin(n.left);
  return n;
}

function countNodes(n) {
  return n ? 1 + countNodes(n.left) + countNodes(n.right) : 0;
}

function heightOf(n) {
  return n ? 1 + Math.max(heightOf(n.left), heightOf(n.right)) : 0;
}

export const TRAVERSALS = {
  inorder: { name: 'In-order', note: 'Left, node, right. Visits values in sorted order.' },
  preorder: { name: 'Pre-order', note: 'Node, left, right. Useful for copying a tree.' },
  postorder: { name: 'Post-order', note: 'Left, right, node. Useful for deleting a tree.' },
  levelorder: { name: 'Level-order', note: 'Breadth-first, one level at a time.' },
};

/**
 * Compute positions for drawing: x is the node's in-order rank, y is its depth.
 * Returns { nodes: [{ value, x, y, depth }], edges: [{ from, to }] }.
 */
export function layoutTree(tree) {
  const nodes = [];
  const edges = [];
  let rank = 0;
  (function walk(n, depth, parent) {
    if (!n) return;
    walk(n.left, depth + 1, n.value);
    nodes.push({ value: n.value, x: rank++, y: depth, depth });
    if (parent !== null) edges.push({ from: parent, to: n.value });
    walk(n.right, depth + 1, n.value);
  })(tree.root, 0, null);
  return { nodes, edges };
}
