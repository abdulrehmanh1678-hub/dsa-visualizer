/** Small seeded PRNG (mulberry32) so every random input can be reproduced. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function randomArray(length, seed, min = 5, max = 100) {
  const rng = mulberry32(seed);
  return Array.from({ length }, () => randomInt(rng, min, max));
}

/** Input shapes that show how algorithms behave on best and worst cases. */
export function makeArray(shape, length, seed) {
  const base = randomArray(length, seed);
  switch (shape) {
    case 'sorted':
      return base.sort((x, y) => x - y);
    case 'reversed':
      return base.sort((x, y) => y - x);
    case 'nearly': {
      const a = base.sort((x, y) => x - y);
      const rng = mulberry32(seed + 1);
      const swaps = Math.max(1, Math.floor(length / 10));
      for (let k = 0; k < swaps; k++) {
        const i = randomInt(rng, 0, length - 1);
        const j = randomInt(rng, 0, length - 1);
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }
    case 'few-unique': {
      const rng = mulberry32(seed);
      const values = [20, 45, 70, 95];
      return Array.from({ length }, () => values[randomInt(rng, 0, values.length - 1)]);
    }
    case 'random':
    default:
      return base;
  }
}

export function newSeed() {
  return Math.floor(Math.random() * 1e9);
}
