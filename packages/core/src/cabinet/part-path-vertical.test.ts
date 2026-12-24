// Revize 2026-12-24 (RD-55): oblouk na svislé dráze profilového dílce (sloupek kulatého stolu).
import { expect, it } from 'vitest';
import { expandPath } from './part-path.ts';

const COLUMN = [
  { x: 600, y: 600, z: 10 },
  { x: 600, y: 600, z: 725 },
];

it('revize 2026-12-24 RD-55: oblouk na svislém sloupku se nepoužije, sloupek zůstane rovný a bez nečísel', () => {
  const straight = expandPath({ path: COLUMN });
  for (const arcs of [[0.5], [300, 1]]) {
    expect(expandPath({ path: COLUMN, arcs })).toEqual(straight);
    expect(expandPath({ path: COLUMN, arcs, closed: true })).toEqual(straight);
  }
});

it('revize 2026-12-24 RD-55: skutečný oblouk v půdorysu se počítá dál (kruh ze dvou půloblouků)', () => {
  const path = [
    { x: 0, y: 0, z: 0 },
    { x: 200, y: 0, z: 0 },
  ];
  const e = expandPath({ path, arcs: [1, 1], closed: true });
  expect(e.closed).toBe(true);
  for (const p of e.pts) expect(Math.hypot(p.x - 100, p.y)).toBeCloseTo(100, 6);
});
