import assert from 'node:assert/strict';
import test from 'node:test';
import * as hex from '../dist/index.js';
import { assertCell, assertNearestCell, forEachCase, randomCell } from './seeded-cases.mjs';

const key = ({ q, r }) => `${q},${r}`;
const translate = (cell, offset) => ({ q: cell.q + offset.q, r: cell.r + offset.r });

test('direction indices follow the README table', () => {
  const directions = [
    { q: 1, r: 0 },
    { q: 1, r: -1 },
    { q: 0, r: -1 },
    { q: -1, r: 0 },
    { q: -1, r: 1 },
    { q: 0, r: 1 },
  ];
  assert.equal(hex.HEX_DIRECTIONS.length, 6);
  assert.deepEqual(hex.HEX_DIRECTIONS, directions);
  assert.deepEqual(hex.HEX_DIRECTION_NAMES, ['East', 'Northeast', 'Northwest', 'West', 'Southwest', 'Southeast']);
  assert.deepEqual(hex.hexNeighbors(0, 0), directions);
});

test('seeded neighbor membership is reciprocal and opposite directions cancel', () => {
  forEachCase(0x3a94f2d8, randomCell, (cell, context) => {
    const neighbors = hex.hexNeighbors(cell.q, cell.r);
    const neighborKeys = new Set(neighbors.map(key));
    assert.equal(neighbors.length, 6, context);
    assert.equal(neighborKeys.size, 6, context);

    neighbors.forEach((neighbor, direction) => {
      const message = `${context} direction=${direction} neighbor=(${key(neighbor)})`;
      const step = hex.hexNeighbor(cell.q, cell.r, direction);
      assertCell(step, neighbor, message);
      assert.equal(hex.hexDistance(cell, step), 1, message);
      assertCell(hex.hexNeighbor(step.q, step.r, (direction + 3) % 6), cell, message);
    });

    for (let dq = -2; dq <= 2; dq++) {
      for (let dr = -2; dr <= 2; dr++) {
        const candidate = translate(cell, { q: dq, r: dr });
        const candidateNeighbors = hex.hexNeighbors(candidate.q, candidate.r);
        assert.equal(neighborKeys.has(key(candidate)),
          candidateNeighbors.some(neighbor => key(neighbor) === key(cell)),
          `${context} candidate=(${key(candidate)})`);
      }
    }
  });
});

test('hex distance is a translation-invariant metric for seeded triples', () => {
  forEachCase(0xea10b133, integer => ({
    a: randomCell(integer),
    b: randomCell(integer),
    c: randomCell(integer),
    offset: randomCell(integer),
  }), ({ a, b, c, offset }, context) => {
    const ab = hex.hexDistance(a, b);
    const dq = a.q - b.q;
    const dr = a.r - b.r;
    assert.equal(ab, Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr)), `${context} cube distance`);
    assert.equal(hex.hexDistance(a, a), 0, `${context} same object`);
    assert.equal(hex.hexDistance(a, { ...a }), 0, `${context} same coordinates`);
    assert.equal(ab === 0, a.q === b.q && a.r === b.r, `${context} identity`);
    assert.equal(ab, hex.hexDistance(b, a), `${context} symmetry`);
    assert.ok(ab <= hex.hexDistance(a, c) + hex.hexDistance(c, b), `${context} triangle inequality`);
    assert.equal(hex.hexDistance(translate(a, offset), translate(b, offset)), ab, `${context} translation`);
  });
});

test('seeded rings form adjacent cycles and disks contain exactly their rings', () => {
  forEachCase(0x54088bc2, integer => ({
    center: randomCell(integer),
    radius: integer(0, 10),
  }), ({ center, radius }, context) => {
    const rings = new Set();
    for (let r = 0; r <= radius; r++) {
      const ring = hex.hexRing(center, r);
      const message = `${context} ring radius=${r}`;
      assert.equal(ring.length, r === 0 ? 1 : 6 * r, message);
      assert.equal(new Set(ring.map(key)).size, ring.length, message);
      if (r === 0) assertCell(ring[0], center, message);
      ring.forEach((cell, index) => {
        assert.equal(hex.hexDistance(center, cell), r, `${message} cell=(${key(cell)})`);
        if (r > 0) {
          const next = ring[(index + 1) % ring.length];
          assert.equal(hex.hexDistance(cell, next), 1, `${message} edge=(${key(cell)}) to (${key(next)})`);
        }
        rings.add(key(cell));
      });
    }

    const disk = hex.hexesInRadius(center, radius);
    const diskKeys = new Set(disk.map(key));
    assert.equal(disk.length, 3 * radius * (radius + 1) + 1, context);
    assert.equal(diskKeys.size, disk.length, context);
    for (const cell of disk) {
      assert.ok(hex.hexDistance(center, cell) <= radius, `${context} disk cell=(${key(cell)})`);
    }
    assert.deepEqual(diskKeys, rings, context);
  });
});

test('seeded lines sample the straight segment at each adjacent step', () => {
  forEachCase(0xba60742c, integer => {
    const a = randomCell(integer);
    return { a, b: translate(a, randomCell(integer, 24)) };
  }, ({ a, b }, context) => {
    const steps = hex.hexDistance(a, b);
    const line = hex.hexLine(a, b);
    assert.equal(line.length, steps + 1, context);
    assertCell(line[0], a, `${context} start`);
    assertCell(line.at(-1), b, `${context} end`);
    assert.equal(hex.hexLine(b, a).length, line.length, `${context} reversed length`);

    for (let i = 1; i < line.length; i++) {
      const cell = line[i];
      const message = `${context} step=${i} cell=(${key(cell)})`;
      assert.equal(hex.hexDistance(line[i - 1], cell), 1, `${message} adjacency`);
      assert.equal(hex.hexDistance(a, cell), i, `${message} distance from start`);
      assert.equal(hex.hexDistance(cell, b), steps - i, `${message} distance to end`);
      const q = ((steps - i) * a.q + i * b.q) / steps;
      const r = ((steps - i) * a.r + i * b.r) / steps;
      assertNearestCell(cell, q, r, message);
    }
  });
});

test('boundary samples choose exactly one of the two cells consistently', () => {
  const origin = { q: 0, r: 0 };
  const cases = [
    { end: { q: 1, r: 1 }, sides: ['1,0', '0,1'] },
    { end: { q: 2, r: -1 }, sides: ['1,0', '1,-1'] },
    { end: { q: 1, r: -2 }, sides: ['0,-1', '1,-1'] },
  ];
  for (const { end, sides } of cases) {
    // Each midpoint is on a shared edge. The README leaves the choice of side open.
    for (const [a, b] of [[origin, end], [end, origin]]) {
      const context = `(${key(a)}) to (${key(b)})`;
      const line = hex.hexLine(a, b);
      assert.equal(line.length, 3, context);
      assertCell(line[0], a, context);
      assertCell(line[2], b, context);
      assert.ok(sides.includes(key(line[1])), `${context} midpoint chose (${key(line[1])})`);
      assert.deepEqual(hex.hexLine(a, b).map(key), line.map(key), context);
    }
  }
});

test('zero radius and a line to the same cell return just that cell', () => {
  const center = { q: -13, r: 21 };
  assert.deepEqual(hex.hexRing(center, 0), [center]);
  assert.deepEqual(hex.hexesInRadius(center, 0), [center]);
  assert.deepEqual(hex.hexLine(center, center), [center]);
  assert.equal(hex.hexDistance(center, center), 0);
});
