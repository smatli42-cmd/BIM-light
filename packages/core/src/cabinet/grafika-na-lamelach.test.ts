// Průchod nábytkem 3 (schválené návrhy 2026-12-27): grafika na desce s lamelami leží na nich, neskončí schovaná pod nimi.
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetSolids } from './solids.ts';
import type { Board, Cabinet } from './types.ts';

const P = 'průchod nábytkem 3 / grafika na lamelách';

function scene() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: vec(0, 0), width: 1200, height: 1000, depth: 600, plinth: 0 },
  });
  const cabinetId = id as string;
  const c = () => f.model.cabinets[cabinetId] as Cabinet;
  const side = () => c().boards.find((b) => b.orientation === 'side' && b.x > 600) as Board;
  f.run('cabinet.addGraphic', { cabinetId, host: side().id, text: 'BAR', height: 100 });
  /** O kolik mm grafika předstupuje před pravý bok. */
  const out = () => {
    const d = cabinetSolids(f.model, c()).flatMap((s) => s.decals ?? [])[0];
    return (d?.at(vec(0, 0), 0).x ?? 0) - (side().x + side().thickness);
  };
  const slats = (face: string, more = {}) =>
    f.run('cabinet.addSlats', {
      ...{ cabinetId, host: { kind: 'board', id: side().id, face }, template: 'lamela-27x13', ...more },
    });
  return { f, cabinetId, c, out, slats };
}

it(`${P}: lamely na téže straně grafiku zvednou o svou tloušťku i podklad, po smazání se vrátí`, () => {
  const x = scene();
  expect(x.out()).toBeCloseTo(0);
  x.slats('back');
  // Výchozí obklad: filc 9 mm a lamela 13 mm.
  expect(x.out()).toBeCloseTo(22);
  const id = x.c().slatClads?.[0]?.id;
  x.f.run('cabinet.setSlats', { cabinetId: x.cabinetId, id, backing: null });
  expect(x.out()).toBeCloseTo(13);
  x.f.run('cabinet.deleteSlats', { cabinetId: x.cabinetId, id });
  expect(x.out()).toBeCloseTo(0);
});

it(`${P}: lamely na druhé straně nebo mimo grafiku ji nechají na desce`, () => {
  const inside = scene();
  inside.slats('front');
  expect(inside.out()).toBeCloseTo(0);
  const low = scene();
  low.slats('back', { z: 0, height: 200 });
  expect(low.out()).toBeCloseTo(0);
});
