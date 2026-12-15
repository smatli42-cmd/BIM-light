// Scéna atyp-a1 (navrh-atyp-nabytek-2 kap. 5 A1): police přidané k bočnici, řídicí kóty s odkazy na dílce,
// horní úsek zamčený, otvor v zádech – a přepsání kóty posune polici i s horní (zámek).
import { expect, it } from 'vitest';
import { dimSegments } from '../cabinet/dim-anchors.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

it('navrh-atyp-nabytek-2 A1 / ukázka atyp-a1: dvě police, kóty s odkazy, zamčený úsek, otvor v zádech', () => {
  const m = buildSample(findSample('atyp-a1')!, sequentialIds());
  const c = Object.values(m.cabinets ?? {})[0]!;
  expect(c.boards.filter((b) => !b.gen && b.role === 'shelfFixed')).toHaveLength(2);
  const [k1, k2] = c.dims!;
  expect(k1!.anchors?.every(Boolean)).toBe(true);
  expect(k2!.anchors?.every(Boolean)).toBe(true);
  expect(dimSegments(c, k1!)!.map((s) => s.locked)).toEqual([false, true]);
  expect(c.boards.find((b) => b.role === 'back')?.cutouts).toHaveLength(1);
  // Připomínka 2026-12-15 / 2: kóta k otvoru – od boku k hraně otvoru a šířka otvoru 100.
  const k3 = c.dims![2]!;
  expect(k3.anchors?.map((a) => a?.cutout ?? null)).toEqual([null, 'v1', 'v1']);
  expect(dimSegments(c, k3)!.map((s) => s.value)[1]).toBe(100);
});
