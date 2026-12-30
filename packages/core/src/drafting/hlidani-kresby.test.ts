// 2D kresba podle zákonů geometrie (revize 30. 12. 2026, schválné chyby ve výpočtu): oříznutí neztratí délku, odsazená
// čára je všude stejně daleko, zaoblení je tečné, plochy sedí na vzorec a kóta drží číslo i po otočení. Všechno
// kdekoli ve výkrese a v libovolném natočení (u počátku souřadnic se záměna plus a minus neprojeví).
import { describe, expect, it } from 'vitest';
import { add, dist, dot, nearestOnPath, norm, pointAt, sub, vec, type Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import type { Boundary } from '../trim/plan.ts';
import { dimValue } from './dim2d.ts';
import { liveDimPoints } from './dim2d-live.ts';
import { breakShape, filletPair, joinShapes, offsetShape } from './ops/index.ts';
import { draftSignedArea, hatchArea, shapeLength, shapeSegments } from './path.ts';
import { regionAt } from './region.ts';
import { mapShape } from './transform.ts';
import { draftTrim } from './trim.ts';
import type { DraftShape } from './types.ts';

const T = 'základ 22 / 2D kresba';
const TURNS = [0, 33, 90, 200] as const;
const place = (deg: number) => {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return (p: Vec2): Vec2 => vec(7000 + p.x * c - p.y * s, -4000 + p.x * s + p.y * c);
};

const poly = (points: Vec2[], bulges: number[], closed: boolean): DraftShape => ({
  kind: 'polyline',
  path: { points, bulges, closed },
});
/** Tvary, které jdou přes svislici x = 0 (hranici řezu) na dvou nebo více místech. */
const SHAPES: Readonly<Record<string, DraftShape>> = {
  čára: { kind: 'line', a: vec(-3000, -500), b: vec(4000, 700) },
  oblouk: { kind: 'arc', center: vec(-200, 0), radius: 2000, start: -1.9, end: 2.3 },
  kružnice: { kind: 'circle', center: vec(300, 100), radius: 1500 },
  'otevřená křivka': poly(
    [vec(-3000, 0), vec(2000, 0), vec(2000, 1500), vec(-2500, 1800)],
    [0.3, 0, -0.4],
    false,
  ),
  'uzavřená křivka': poly([vec(-2000, -900), vec(2500, -1000), vec(2400, 1200), vec(-2200, 800)], [0, 0.5, -0.2, 0], true), // prettier-ignore
};
const cases = Object.keys(SHAPES).flatMap((name) => TURNS.map((deg) => [name, deg] as const));

/** Vzdálenost bodu od tvaru. */
const away = (s: DraftShape, p: Vec2) =>
  Math.min(...shapeSegments(s).map((seg) => nearestOnPath(seg, p).distance));
/** Body rozložené po celém tvaru. */
const along = (s: DraftShape, ts = [0.05, 0.3, 0.5, 0.7, 0.95]) =>
  shapeSegments(s).flatMap((seg) => ts.map((t) => pointAt(seg, t)));

describe(`${T}: Oříznout a Rozdělit`, () => {
  it.each(cases)(`${T}: %s natočená o %s° – zbytek a odříznutý kus dají původní délku`, (name, deg) => {
    const f = place(deg);
    const s = mapShape(SHAPES[name]!, f, false);
    const knife: Boundary[] = [
      { elementId: 'nůž', curves: [{ kind: 'line', start: f(vec(0, -9000)), end: f(vec(0, 9000)) }] },
    ];
    for (const at of along(s)) {
      const t = draftTrim(s, at, knife);
      if (t.mode === 'none') throw new Error('nejde oříznout');
      const sum = (list: readonly DraftShape[]) => list.reduce((x, p) => x + shapeLength(p), 0);
      expect(sum(t.pieces) + sum(t.removed)).toBeCloseTo(shapeLength(s), 1);
      // Zmizí kus pod kurzorem, zbytek leží na původním tvaru.
      expect(Math.min(...t.removed.map((p) => away(p, at)))).toBeLessThan(0.01);
      for (const p of t.pieces) {
        expect(away(p, at)).toBeGreaterThan(1);
        for (const q of along(p)) expect(away(s, q)).toBeLessThan(0.01);
      }
    }
  });

  it.each(cases)(`${T}: %s natočená o %s° – rozdělené kusy se spojí zpátky ve stejnou délku`, (name, deg) => {
    const s = mapShape(SHAPES[name]!, place(deg), false);
    const pts = along(s);
    const [a, b] = [pts[1]!, pts[3]!];
    const parts = breakShape(s, a, b);
    const cut = shapeSegments(s)[0]!;
    const missing = (0.7 - 0.3) * shapeLength(segment(cut));
    expect(parts.reduce((x, p) => x + shapeLength(p), 0)).toBeCloseTo(shapeLength(s) - missing, 1);
    if (s.kind === 'circle') return;
    const whole = breakShape(s, a);
    expect(whole.reduce((x, p) => x + shapeLength(p), 0)).toBeCloseTo(shapeLength(s), 1);
    if (whole.length === 2) {
      const [g] = joinShapes(whole);
      expect(g!.items).toHaveLength(2);
      expect(shapeLength(g!.shape)).toBeCloseTo(shapeLength(s), 1);
    }
  });
});

const segment = (p: ReturnType<typeof shapeSegments>[number]): DraftShape =>
  poly([p.start, p.end], [p.kind === 'arc' ? p.bulge : 0], false);

describe(`${T}: Odsadit a Zaoblit`, () => {
  it.each(cases)(`${T}: %s natočená o %s° – odsazená o 120 na zadanou stranu`, (name, deg) => {
    const s = mapShape(SHAPES[name]!, place(deg), false);
    const seg = shapeSegments(s)[0]!;
    const [m, n] = [pointAt(seg, 0.5), pointAt(seg, 0.500001)];
    const d = norm(sub(n, m));
    for (const k of [1, -1]) {
      const side = add(m, vec(-d.y * 50 * k, d.x * 50 * k));
      const out = offsetShape(s, 120, side);
      expect(away(out, side)).toBeCloseTo(70, 1);
      // Mimo rohy je každý bod původního tvaru od nového přesně 120.
      for (const q of along(s, [0.3, 0.5, 0.7])) expect(away(out, q)).toBeCloseTo(120, 1);
    }
  });

  it.each(TURNS)(`${T}: zaoblení R 300 dvou čar natočených o %s° je tečné a čáry končí v dotyku`, (deg) => {
    const f = place(deg);
    for (const end of [vec(3000, 1000), vec(500, 2500), vec(-2500, 2000)]) {
      const a = {
        shape: { kind: 'line', a: f(vec(0, 0)), b: f(vec(3000, 0)) },
        at: f(vec(2500, 0)),
      } as const;
      const b = { shape: { kind: 'line', a: f(vec(0, 0)), b: f(end) }, at: f(vec(end.x * 0.8, end.y * 0.8)) } as const; // prettier-ignore
      const r = filletPair(a, b, 300);
      const arc = r.added as Extract<DraftShape, { kind: 'arc' }>;
      expect(arc.radius).toBeCloseTo(300, 6);
      for (const [cut, whole] of [
        [r.a, a.shape],
        [r.b, b.shape],
      ] as const) {
        const line = cut as Extract<DraftShape, { kind: 'line' }>;
        const near = dist(line.a, arc.center) < dist(line.b, arc.center) ? line.a : line.b;
        expect(dist(near, arc.center)).toBeCloseTo(300, 6);
        expect(dot(norm(sub(whole.b, whole.a)), sub(near, arc.center))).toBeCloseTo(0, 6);
        // Zůstal vzdálenější konec, ne roh.
        expect(Math.min(dist(line.a, whole.b), dist(line.b, whole.b))).toBeLessThan(1e-6);
      }
    }
  });
});

describe(`${T}: plocha`, () => {
  it.each(TURNS)(`${T}: šrafa s oblouky a ostrůvkem natočená o %s° má plochu podle vzorce`, (deg) => {
    const f = place(deg);
    // Obdélník 4 × 2 m, na pravé straně půlkruh ven (R 1 m), uvnitř kruhový ostrůvek R 0,5 m.
    const ring = {
      points: [vec(0, 0), vec(4000, 0), vec(4000, 2000), vec(0, 2000)],
      bulges: [0, 1, 0, 0],
      closed: true,
    };
    const hole = { points: [vec(1000, 1000), vec(2000, 1000)], bulges: [1, 1], closed: true };
    const hatch = { kind: 'hatch', boundary: ring, holes: [hole], hatchId: null, hatchPen: 1, fillColor: null, outline: true } as const; // prettier-ignore
    const exact = 8e6 + (Math.PI / 2) * 1e6 - Math.PI * 0.25e6;
    for (const mirrored of [false, true]) {
      const s = mapShape(hatch, (p) => f(mirrored ? vec(p.x, -p.y) : p), mirrored);
      expect(hatchArea(s as typeof hatch)).toBeCloseTo(exact, 0);
    }
  });

  it.each(TURNS)(`${T}: šrafa klikem do oblasti natočené o %s° – obě části obdélníku dají celek`, (deg) => {
    const f = place(deg);
    const L = (a: Vec2, b: Vec2) => ({ kind: 'line', start: f(a), end: f(b) }) as const;
    const arc = { kind: 'arc', start: f(vec(1500, -300)), end: f(vec(1500, 2300)), bulge: 0.25 } as const;
    const lines = [
      L(vec(-200, 0), vec(4300, 0)),
      L(vec(4000, -100), vec(4000, 2100)),
      L(vec(4200, 2000), vec(-50, 2000)),
      L(vec(0, 2500), vec(0, -500)),
      arc,
    ];
    const [left, right] = [vec(500, 1000), vec(3500, 1000)].map((p) => regionAt(lines, f(p))!);
    const [a, b] = [left!, right!].map((r) => Math.abs(draftSignedArea(r.boundary))) as [number, number];
    expect(a + b).toBeCloseTo(8e6, -1);
    expect(a).toBeGreaterThan(3e6);
    expect(b).toBeLessThan(5e6);
  });
});

describe('standard-rucni-kresleni / 2.20: kóta 2D drží číslo i po otočení kresby', () => {
  it.each([30, 45, 90, 180, 217])('revize 30. 12. 2026: vodorovná a svislá kóta po otočení o %s°', (deg) => {
    const f = fixture();
    const [line] = f.run('draft.create', {
      storeyId: f.storeyId,
      shape: { kind: 'line', a: vec(0, 0), b: vec(3000, 0) },
    });
    const [slope] = f.run('draft.create', { storeyId: f.storeyId, shape: { kind: 'line', a: vec(0, 2000), b: vec(3000, 4000) } }); // prettier-ignore
    const dim = (a: Vec2, b: Vec2, at: Vec2) =>
      f.run('draft.dimension', { storeyId: f.storeyId, dim: 'linear', points: [a, b], at })[0]!;
    const ids = [
      dim(vec(0, 0), vec(3000, 0), vec(1500, -600)),
      dim(vec(0, 2000), vec(3000, 4000), vec(1500, 5000)),
      dim(vec(0, 2000), vec(3000, 4000), vec(-900, 3000)),
      dim(vec(9000, 0), vec(9700, 500), vec(9300, -600)),
    ];
    const value = (id: string) => {
      const d = f.model.drafts[id]!;
      if (d.shape.kind !== 'dim') throw new Error('není kóta');
      return Math.round(dimValue(d.shape.dim, liveDimPoints(f.model, d, d.shape)) * 1000) / 1000;
    };
    expect(ids.map(value)).toEqual([3000, 3000, 2000, 700]);
    f.run('selection.transform', {
      draftIds: [line, slope, ...ids],
      rotate: { center: vec(500, 700), angleDeg: deg },
    });
    expect(ids.map(value)).toEqual([3000, 3000, 2000, 700]);
    // Kóta vodorovné čáry zůstala navázaná.
    f.run('selection.transform', { draftIds: [line], scale: { center: vec(0, 0), factor: 2 } });
    expect(value(ids[0]!)).toBe(6000);
  });
});
