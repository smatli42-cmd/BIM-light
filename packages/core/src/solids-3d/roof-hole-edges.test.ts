// Nález ze skutečného projektu (vydání 5, bod 6d): výřez ve střeše až za okap odstranil plochy, ale hrany okapu se ve 3D
// kreslily dál jako tenké čáry před čelem vikýře. Čeká se: kde není plocha, není ani hrana. Střecha je vymyšlená.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Roof } from '../roof/types.ts';
import { fixture } from '../testing/fixture.ts';
import { roofSolids3d } from './roof-solids.ts';

const P = 'nálezy z praxe 1. 1. 2027 / 6d';
type P3 = readonly [number, number, number];

/** Střecha domu 12 × 9 m s přesahem 510 a výřezem; `soffit` = typ s podbitím okapu. */
function edges(hole: [number, number, number, number] | null, shape = 'hip', soffit = false) {
  const f = fixture();
  const typeId = 'roof-type-tiles-240';
  if (soffit) f.run('roofType.setOverhang', { typeId, eave: { thickness: 20 }, gable: { thickness: 20 } });
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId, shape, slope: 22, refOffset: 3000, overhang: 510 },
    rect: { a: vec(0, 0), b: vec(12000, 9000) },
  });
  if (hole) {
    const [x0, y0, x1, y1] = hole;
    const outline = [vec(x0, y0), vec(x1, y0), vec(x1, y1), vec(x0, y1)];
    f.run('slabOpening.create', { storeyId: f.storeyId, slabIds: [roofId], outline });
  }
  const list = roofSolids3d(f.model, f.model.elements[roofId] as Roof).flatMap((s) => s.edges ?? []);
  const at = (i: number) => list.slice(i, i + 3) as unknown as P3;
  return Array.from({ length: list.length / 6 }, (_, k) => [at(k * 6), at(k * 6 + 3)] as const);
}
type Edge = ReturnType<typeof edges>[number];

/** Kusy hran po 50 mm, které leží v půdorysu uvnitř výřezu (10 mm od okraje). */
const within = (list: readonly Edge[], [x0, y0, x1, y1]: readonly number[]) =>
  list.flatMap(([a, b]) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 50) + 1;
    const pts = Array.from({ length: n + 1 }, (_, i) => [0, 1].map((k) => a[k]! + ((b[k]! - a[k]!) * i) / n));
    return pts.filter(([x, y]) => x! > x0! + 10 && x! < x1! - 10 && y! > y0! + 10 && y! < y1! - 10);
  });
const length = (list: readonly Edge[]) =>
  list.reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 0);
/** Hrany v boku výřezu x (bez spár kusů spodního líce v sousední rovině za výřezem). */
const onSide = (x: number) => (e: Edge) => e.every((p) => Math.abs(p[0] - x) < 0.5 && p[1] < 2001);

describe(`${P}: hrany střechy ve 3D končí s plochou u výřezu`, () => {
  const EAVE = [4000, -900, 8000, 2000] as [number, number, number, number];

  it.each([false, true])('výřez až za okap (podbití %s): v něm ani před ním žádná hrana', (soffit) => {
    expect(within(edges(null, 'hip', soffit), EAVE).length).toBeGreaterThan(50);
    expect(within(edges(EAVE, 'hip', soffit), EAVE)).toEqual([]);
  });

  it('na obou bocích výřezu jsou nové hrany: horní, spodní a svislé, jen do okapu', () => {
    for (const x of [4000, 8000]) {
      const side = edges(EAVE).filter(onSide(x));
      const ys = side.flat().map((p) => p[1]);
      expect(Math.max(...ys)).toBeCloseTo(2000, 0);
      expect(Math.min(...ys)).toBeGreaterThan(-700);
      expect(Math.min(...ys)).toBeLessThan(-500);
      expect(length(side)).toBeGreaterThan(2 * 2500);
    }
  });

  it('horní hrana okapu je kratší přesně o šířku výřezu, nároží a hřeben zůstanou', () => {
    const [cut, whole] = [edges(EAVE), edges(null)];
    const top = Math.max(
      ...whole
        .flat()
        .filter((p) => p[1] < -500)
        .map((p) => p[2]),
    );
    const eave = (list: readonly Edge[]) =>
      length(list.filter((e) => e.every((p) => p[1] < -500 && Math.abs(p[2] - top) < 0.5)));
    expect(eave(whole)).toBeCloseTo(13020, 0);
    expect(eave(cut)).toBeCloseTo(9020, 0);
    const ridge = Math.max(...whole.flat().map((p) => p[2]));
    for (const list of [cut, whole]) {
      const ends = list.flat().filter((p) => Math.abs(p[2] - ridge) < 0.5);
      expect([...new Set(ends.map((p) => Math.round(p[0])))].sort()).toEqual([4500, 7500]);
    }
  });

  it('otvor přes hřeben: hřeben v něm není', () => {
    const over = [5000, 3500, 6000, 5500] as [number, number, number, number];
    expect(within(edges(null, 'gable'), over).length).toBeGreaterThan(10);
    expect(within(edges(over, 'gable'), over)).toEqual([]);
  });

  it('otvor uvnitř roviny: kreslí se dál jen jeho okraj, okap zůstane celý', () => {
    const inner = [5000, 1500, 6000, 2500] as [number, number, number, number];
    const cut = edges(inner);
    expect(within(cut, inner)).toEqual([]);
    expect(within(cut, [4980, 1480, 6020, 2520]).length).toBeGreaterThan(50);
    expect(within(cut, EAVE).length).toBeGreaterThan(50);
  });
});
