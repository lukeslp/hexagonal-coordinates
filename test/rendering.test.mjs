import assert from 'node:assert/strict';
import test from 'node:test';
import * as hex from '../dist/index.js';
import { assertCell } from './seeded-cases.mjs';

const sizeArguments = [[], [40], [0.125], [1e-100], [1e100]];

function assertNear(actual, expected, context, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${context}: expected ${expected}, got ${actual}`);
}

test('default constants and Quick Start examples match the README', () => {
  assert.equal(hex.HEX_SIZE, 80);
  assertNear(hex.HEX_WIDTH, 138.56, 'default width', 0.005);
  assert.equal(hex.HEX_HEIGHT, 160);
  const pixel = hex.hexToPixel(2, -1);
  assertNear(pixel.x, 207.85, 'Quick Start x', 0.005);
  assertNear(pixel.y, -120, 'Quick Start y');
  assert.equal(hex.hexDistance({ q: 0, r: 0 }, { q: 3, r: -2 }), 3);
  assert.equal(hex.hexNeighbors(0, 0).length, 6);
});

test('pixel geometry and dimensions honor default, custom, and extreme sizes', () => {
  for (const args of sizeArguments) {
    const size = args[0] ?? 80;
    const context = args.length ? `size=${size}` : 'default size';
    const dimensions = hex.getHexDimensions(...args);
    assert.equal(dimensions.size, size, context);
    assertNear(dimensions.width / size, Math.sqrt(3), `${context} width`);
    assertNear(dimensions.height / size, 2, `${context} height`);

    assert.deepEqual(hex.hexToPixel(0, 0, ...args), { x: 0, y: 0 }, context);
    assertCell(hex.pixelToHex(0, 0, ...args), { q: 0, r: 0 }, context);
    const east = hex.hexToPixel(1, 0, ...args);
    assertNear(east.x / size, Math.sqrt(3), `${context} east x`);
    assertNear(east.y / size, 0, `${context} east y`);
    const below = hex.hexToPixel(-1, 2, ...args);
    assertNear(below.x / size, 0, `${context} downward x`);
    assertNear(below.y / size, 3, `${context} downward y`);

    const fractional = hex.pixelToHex((Math.sqrt(3) / 2) * size, 0.75 * size, ...args);
    assertNear(fractional.q, 0.25, `${context} fractional q`);
    assertNear(fractional.r, 0.5, `${context} fractional r`);
  }
});

const svgNumber = /[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.source;
const separator = /\s*,\s*|\s+/.source;
const pair = `${svgNumber}(?:${separator})${svgNumber}`;
// Check the current absolute M/L/Z serialization. The README leaves SVG syntax open.
const pathSyntax = new RegExp(`^\s*M\s*${pair}(?:\s*L\s*${pair}){5}\s*[Zz]\s*$`);
const pointsSyntax = new RegExp(`^\s*${pair}(?:(?:${separator})${pair}){5}\s*$`);

function assertPointyHexagon(data, syntax, size, context) {
  assert.match(data, syntax, context);
  const numbers = data.match(new RegExp(svgNumber, 'g')).map(Number);
  const vertices = [];
  for (let i = 0; i < numbers.length; i += 2) {
    vertices.push([numbers[i] / size, numbers[i + 1] / size]);
  }
  assert.equal(vertices.length, 6, context);
  vertices.forEach(([x, y], index) => {
    const [nextX, nextY] = vertices[(index + 1) % vertices.length];
    assertNear(Math.hypot(x, y), 1, `${context} vertex ${index} radius`);
    assertNear(Math.hypot(nextX - x, nextY - y), 1, `${context} vertex ${index} side length`);
  });
  const halfWidth = Math.sqrt(3) / 2;
  const expected = [
    [0, -1], [halfWidth, -0.5], [halfWidth, 0.5],
    [0, 1], [-halfWidth, 0.5], [-halfWidth, -0.5],
  ];
  for (const [x, y] of expected) {
    assert.ok(vertices.some(([vx, vy]) => Math.hypot(vx - x, vy - y) < 1e-12),
      `${context} missing normalized vertex (${x}, ${y})`);
  }
}

test('SVG paths and polygon points describe closed pointy-top hexagons at each size', () => {
  for (const args of sizeArguments) {
    const size = args[0] ?? 80;
    const context = args.length ? `size=${size}` : 'default size';
    assertPointyHexagon(hex.hexagonPath(...args), pathSyntax, size, `${context} path`);
    assertPointyHexagon(hex.hexagonPoints(...args), pointsSyntax, size, `${context} polygon`);
  }
});
