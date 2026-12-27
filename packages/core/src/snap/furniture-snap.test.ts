// Průchod nábytkem 3 (schválené návrhy 2026-12-27): všechny nástroje se v půdorysu chytají rohů, hran a středů
// nábytku, i natočeného a složeného do sestavy.
import { expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { snapPoint } from './resolve.ts';
import { furnitureSnap } from './furniture-snap.ts';
import { fixture } from '../testing/fixture.ts';
import type { View } from '../view/types.ts';

const P = 'průchod nábytkem 3 / přichytávání';

function scene(angle = 0) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(1000, 1000), angle, width: 800, height: 850, depth: 600 },
  });
  const view = Object.values(f.model.views).find((v) => v.storeyId === f.storeyId) as View;
  const snap = (p: Vec2, exclude?: ReadonlySet<string>) =>
    snapPoint(f.model, f.storeyId, p, { tolerance: 30, furniture: furnitureSnap(f.model, view, exclude) });
  return { f, id: id as string, view, snap };
}
const at = (r: { point: Vec2; snap: { label: string } | null }) => [
  r.snap?.label,
  Math.round(r.point.x),
  Math.round(r.point.y),
];

it(`${P}: roh, střed hrany, hrana a střed skříně`, () => {
  const { snap } = scene();
  expect(at(snap(vec(1790, 1590)))).toEqual(['roh kusu', 1800, 1600]);
  expect(at(snap(vec(1410, 1012)))).toEqual(['střed hrany', 1400, 1000]);
  expect(at(snap(vec(1203, 1012)))).toEqual(['hrana', 1200, 1000]);
  expect(at(snap(vec(1410, 1310)))).toEqual(['střed kusu', 1400, 1300]);
});

it(`${P}: roh skříně otočené o 30°`, () => {
  const { snap } = scene(30);
  const c = { x: 1000 + 800 * Math.cos(Math.PI / 6), y: 1400 };
  expect(at(snap(vec(c.x + 9, c.y - 9)))).toEqual(['roh kusu', Math.round(c.x), 1400]);
});

it(`${P}: kus v sestavě se chytá stejně, tažený kus se nechytá sám sebe`, () => {
  const { f, id, snap } = scene();
  const [b] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(1800, 1000), width: 600, height: 850, depth: 600 },
  });
  f.run('assembly.create', { memberIds: [id, b] });
  expect(at(snap(vec(2390, 1010)))).toEqual(['roh kusu', 2400, 1000]);
  expect(snap(vec(2390, 1590), new Set([b as string])).snap?.label).not.toBe('roh kusu');
});

it(`${P}: skrytý nábytek se nenabízí a roh stěny má ve stejném místě přednost`, () => {
  const { f, id, view, snap } = scene();
  f.line(vec(1000, 1000), vec(1000, 4000));
  expect(snap(vec(1005, 1004)).snap?.label).not.toBe('roh kusu');
  f.run('view.hideElements', { viewId: view.id, elementIds: [id] });
  const now = f.model.views[view.id] as View;
  expect(furnitureSnap(f.model, now)).toEqual([]);
});
