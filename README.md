# DSA Visualizer

[![CI](https://github.com/abdulrehmanh1678-hub/dsa-visualizer/actions/workflows/ci.yml/badge.svg)](https://github.com/abdulrehmanh1678-hub/dsa-visualizer/actions/workflows/ci.yml)
![No dependencies at runtime](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

An interactive, step-by-step visualizer for the algorithms every computer science student meets:
**sorting**, **binary search trees** and **graph search**. Every comparison, swap, visit and edge
relaxation is recorded, so you can play the algorithm, pause it, step backwards and forwards, and
scrub to any moment while the matching pseudocode line lights up.

**Live demo:** https://abdulrehmanh1678-hub.github.io/dsa-visualizer/ (published from `main` by the CI workflow)

Plain HTML, CSS and JavaScript modules. No framework and no build step: open it in a browser and it runs.

![Quick sort part way through: the pivot in purple, the pair being compared in orange, items in their final place in green](docs/sorting.svg)

## Features

### Sorting

- Six algorithms: **bubble, selection, insertion, merge, quick and heap sort**.
- Five input shapes (random, nearly sorted, reversed, sorted, few unique values) to compare best and worst cases.
- Array sizes from 5 to 120, reproducible random seeds, or type in your own numbers.
- Live counters for **comparisons** and **writes**, a complexity table (best, average, worst, space, stability)
  and **pseudocode with the current line highlighted**.

### Binary search tree

- **Insert, delete and search** with the search path animated node by node.
- Deletion covers all three cases, including the two-children case with the **in-order successor** shown.
- **In-order, pre-order, post-order and level-order** traversals with the output built up as you watch.
- Size and height shown live, so you can see a balanced tree turn into a linked list (try inserting 1, 2, 3, 4, 5).

![Deleting 50 from a BST: the search path in blue, the node being removed in red and its in-order successor 60 in purple](docs/bst.svg)

### Graphs

- **Breadth-first search, depth-first search and Dijkstra's shortest path**.
- The queue, call stack or priority queue is shown at every step, along with hop counts, depths or distances.
- Dijkstra explains each relaxation ("11 is better than ∞, update") and draws the final shortest path.
- Build your own graph: add nodes, connect them with weighted edges, drag nodes around and delete things.
  Or load the sample graph or a random connected graph.

| Dijkstra running | Shortest path found |
| --- | --- |
| ![Dijkstra mid-run with settled nodes in green and the frontier in orange](docs/dijkstra-running.svg) | ![The final shortest path from node 0 to node 8 highlighted in blue](docs/dijkstra-path.svg) |

### Everywhere

- Play, pause, step forward and back, jump to start or end, scrub, and an exponential speed slider.
- Keyboard shortcuts: <kbd>Space</kbd> play or pause, <kbd>←</kbd> <kbd>→</kbd> step, <kbd>Home</kbd> <kbd>End</kbd> jump.
- Light and dark themes, responsive layout for phones, and screen-reader friendly status messages.

> The images above are real frames from the app, rendered by `npm run screenshots`.

## How it works

The project separates the **algorithms** from the **animation**:

```
src/
  algorithms/   pure functions: sorting.js, bst.js, graph.js
  core/         player.js (playback), minheap.js, random.js (seeded PRNG), svg.js
  views/        sortView.js, bstView.js, graphView.js (rendering + controls)
  main.js       tabs, playback bar, keyboard, theme
```

1. An algorithm runs **once, up front**, on a copy of the input and returns a list of steps, for example
   `{ type: 'compare', indices: [3, 4], line: 2 }` or `{ type: 'relax', from: 2, node: 4, dist: 5, improved: true }`.
2. A frame builder replays those steps into **snapshots** (array contents, node states, distances, frontier).
3. The `Player` only moves an index through the frames, so stepping **backwards is as cheap as forwards**
   and the speed can change mid-run.
4. Each view draws one frame into an SVG.

Because the algorithms are pure and never touch the DOM, they are fully unit-tested in Node.

## Tests

```bash
npm ci
npm test      # 161 tests with Node's built-in test runner
npm run lint  # ESLint
```

The test suite checks the algorithms against independent oracles, not just hand-picked examples:

- Every sorting algorithm sorts 200 random arrays plus edge cases (empty, single item, duplicates,
  negatives), never mutates its input, and replaying its recorded steps reproduces the sorted result.
- Behaviour checks: bubble sort stops early on sorted input, insertion sort is linear when sorted,
  bubble sort's swaps equal the number of inversions, merge sort stays within n log n comparisons.
- The BST survives 2,000 random inserts and deletes against a `Set` model while staying a valid BST.
- Dijkstra matches **Bellman-Ford** on 100 random graphs, and rejects negative weights.
- The `Player` is tested with a fake scheduler, and a **jsdom smoke test** drives the real interface:
  tabs, buttons, keyboard, custom input, BST operations and graph search.

## Run it locally

Any static file server works, because the browser loads the JavaScript modules directly:

```bash
npm start            # serves on http://localhost:5173
# or
python3 -m http.server 5173
```

## Deployment

`.github/workflows/ci.yml` lints and tests on Node 22 and 24 for every push and pull request.
On `main`, once the repository is public, it also publishes the site to GitHub Pages
(set **Settings → Pages → Source** to **GitHub Actions** the first time).

## Ideas for next steps

- Counting sort and radix sort, which beat the O(n log n) comparison-sort limit.
- AVL or red-black rotations to show how balanced trees stay O(log n).
- A* search and topological sort on directed graphs.

## License

[MIT](LICENSE)
