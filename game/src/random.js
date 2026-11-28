// A tiny seeded RNG (mulberry32) so a screenshot seed always replays the
// same farm: same obstacles, same corn, same frame. The game itself seeds
// from the clock; the screenshot stager seeds from the ?seed= query.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from the given rng. */
export function intBetween(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element of `items` using the given rng. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
