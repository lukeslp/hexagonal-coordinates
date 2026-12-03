import assert from 'node:assert/strict';

export function forEachCase(seed, generate, check) {
  let state = seed;
  function integer(min, max) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return min + Math.floor((state / 2 ** 32) * (max - min + 1));
  }

  for (let index = 0; index < 300; index++) {
    const input = generate(integer);
    const json = JSON.stringify(input, (_, value) => Object.is(value, -0) ? '-0' : value);
    check(input, `seed=0x${seed.toString(16)} case=${index} input=${json}`);
  }
}

export function randomCell(integer, limit = 100_000) {
  return { q: integer(-limit, limit), r: integer(-limit, limit) };
}

export function assertCell(actual, expected, context) {
  // Both signed zero values represent the same axial coordinate.
  assert.ok(actual?.q === expected.q && actual?.r === expected.r,
    `${context}: expected (${expected.q}, ${expected.r}), got (${actual?.q}, ${actual?.r})`);
}

export function assertNearestCell(actual, q, r, context) {
  assert.ok(Number.isInteger(actual.q) && Number.isInteger(actual.r),
    `${context}: non-integer cell (${actual.q}, ${actual.r})`);

  function squaredCubeDistance(cellQ, cellR) {
    const dq = cellQ - q;
    const dr = cellR - r;
    return dq ** 2 + dr ** 2 + (dq + dr) ** 2;
  }

  let nearest = Infinity;
  for (let cellQ = Math.floor(q) - 1; cellQ <= Math.ceil(q) + 1; cellQ++) {
    for (let cellR = Math.floor(r) - 1; cellR <= Math.ceil(r) + 1; cellR++) {
      nearest = Math.min(nearest, squaredCubeDistance(cellQ, cellR));
    }
  }
  const distance = squaredCubeDistance(actual.q, actual.r);
  assert.ok(Math.abs(distance - nearest) < 1e-10,
    `${context}: (${actual.q}, ${actual.r}) is not nearest to (${q}, ${r}); squared distance ${distance}, minimum ${nearest}`);
}
