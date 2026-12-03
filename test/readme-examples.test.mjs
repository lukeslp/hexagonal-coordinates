import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { hexToPixel, hexagonPoints, hexesInRadius } from '../dist/index.js';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

test('the React example viewBox contains every hexagon its default grid draws', () => {
  const example = readme.slice(readme.indexOf('### React Component'));
  const radius = Number(/radius = (\d+)/.exec(example)?.[1]);
  const box = /viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/.exec(example)?.slice(1).map(Number);
  assert.ok(Number.isInteger(radius) && box, 'could not find the example radius and viewBox in the README');
  const [minX, minY, width, height] = box;

  const corners = hexagonPoints().split(' ').map(point => point.split(',').map(Number));
  for (const { q, r } of hexesInRadius({ q: 0, r: 0 }, radius)) {
    const { x, y } = hexToPixel(q, r);
    for (const [dx, dy] of corners) {
      const label = `cell ${q},${r} corner (${x + dx}, ${y + dy}) vs viewBox ${box.join(' ')}`;
      assert.ok(x + dx >= minX && x + dx <= minX + width, label);
      assert.ok(y + dy >= minY && y + dy <= minY + height, label);
    }
  }
});

test('the README coordinate diagram agrees with hexToPixel about which cells share a row', () => {
  const diagram = readme.split('```')[readme.split('```').findIndex(part => part.includes('0,-1    1,-1')) ];
  const rows = diagram.trim().split('\n').map(line => line.match(/-?\d,-?\d/g));
  assert.equal(rows.length, 3);
  for (const row of rows) {
    const ys = row.map(label => {
      const [q, r] = label.split(',').map(Number);
      return hexToPixel(q, r).y;
    });
    assert.ok(ys.every(y => Math.abs(y - ys[0]) < 1e-9), `cells ${row.join(' ')} are not on one row`);
  }
  const ys = rows.map(row => {
    const [q, r] = row[0].split(',').map(Number);
    return hexToPixel(q, r).y;
  });
  assert.ok(ys[0] < ys[1] && ys[1] < ys[2], 'rows must run top to bottom with increasing r');
});
