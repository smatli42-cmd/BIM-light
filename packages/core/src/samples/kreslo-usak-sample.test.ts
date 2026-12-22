// Scéna „kreslo-usak“ (zátěžová zkouška 3D tvarů 2026-12-22): křeslo z vlastní šablony drží kóty předlohy, tělesa jsou
// uzavřená, míry jdou měnit v celém rozsahu a nic do ničeho nenaráží.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { evaluateTemplate } from '../item-template/evaluate-template.ts';
import { flexTemplate } from '../item-template/flex.ts';
import { itemOutline, itemShape } from '../item/frame.ts';
import { meshProblem } from '../mesh/check.ts';
import { sectionContent } from '../section/content.ts';
import { buildSample, findSample } from './index.ts';
import { WING_CHAIR } from './item-template-usak.ts';

const T = 'zadání 2026-12-22 křeslo ušák';

type P = { readonly x: number; readonly y: number };
/** Vypuklé obrysy se neprotínají: existuje dělicí směr kolmý na některou hranu. */
const apart = (a: readonly P[], b: readonly P[]): boolean =>
  [a, b].some((poly) =>
    poly.some((p, i) => {
      const q = poly[(i + 1) % poly.length]!;
      const along = (r: P) => (r.x - p.x) * (q.y - p.y) - (r.y - p.y) * (q.x - p.x);
      const [u, v] = [a.map(along), b.map(along)];
      return Math.max(...u) < Math.min(...v) || Math.max(...v) < Math.min(...u);
    }),
  );

describe(`${T}: ukázka`, () => {
  const m = buildSample(findSample('kreslo-usak')!, sequentialIds());
  const items = Object.values(m.items);
  const e = evaluateTemplate(WING_CHAIR, {});

  it(`${T}: obálka 880 × 800 × 1050 a přední hrana sedáku 430`, () => {
    for (const i of items) {
      const s = itemShape(m, i)!;
      expect([s.width, s.depth, s.height].map(Math.round)).toEqual([880, 800, 1050]);
    }
    const seat = e.solids.find((s) => s.part === 'sedak')!;
    expect(Math.abs(seat.z + seat.dz - 430)).toBeLessThan(5);
  });

  it(`${T}: všechna tělesa jsou uzavřená a míry jdou měnit v celém rozsahu`, () => {
    expect(e.issues).toEqual([]);
    expect(e.solids.map((s) => s.mesh && meshProblem(s.mesh)).filter((x) => x !== null)).toEqual([]);
    expect(flexTemplate(WING_CHAIR).failed).toEqual([]);
  });

  it(`${T}: model je celistvý, křesla nenarážejí do sebe ani do stěn`, () => {
    expect(checkIntegrity(m)).toEqual([]);
    const [a, b] = items.map((i) => itemOutline(m, i));
    expect(apart(a!, b!)).toBe(true);
    for (const p of [...a!, ...b!]) {
      expect(p.x).toBeGreaterThanOrEqual(300);
      expect(p.y).toBeLessThanOrEqual(2500);
    }
  });

  it(`${T}: řez středem je jeden souvislý obrys čalounění bez dutin`, () => {
    const cut = Object.values(m.sections).find((s) => s.name === 'Řez křeslem')!;
    const own = sectionContent(m, cut).cut.filter((r) => items.some((i) => i.id === r.elementId));
    expect(own).toHaveLength(1);
  });
});
