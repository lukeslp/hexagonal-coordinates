import assert from 'node:assert/strict';
import test from 'node:test';
import * as hex from '../dist/index.js';
import { assertCell, assertNearestCell, forEachCase, randomCell } from './seeded-cases.mjs';

test('pixel round trips recover seeded cells at default and custom sizes', () => {
  forEachCase(0x43c7a012, integer => ({
    cell: randomCell(integer, 1_000_000),
    size: 10 ** (integer(-1200, 1200) / 100),
  }), ({ cell, size }, context) => {
    const defaultPixel = hex.hexToPixel(cell.q, cell.r);
    const defaultCell = hex.pixelToHex(defaultPixel.x, defaultPixel.y);
    assertCell(hex.hexRound(defaultCell.q, defaultCell.r), cell, `${context} default size`);

    const customPixel = hex.hexToPixel(cell.q, cell.r, size);
    const customCell = hex.pixelToHex(customPixel.x, customPixel.y, size);
    assertCell(hex.hexRound(customCell.q, customCell.r), cell, `${context} custom size`);
  });
});

test('keys encode and round-trip seeded negative and zero coordinates', () => {
  forEachCase(0xc27f418b, integer => ({
    q: integer(-1_000_000, -1),
    r: integer(-1_000_000, -1),
  }), ({ q, r }, context) => {
    for (const cell of [{ q, r }, { q: 0, r }, { q, r: 0 }]) {
      const key = hex.hexKey(cell.q, cell.r);
      const message = `${context} cell=${JSON.stringify(cell)}`;
      assert.equal(key, `${cell.q},${cell.r}`, message);
      assertCell(hex.parseHexKey(key), cell, message);
    }
  });
});

test('keys treat positive and negative zero as the same coordinate', () => {
  // The README does not specify the sign of zero; one cell should have one key.
  for (const q of [0, -0]) {
    for (const r of [0, -0]) {
      const context = `q=${Object.is(q, -0) ? '-0' : '0'}, r=${Object.is(r, -0) ? '-0' : '0'}`;
      const key = hex.hexKey(q, r);
      assert.equal(key, '0,0', context);
      assertCell(hex.parseHexKey(key), { q: 0, r: 0 }, context);
    }
  }
});

test('rounding chooses a nearest cube-coordinate cell and preserves integer cells', () => {
  forEachCase(0xe2a9714f, integer => ({
    cell: randomCell(integer),
    offset: { q: integer(-512, 512) / 1024, r: integer(-512, 512) / 1024 },
  }), ({ cell, offset }, context) => {
    const q = cell.q + offset.q;
    const r = cell.r + offset.r;
    assertNearestCell(hex.hexRound(q, r), q, r, context);
    assertCell(hex.hexRound(cell.q, cell.r), cell, `${context} integer input`);
  });
});

test('coordinate arithmetic and equality satisfy seeded algebra properties', () => {
  forEachCase(0x708fee21, integer => ({
    a: randomCell(integer),
    b: randomCell(integer),
    factor: integer(-10, 10),
  }), ({ a, b, factor }, context) => {
    const sum = hex.hexAdd(a, b);
    assertCell(sum, { q: a.q + b.q, r: a.r + b.r }, `${context} add`);
    assertCell(hex.hexSubtract(sum, b), a, `${context} add then subtract`);
    assertCell(hex.hexScale(a, factor), { q: a.q * factor, r: a.r * factor }, `${context} scale`);
    assertCell(hex.hexScale(a, 0), { q: 0, r: 0 }, `${context} scale by zero`);
    assertCell(hex.hexScale(a, 1), a, `${context} scale by one`);
    assert.equal(hex.hexEquals(a, a), true, `${context} reflexivity`);
    assert.equal(hex.hexEquals(a, { ...a }), true, `${context} equal coordinates`);
    assert.equal(hex.hexEquals(a, { q: a.q + 1, r: a.r }), false, `${context} different q`);
    assert.equal(hex.hexEquals(a, { q: a.q, r: a.r + 1 }), false, `${context} different r`);
    assert.equal(hex.hexEquals(a, b), b.q === a.q && b.r === a.r, `${context} coordinate equality`);
    assert.equal(hex.hexEquals(a, b), hex.hexEquals(b, a), `${context} symmetry`);
  });
});
